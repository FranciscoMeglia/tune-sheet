/** "Download PNG": renders the sheet to an image in the browser with html-to-image. */
import { toPng } from 'html-to-image';
import { $, sheet, download } from './dom.js';
import { currentDoc, currentSystem } from './store.js';
import { hideColorToolbar } from './color-toolbar.js';

// iOS Safari can't create canvases larger than ~16.7M pixels.
const IOS_MAX_PIXELS = 16_000_000;

const isIOS = () => /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isSafari = () => /^((?!chrome|android).)*safari/i.test(navigator.userAgent);

/** "ILgoblin Competizione" + vbar → "ilgoblin-competizione-vbar" */
function fileName() {
  const title = (currentDoc().values.title || 'tune-sheet').normalize('NFD').replace(/[̀-ͯ]/g, '');
  const base = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'tune-sheet';
  return `${base}-${currentSystem().id}.png`;
}

/** Skips editor-only parts: the empty photo <img> (it would make html-to-image fail) and the photo placeholder. */
const includeInExport = (node) => !(node.tagName === 'IMG' && !node.getAttribute('src')) && !node.classList?.contains('photo-ph');

async function exportPng() {
  const button = $('#export');
  const message = $('#export-msg');
  button.disabled = true;
  button.textContent = 'Generating…';
  message.textContent = '';
  document.activeElement?.blur?.();
  hideColorToolbar();
  sheet.classList.add('exporting'); // hides placeholders and editing highlights

  try {
    await document.fonts.ready;
    let pixelRatio = Number($('#quality').value);
    if (isIOS()) pixelRatio = Math.min(pixelRatio, Math.sqrt(IOS_MAX_PIXELS / (sheet.offsetWidth * sheet.offsetHeight)));

    const options = { pixelRatio, cacheBust: true, backgroundColor: currentDoc().theme.base, filter: includeInExport };
    if (isSafari()) await toPng(sheet, options); // Safari sometimes drops images/fonts on the first pass
    download(await toPng(sheet, options), fileName());

    message.textContent = `Done · ${Math.round(sheet.offsetWidth * pixelRatio)} × ${Math.round(sheet.offsetHeight * pixelRatio)} px`;
  } catch (err) {
    console.error(err);
    message.textContent = 'Export failed. Try a lower resolution.';
  } finally {
    sheet.classList.remove('exporting');
    button.disabled = false;
    button.textContent = 'Download PNG';
  }
}

export function initExport() {
  $('#export').addEventListener('click', exportPng);
}
