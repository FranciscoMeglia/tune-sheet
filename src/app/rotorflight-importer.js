import { $ } from './dom.js';
import { state, currentDoc, persist } from './store.js';
import { confirmDialog } from './modal.js';
import { hasExtension } from './file-type.js';
import { parseRotorflightDiff } from './rotorflight-diff.js';

const MAX_FILE_SIZE = 2 * 1024 * 1024;

/** Read tune-sheet values from a Rotorflight CLI diff/dump. Unknown settings are ignored. */
export function initRotorflightImporter({ render }) {
  const input = $('#diff-file');
  const button = $('#diff-import');
  const status = $('#diff-status');

  button.addEventListener('click', () => input.click());
  input.addEventListener('change', async () => {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (!hasExtension(file.name, ['txt', 'diff'])) {
      status.textContent = 'Only .txt and .diff files are accepted.';
      return;
    }
    if (file.size > MAX_FILE_SIZE) {
      status.textContent = 'File too large (maximum 2 MB).';
      return;
    }

    try {
      const sourceText = await file.text();
      const { values, settingCount, warnings } = parseRotorflightDiff(sourceText);
      const importedCount = Object.keys(values).length;
      if (!importedCount) {
        status.textContent = 'No supported Rotorflight tune values found in this file.';
        return;
      }
      const confirmed = await confirmDialog({
        title: 'Import Rotorflight diff?',
        text: `${importedCount} sheet values were found. Importing replaces the current Rotorflight values but keeps the photo and appearance settings. This only creates a visual tune sheet; it does not validate flight safety.${/not flight-ready|migration draft/i.test(sourceText) ? ' The file itself is marked as a non-flight-ready migration draft.' : ''}`,
        confirmLabel: 'Import values',
      });
      if (!confirmed) return;

      state.system = 'rotorflight';
      const doc = currentDoc();
      doc.values = values;
      doc.colors = {};
      render();
      persist();
      status.textContent = [`Imported ${importedCount} values from ${settingCount} settings.`, ...warnings].join(' ');
    } catch {
      status.textContent = 'Could not read this file as text.';
    }
  });
}
