# Tune Sheet

A simple web tool for RC helicopter pilots to build a clean, shareable **tune sheet** of their setup and export it as a high‑resolution PNG, ready to post on Facebook, Instagram or forums.

Supports **VBar Control EVO** and **Rotorflight**.

## Features

- Fill in your values directly on the sheet: click any value and type.
- Upload a photo of your model (a transparent PNG looks best).
- Customize the background gradient, accent color and value colors, and highlight individual values.
- VBar: values that change between banks are highlighted automatically.
- Export as PNG at up to 4800 px wide.

## Privacy

There is no backend. Everything runs in your browser: your values are saved locally on your device and never uploaded anywhere. Your model photo is deleted automatically after 24 hours.

## Run locally

```bash
npm install
npm run dev
```

`npm run build` outputs a static site to `dist/`, ready to deploy on Vercel or any static host.

---

Made with ♥ by **Francisco Meglia** · [Instagram](https://www.instagram.com/fran_meglia_heli/) · [Facebook](https://www.facebook.com/francisco.meglia/) · [LinkedIn](https://www.linkedin.com/in/franciscomeglia/)
