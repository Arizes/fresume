# Fresumey

**Fresumey** is a free, open-source, privacy-first resume and cover letter builder inspired by modern WYSIWYG document editors — with **every premium feature unlocked out of the box**, zero paywalls, zero watermarks, and unlimited pages and documents.

## Features (All 100% Free)

- **24 Complete Templates** — *Structure, Modern, Professional, Executive, Creative, Simple, Functional, College, Basic, Tech, Skill-Based, General, Hybrid, IT, Minimalist, Traditional, Combined, Foundation, Heritage, Expanse, Impact, Precision, Endurance, and Pulse*
- **74 Dual-Color Themes & 20 Creative Backgrounds** — Instant live theming via CSS Custom Properties (`--d-color-main`, `--d-color-accent`, `--d-page-margin`, etc.)
- **18 Typography Families + Fine-Grained Spacing** — Full control over text size, word spacing, and letter spacing
- **Full Custom Layout Engine** — Live column-balance ruler slider, custom margins & content spacing, A4 / US Letter paper sizes, single-column ATS toggle, **7 core sections + 14 specialized sections**, and **5 profile picture frame styles**
- **Pure-DOM Inline WYSIWYG Editing** — Direct `contenteditable` fields with a floating rich-text formatting toolbar, contextual section action bars, and **5 creative skill/language rating styles** (Pills, Bars, Dots, Stars, Minimal)
- **Built-in ATS Checker & Bullet Optimizer** — Real-time local scoring for contact info, action verbs, quantified metrics, word count, and one-click bullet improvements
- **Matching Cover Letter Builder** — Syncs header, template, font, and color theme automatically
- **Real-Text PDF Export & JSON Backups** — Clean `@media print` PDF export with selectable text, zero watermarks, plus local `localStorage` auto-save and portable JSON export/import

## Tech Stack

- **React 19** + **TypeScript** + **Vite**
- **Tailwind CSS v4** + CSS Custom Properties document engine
- **Lucide React** icons

## Getting Started

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
npm run preview
```

## AI Assistant

The chat in the editor posts to `/api/assistant`, a small Cloudflare Worker in `server/index.ts`. It runs on Workers AI through the `AI` binding in `wrangler.jsonc`, so there is no API key to set. Change the model with the `ASSISTANT_MODEL` variable there.

To use it locally, build once and start the API next to the Vite dev server. This uses your Cloudflare login and its Workers AI allowance:

```bash
npm run build
npx wrangler login
npm run dev:api
npm run dev
```

Without the Worker (for example on a plain static host) the chat falls back to a basic offline mode.

## Tests

```bash
npm test
```

## License

MIT © Fresumey Contributors
