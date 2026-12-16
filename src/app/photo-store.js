/**
 * Model photos, stored in IndexedDB (too large for localStorage), one per system.
 * Photos expire after PHOTO_TTL_MS and are deleted on the next visit, so a photo
 * doesn't linger on shared devices.
 */
import { LEGACY_IDS } from './store.js';

export const PHOTO_TTL_MS = 24 * 60 * 60 * 1000;

const DB_NAME = 'tunesheet';
const STORE_NAME = 'photos';

let dbPromise;

const openDb = () =>
  (dbPromise ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE_NAME);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  }));

async function transaction(mode, run) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, mode);
    const request = run(tx.objectStore(STORE_NAME));
    tx.oncomplete = () => resolve(request.result);
    tx.onerror = () => reject(tx.error);
  });
}

/** Saves a photo (data URL) for a system, or deletes it when `dataUrl` is null. */
export async function savePhoto(systemId, dataUrl) {
  try {
    await transaction('readwrite', (store) =>
      dataUrl ? store.put({ data: dataUrl, savedAt: Date.now() }, systemId) : store.delete(systemId)
    );
  } catch (err) {
    console.warn('Could not save photo', err);
  }
}

// Storage can be edited by hand: accept only an image data URL with a numeric timestamp.
const isValidPhoto = (record) =>
  typeof record?.data === 'string' && record.data.startsWith('data:image/') && Number.isFinite(record.savedAt);

/** Reads a record and deletes it if it's malformed or expired. */
async function readFresh(key) {
  const record = await transaction('readonly', (store) => store.get(key)).catch(() => null);
  if (isValidPhoto(record) && Date.now() - record.savedAt < PHOTO_TTL_MS) return record.data;
  if (record) await savePhoto(key, null);
  return null;
}

/** Returns the saved photo for a system, or null if there is none or it expired. */
export async function loadPhoto(systemId) {
  const photo = await readFresh(systemId);
  if (photo) return photo;

  // Move a photo saved under an old system id to the current one.
  for (const [legacyId, id] of Object.entries(LEGACY_IDS)) {
    if (id !== systemId) continue;
    const legacy = await readFresh(legacyId);
    if (legacy) {
      await savePhoto(systemId, legacy);
      await savePhoto(legacyId, null);
      return legacy;
    }
  }
  return null;
}
