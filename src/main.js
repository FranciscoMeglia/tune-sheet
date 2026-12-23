// Styles first, so each system's own CSS (imported by its module) comes after the shared rules.
import './styles/base.css';
import './styles/app.css';
import './styles/sheet.css';

import { sheet } from './app/dom.js';
import { SYSTEMS } from './systems/index.js';
import { state, currentDoc, currentSystem, docFor } from './app/store.js';
import { loadPhoto } from './app/photo-store.js';
import { applyTheme } from './app/theme.js';
import { initEditor, fillSheet, updateDerived, fitText } from './app/editor.js';
import { initColorToolbar, hideColorToolbar } from './app/color-toolbar.js';
import { initPhoto, applyPhoto } from './app/photo.js';
import { initControls, syncControls } from './app/controls.js';
import { initExport } from './app/exporter.js';
import { initStage, fitStage } from './app/stage.js';
import { initRotorflightImporter } from './app/rotorflight-importer.js';
import { initVbarImporter } from './app/vbar-importer.js';

/** Rebuilds the sheet for the current system and fills it from state. */
function render() {
  hideColorToolbar();
  sheet.innerHTML = currentSystem().template(currentDoc());
  sheet.dataset.system = state.system;
  fillSheet();
  applyTheme(currentDoc());
  applyPhoto();
  updateDerived();
  syncControls();
  fitText();
  fitStage();
}

/** Photos load asynchronously from IndexedDB; expired ones come back as null. */
async function restorePhotos() {
  for (const { id } of SYSTEMS) {
    const photo = await loadPhoto(id);
    if (photo) docFor(id).photo = photo;
  }
  applyPhoto();
  syncControls();
}

initEditor();
initColorToolbar();
initPhoto({ onChange: syncControls });
initControls({ render });
initExport();
initStage();
initRotorflightImporter({ render });
initVbarImporter({ render });

render();
restorePhotos();
document.fonts.ready.then(fitText);
