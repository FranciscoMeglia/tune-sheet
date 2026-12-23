/** "Import VBar EVO setup": fills the VBar sheet from the setup file saved by the radio. */
import { $ } from './dom.js';
import { state, docFor, hasValues, persist } from './store.js';
import { getSystem } from '../systems/index.js';
import { confirmDialog } from './modal.js';
import { hasExtension } from './file-type.js';
import { FILE_SIZE, VbarParseError, parseVbarSetup } from './vbar-parser.js';
import { vbarToSheet } from './vbar-adapter.js';

const ERRORS = {
  NOT_TXT: 'Only .txt files are accepted. Rename the setup file so it ends in .txt, without opening or editing it.',
  BAD_SIZE: "This file doesn't look like a VBar EVO setup. Export it again and select it without modifying it.",
  BAD_FORMAT: "Couldn't read this file as a VBar EVO setup.",
};

/** Whether the sheet still shows the untouched "Load example" data. */
const isExample = ({ values }, { example }) =>
  Object.keys({ ...example, ...values }).every((key) => values[key] === example[key]);

export function initVbarImporter({ render }) {
  const section = $('#vbar-import-section');
  const input = $('#vbar-file');
  const status = $('#vbar-status');

  const showStatus = (text, isError = false) => {
    status.textContent = text;
    status.classList.toggle('error', isError);
  };

  async function importFile(file) {
    if (!hasExtension(file.name, ['txt'])) {
      showStatus(ERRORS.NOT_TXT, true);
      return;
    }

    let setup;
    try {
      // one extra byte is enough to notice that the file is too big
      setup = parseVbarSetup(await file.slice(0, FILE_SIZE + 1).arrayBuffer());
    } catch (err) {
      showStatus(err instanceof VbarParseError ? ERRORS[err.code] : "Couldn't open this file.", true);
      return;
    }

    const doc = docFor('vbar');
    const fromExample = isExample(doc, getSystem('vbar'));
    const confirmed =
      !hasValues(doc) ||
      (await confirmDialog({
        title: 'Import VBar EVO setup?',
        text:
          `The values on this sheet will be replaced with the ones from “${setup.modelName || file.name}”. ` +
          (fromExample
            ? 'The example data will be removed. Your photo and colors will be kept.'
            : "Your photo, model name, signature, colors and the fields the file doesn't have will be kept."),
        confirmLabel: 'Import values',
      }));
    if (!confirmed) return;

    const { values, importedCount } = vbarToSheet(setup, fromExample ? {} : doc.values);
    Object.assign(doc, { values, motorTail: setup.motorTail });
    state.system = 'vbar';
    render();
    persist();
    showStatus([`Imported ${importedCount} values.`, ...setup.warnings].join(' '));
  }

  $('#vbar-import').addEventListener('click', () => input.click());
  input.addEventListener('change', () => {
    const file = input.files[0];
    input.value = ''; // allow picking the same file again
    if (file) importFile(file);
  });

  section.addEventListener('dragover', (e) => {
    e.preventDefault();
    section.classList.add('drag');
  });
  section.addEventListener('dragleave', (e) => {
    if (!section.contains(e.relatedTarget)) section.classList.remove('drag');
  });
  section.addEventListener('drop', (e) => {
    e.preventDefault();
    section.classList.remove('drag');
    if (e.dataTransfer.files[0]) importFile(e.dataTransfer.files[0]);
  });

  $('#motor-tail').addEventListener('change', (e) => {
    docFor('vbar').motorTail = e.target.checked;
    render();
    persist();
  });
}
