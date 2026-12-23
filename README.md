# Tune Sheet

A simple web tool for RC helicopter pilots to build a clean, shareable **tune sheet** of their setup and export it as a high‑resolution PNG, ready to post on Facebook, Instagram or forums.

Supports **VBar Control EVO** and **Rotorflight**.

## Features

- Fill in your values directly on the sheet: click any value and type.
- Upload a photo of your model (a transparent PNG looks best).
- Customize the background gradient, accent color and value colors, and highlight individual values.
- VBar: values that change between banks are highlighted automatically.
- Export as PNG at up to 4800 px wide.
- Import Rotorflight CLI `diff all` / `dump all` text files locally; supported tune values fill the Rotorflight sheet.
- Import VBar EVO setup files locally; supported values fill the VBar sheet.

## Rotorflight import

Use **Import diff / dump** and select a `.txt` or `.diff` file saved from the Rotorflight Configurator. The file is parsed in your browser and is not uploaded to a server. PID/rate profiles beyond the three shown on the sheet are reported and skipped. Matching servo outputs 1–3 and output 4 are summarized as center pulse and update rate in the Cyclic and Tail fields. CRSF packet rate and telemetry ratio are shown only when their explicit CLI settings are present; the receiver protocol alone is not enough to infer them. The importer does not validate whether a configuration is safe to fly.

## VBar EVO import

Save the setup from the radio with a `.txt` extension, then use **Import VBar EVO setup** to choose (or drop) it. If the file has no extension, just rename it: its content is binary, so opening it and saving it in a text editor breaks it. It is parsed in your browser, never uploaded.

- Banks 1–3 and the general setup fill the sheet. The autorotation bank is read but not shown.
- Some options (swashplate type, servos, governor mode, sensor…) haven't been located in the file. Fill them in on the sheet.
- Tail servo, tail direction and trims aren't fully verified. An unknown RPM range or tail servo is reported and left empty instead of guessed.
- Importing keeps your photo, model name, signature, colors and the fields completed by hand.
- **Motor-driven tail** is detected from the file and can be changed by hand. It shows Torque Extension and switches the names of two tail parameters.

The file map was worked out by comparing setups with the radio's screens (VBar EVO V8.x, two helis). It is not official Mikado documentation, so always compare the sheet with your radio. The importer is read-only: never use it to create or modify VBar files.

## Privacy

There is no backend. Everything runs in your browser: your values are saved locally on your device and never uploaded anywhere. Your model photo is deleted automatically after 24 hours.

## Run locally

```bash
npm install
npm run dev
```

`npm run build` outputs a static site to `dist/`, ready to deploy on Vercel or any static host.

## Adding a flybarless system

Want a sheet for another system (Brain2, Ikon, Spirit, Mikado, …)? Each system lives in its own folder and is described by plain data plus a small template. You don't need to touch the app code.

### Project structure

```
src/
├── main.js               Entry point: wires everything together
├── app/                  The editor: state, storage, photo, colors, export…
├── sheet/                Building blocks to write sheets (fields, tables, cards…)
├── styles/               Shared styles (app UI + sheet)
└── systems/
    ├── index.js          Registry: the list of available systems
    ├── vbar/
    │   ├── index.js      Definition + template
    │   ├── example.js    Values for "Load example"
    │   └── style.css     Styles specific to this sheet (optional)
    └── rotorflight/      Same structure
```

### Steps

1. **Fork** the repo and run `npm install` and `npm run dev`.
2. **Copy** `src/systems/rotorflight/` to a new folder, e.g. `src/systems/brain2/`.
3. **Edit `index.js`** in the new folder. It exports one object:

   ```js
   export default {
     id: 'brain2',          // unique, lowercase, never change it once published (saved data uses it)
     name: 'Brain2',        // sidebar button label
     theme: { a: '#1c5a8a', b: '#1c8a6a', base: '#1a1b1e', accent: '#38bdf8' }, // default colors
     bankDiff: false,       // true if the sheet uses bankTable() and should highlight bank differences
     template,              // (doc) => HTML string, built with the helpers below
     example,               // values for "Load example" (from example.js)
   };
   ```

4. **Register it** in `src/systems/index.js`:

   ```js
   import brain2 from './brain2/index.js';
   export const SYSTEMS = [vbar, rotorflight, brain2];
   ```

5. **Fill `example.js`** with a realistic setup (optional, but nice to have).
6. Check it in the browser: fill everything, try very long values, export a PNG. In dev mode, mistakes in the definition (bad id, duplicate id, invalid colors) are reported in the browser console.
7. Open a **pull request** with a screenshot of the exported sheet.

### Building a template

A template is a function that returns HTML. Build it from the helpers in `src/sheet/`, which already handle editing, saving, colors, overflow (ellipsis) and export:

```js
import { header, section, grid, card, table, keyValues, footer } from '../../sheet/index.js';

const template = () => `
${header()}
${section('PID gains')}
${grid([
  card('Cyclic', table('pid', { columns: ['P', 'I', 'D'], rows: ['Roll', 'Pitch'] })),
  card('Setup', keyValues('setup', [{ label: 'Receiver' }, { label: 'Main rotor', numeric: true }])),
])}
${footer()}`;
```

| Helper | What it renders | Keys it creates |
| --- | --- | --- |
| `header({ subtitleIcon })` | Model photo, title, subtitle, controller badge, system name | `title`, `subtitle`, `badge`, `brand` |
| `section(title, { subtitleKey })` | Section heading, with an optional editable subtitle | `subtitleKey` |
| `grid(items, columns)` | A row of cards. `columns` is a count (default 3) or widths like `'2fr 1fr'` | — |
| `stack(...parts)` | Stacks several cards in one grid column | — |
| `card(label, body, { fill })` | A panel. `label` can be an array, joined with `·` | — |
| `table(prefix, { columns, rows })` | Numeric table (e.g. PIDs) | `prefix.row.column` |
| `bankTable(prefix, rows, { banks })` | Numeric rows per bank/profile (B1, B2, B3) | `prefix.row.b1`… |
| `keyValues(prefix, rows)` | Label / value list | `prefix.label` |
| `gearRatio(key)` | Two tooth counts plus the computed ratio | `key.a`, `key.b` |
| `equipmentTags(prefix, groups)` | Editable tag lists (servos, ESC, motor…) | `prefix.group` |
| `notes(key)` | Bullet notes, one per line | `key` |
| `field(key, { numeric, placeholder })` | A single editable value, for custom layouts | `key` |
| `footer({ legend })` | Footer with the "Setup by" signature | `signature` |

Keys come from the labels: `'Coll. Precomp.'` becomes `coll_precomp`. Once a system is published, **don't rename labels or prefixes without a reason**: people's saved values are stored under these keys.

Rules for templates:

- Use the helpers, not `innerHTML` with user data. Values are always inserted as text, never as HTML.
- Mark numeric values with `numeric: true` (tables do it for you). Only digits, `.` `,` `+` `-` can be typed.
- The sheet is always 1200 px wide. Long values must be cut with an ellipsis and must never break the layout. The helpers already do this; test it with long text anyway.
- Put sheet-specific CSS in your folder's `style.css` and prefix every class with the system id (`.brain2-…`), so systems never affect each other.

### Example values

`src/sheet/example-helpers.js` keeps `example.js` short:

```js
import { tableValues, bankValues, prefixed } from '../../sheet/index.js';

export default {
  title: 'Goblin Competizione',
  ...tableValues('pid', ['p', 'i', 'd'], { roll: [40, 60, 10], pitch: [42, 60, 12] }),
  ...bankValues('main', { cyclic_gain: [55, 55, 60], swash_algorithm: 'Optimized' }), // number = all banks, array = per bank
  ...prefixed('setup', { receiver: 'SRXL2', main_rotor: 690 }),
};
```

---

Made with ♥ by **Francisco Meglia** · [Instagram](https://www.instagram.com/fran_meglia_heli/) · [Facebook](https://www.facebook.com/francisco.meglia/) · [LinkedIn](https://www.linkedin.com/in/franciscomeglia/)
