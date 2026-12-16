import { sheet } from './dom.js';

/** Background presets offered in the sidebar. */
export const PRESETS = [
  { a: '#9b1c1c', b: '#1e3a8a', base: '#1a1a1e', accent: '#ef4444' }, // red / blue
  { a: '#8a4a1c', b: '#9a531c', base: '#1c1b1d', accent: '#f7931e' }, // ember
  { a: '#0e7490', b: '#1e40af', base: '#16181c', accent: '#22d3ee' }, // ocean
  { a: '#166534', b: '#3f6212', base: '#18191a', accent: '#4ade80' }, // forest
  { a: '#6d28d9', b: '#be185d', base: '#19171d', accent: '#c084fc' }, // violet
  { a: '#a16207', b: '#78350f', base: '#1b1a18', accent: '#facc15' }, // gold
  { a: '#71717a', b: '#52525b', base: '#18181b', accent: '#e4e4e7' }, // mono
];

/** "#rrggbb" + alpha → "rgba(r, g, b, a)" */
const withAlpha = (hex, alpha) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${Math.max(0, Math.min(1, alpha))})`;
};

/** Paints the sheet background and sets the color/size variables used by the sheet's CSS. */
export function applyTheme(doc) {
  const { a, b, base, accent, value, int, size } = doc.theme;
  const strength = int / 100;
  sheet.style.background = [
    `radial-gradient(ellipse ${size}% ${size * 0.55}% at 0% 0%, ${withAlpha(a, strength)}, transparent 75%)`,
    `radial-gradient(ellipse ${size}% ${size * 0.55}% at 100% 100%, ${withAlpha(b, strength * 0.85)}, transparent 75%)`,
    base,
  ].join(',');
  sheet.style.setProperty('--accent', accent);
  sheet.style.setProperty('--value', value);
  sheet.style.setProperty('--sig', `${doc.sigSize}px`);
  // the sidebar's buttons and sliders follow the sheet's accent
  document.documentElement.style.setProperty('--ui-accent', accent);
}
