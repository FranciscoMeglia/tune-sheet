/** The model photo in the sheet header: upload, drag & drop, placement and storage. */
import { $, $$, sheet } from './dom.js';
import { state, currentDoc, persist, PHOTO_DEFAULTS } from './store.js';
import { savePhoto } from './photo-store.js';
import { confirmDialog } from './modal.js';

// Large enough for a sharp 4× export, small enough to keep storage light.
const MAX_PHOTO_SIZE = 1800;

/** Shows the current doc's photo with its size, offset and flip. */
export function applyPhoto() {
  const { photo, photoScale, photoX, photoY, flip } = currentDoc();
  const box = $('[data-photo]', sheet);
  const img = $('img', box);
  box.classList.toggle('has', Boolean(photo));
  if (photo) img.src = photo;
  else img.removeAttribute('src');
  img.style.transform = `translate(${photoX}px, ${photoY}px) scale(${photoScale / 100}) scaleX(${flip ? -1 : 1})`;
}

/** Removes the current system's photo (from the sheet and from storage). */
export function clearPhoto() {
  Object.assign(currentDoc(), { photo: null, ...PHOTO_DEFAULTS });
  savePhoto(state.system, null);
  applyPhoto();
  persist();
}

/** Decodes an image file and returns it downscaled as a PNG data URL (keeps transparency). */
async function readImage(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const scale = Math.min(1, MAX_PHOTO_SIZE / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/png');
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * @param {object} options
 * @param {() => void} options.onChange  Called after a new photo is set (to refresh the sidebar).
 */
export function initPhoto({ onChange }) {
  const input = $('#photo-file');

  async function setPhoto(file) {
    if (!file?.type.startsWith('image/')) return;
    let dataUrl;
    try {
      dataUrl = await readImage(file);
    } catch {
      await confirmDialog({
        title: 'Could not read image',
        text: 'That file could not be opened as an image. Try a PNG or JPG.',
        confirmLabel: 'OK',
        alert: true,
      });
      return;
    }
    Object.assign(currentDoc(), { photo: dataUrl, ...PHOTO_DEFAULTS });
    savePhoto(state.system, dataUrl);
    applyPhoto();
    persist();
    onChange();
  }

  $('#photo-pick').addEventListener('click', () => input.click());
  input.addEventListener('change', () => {
    setPhoto(input.files[0]);
    input.value = ''; // allow picking the same file again
  });

  // Click or drop on the photo area of the sheet
  const dropZones = () => $$('[data-photo]', sheet);
  sheet.addEventListener('click', (e) => e.target.closest('[data-photo]') && input.click());
  sheet.addEventListener('dragover', (e) => {
    e.preventDefault();
    const zone = e.target.closest('[data-photo]');
    dropZones().forEach((z) => z.classList.toggle('drag', z === zone));
  });
  sheet.addEventListener('dragleave', () => dropZones().forEach((z) => z.classList.remove('drag')));
  sheet.addEventListener('drop', (e) => {
    e.preventDefault();
    dropZones().forEach((z) => z.classList.remove('drag'));
    setPhoto(e.dataTransfer.files[0]);
  });
}
