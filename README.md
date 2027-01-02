# CivicLens AI 2.0

[**Try the demo**](https://civiclens-india.pages.dev/?demo=1) · [Open the live pilot](https://civiclens-india.pages.dev/) · [Project guide](https://yogesh-dev02.github.io/Portfolio/projects/civiclens-ai/)

Report a local problem, mark its location and track the response. CivicLens is an independent pilot. Reports stay within the project. It does not dispatch municipal or emergency services.

| Mode | What you can do | Where the data goes |
| --- | --- | --- |
| [Demo](https://civiclens-india.pages.dev/?demo=1) | Review fictional cases, check duplicates and simulate repairs in Kanpur or Mathura. | Browser storage, separate for each city. |
| [Live pilot](https://civiclens-india.pages.dev/) | Choose a city or town, submit a report and follow it with a private receipt. | Cloudflare D1 through the [reporting API](cloudflare/worker.js). |

## Three-minute walkthrough

1. Open the **demo** and select **Kanpur**. Choose **Judge walkthrough** → **Start sample report** → **Load sample report** → **Generate demo draft**.
2. Review the suggested match for the pothole in Kakadeo. The [matching logic](src/model.js) checks for unresolved reports in the same category within 100 metres. You decide whether to confirm the existing report or create a new one.
3. In the simulated **Authority** role, assign a report, mark it in progress and request a review of the repair. Switch to **Citizen** to confirm or dispute the result.
4. In **All reports**, filter the list and export a CSV. The summary excludes descriptions, photos, addresses and precise coordinates.

The demo uses sample data and text rules by default. Map tiles require internet access. Input by voice is optional on supported browsers. Browser speech services may process audio remotely.

## Run locally

Use Node.js 24 for the included tests, which use the built-in SQLite module. Run these commands from the repository root.

```sh
npm ci
npm test
npm run dev
```

Open [the local demo](http://localhost:5173/?demo=1). If Vite uses another port, append `/?demo=1` to the address it prints. Opening the root without that query selects the live interface, which expects a Cloudflare Worker and a D1 database.

- **Windows** — Double-click [START.bat](START.bat). It installs dependencies and builds on first use. Keep the terminal open and visit [the local demo on port 5050](http://127.0.0.1:5050/?demo=1). After source changes, rebuild with `npm.cmd run build`.
- **Static demo** — Run `npm run build` once, then `node OFFLINE-DEMO.mjs`. The launcher serves the built `dist` folder on a local port. Use `--no-open` to print the address without launching a browser.
- **Local API** — Run `npm run build` followed by `npm start` to serve the built frontend and optional Express API on port 5050. This server has no D1 backend.

## Live reporting

Kanpur is the starting suggestion. Enter any city or town and select a location using the [map picker](src/LocationPicker.jsx), manual coordinates or optional GPS. The street map uses Leaflet and OpenStreetMap raster tiles, with no WebGL requirement. Tap the street and confirm the pin. You can also paste a latitude, longitude pair into either coordinate field. If the tiles do not load, use Retry map, GPS, manual coordinates or close the picker and submit a public street or landmark alone. Check the pin before submitting. Avoid faces, number plates and private details in photos or text.

**Keep the receipt private.** Anyone with the report ID and tracking code can view or delete the report. The database stores a hash of the code. A lost code cannot be recovered. The pilot uses text rules for category suggestions. Gemini is separate from the hosted pilot.

### Deploy the pilot

1. Run `npm run build` and copy `cloudflare/worker.js` to `dist/_worker.js`.
2. Deploy the contents of `dist` to Cloudflare Pages with a D1 binding named `REPORTS_DB`. The Worker initializes its tables.
3. For the optional administrator desk, configure a strong random `ADMIN_KEY` as a Cloudflare secret and redeploy. Never put that key in Git. The administrator is the project operator. A citizen can confirm or dispute a repair after the operator requests verification.

Before wider use, plan for data retention, abuse monitoring, multi-user administration and independent review. Municipal integration would require an agency partnership.

## Optional local integrations

### Gemini

Copy `.env.example` to `.env` and configure a [Gemini API key](https://aistudio.google.com/apikey) and an available Flash model in `GEMINI_MODEL`. Keep private keys out of variables prefixed with `VITE_`. Run `npm start` and `npm run dev` in separate terminals. Vite proxies `/api` to port 5050. Use `VITE_API_URL` for a separate API.

A configured health check alone cannot verify model access. Test with a non-sensitive image you have permission to share and review the draft. Google processes uploaded content when you use this integration. The model never changes report status automatically. Review the [image guide](https://ai.google.dev/gemini-api/docs/image-understanding) and [structured output guide](https://ai.google.dev/gemini-api/docs/structured-output).

### Supabase

The [SQL schema](database/schema.sql) is an optional starting point for a separate backend. The Express API binds to localhost by default. Public binding requires Supabase JWT validation. Set `SUPABASE_URL`, `SUPABASE_ANON_KEY` and the exact `FRONTEND_ORIGIN`. The demo can keep an access token in memory through Settings.

The demo role picker only simulates permissions. A shared deployment needs authenticated profiles, role checks, private evidence storage, appropriate rate limits, access policies and integration tests.

## Competition use

This is an existing prototype. Check event rules before reusing it and disclose AI assistance where required.
