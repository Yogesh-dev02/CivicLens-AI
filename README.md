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

Select **Choose location on map** to see the world, or type a city or town first. Search for a city, village, street or public landmark. Pick a result, zoom to the street and tap the exact spot. **Use current location** on the form or in the map asks for a single device location reading. The blue dot marks the device position and the blue circle shows its reported accuracy when available. Tap the issue site to move the red report pin. When a nearby town is suggested, check its name before selecting it. The browser compares coordinates against a small regional file from CivicLens. It does not send the coordinates to the text search service. Cancel the request or close the picker to discard the pending reading. **Confirm location** copies the pin to the report. Check the city and landmark before submitting.

The [map picker](src/LocationPicker.jsx) uses Leaflet and OpenStreetMap tiles. It needs internet access for street imagery. If the map is unavailable, try **Retry map**, use GPS or paste latitude and longitude. You can also close the picker and submit with a public landmark alone. Avoid private addresses, faces and number plates.

City suggestions come from a compact index built from [GeoNames](https://www.geonames.org/) via [cities.json](https://github.com/lutangar/cities.json) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The build groups entries by name prefix and includes regional names and coordinates. The browser loads relevant files from this site. Pressing Search for a place name sends the search text through the Cloudflare `/api/places` endpoint to [Photon](https://photon.komoot.io/). If no result comes back, the Worker checks the public place name against geotagged English Wikipedia articles. Neither service receives report descriptions or device coordinates from the app. An optional Google Maps link lets you check unmatched search text externally and copy a coordinate pair. The Worker keeps a small in-memory cache for five minutes and does not write searches to D1. When the Worker or search service is unavailable, city suggestions still work from the static files. The public service can throttle traffic. Use a dedicated provider before scaling beyond a pilot.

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
