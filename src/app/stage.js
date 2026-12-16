/** Scales the fixed-width sheet down to fit the visible area (e.g. on phones). */
import { $, sheet } from './dom.js';
import { positionColorToolbar } from './color-toolbar.js';

const SHEET_WIDTH = 1200;

const stage = $('#stage');
const inner = $('#stage-inner');

export function fitStage() {
  const padding = innerWidth <= 900 ? 24 : 64;
  const scale = Math.min(1, (stage.clientWidth - padding) / SHEET_WIDTH);
  const scaled = scale < 1;
  inner.style.transform = scaled ? `scale(${scale})` : '';
  inner.style.height = scaled ? `${sheet.offsetHeight * scale}px` : '';
  inner.style.marginLeft = scaled ? '0' : '';
  positionColorToolbar();
}

export function initStage() {
  // Defer to the next frame: resizing inside a ResizeObserver callback would loop.
  let frame;
  const scheduleFit = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(fitStage);
  };
  new ResizeObserver(scheduleFit).observe(stage);
  new ResizeObserver(scheduleFit).observe(sheet);
}
