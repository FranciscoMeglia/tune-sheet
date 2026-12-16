import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

// Apply the same security headers as production (vercel.json) to `vite preview`,
// so the CSP can be tested locally before deploying.
const vercel = JSON.parse(readFileSync(new URL('./vercel.json', import.meta.url), 'utf8'));
const headers = Object.fromEntries(vercel.headers.find((h) => h.source === '/(.*)').headers.map((h) => [h.key, h.value]));

export default defineConfig({
  preview: { headers },
});
