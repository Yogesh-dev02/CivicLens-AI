# CivicLens AI 2.0
Civic reporting prototype for documenting local infrastructure issues and reviewing repair evidence. The hosted experience is a browser-local simulation with fictional Mathura cases. It is not connected to government services. No image recognition takes place in demo mode.

## Run on Windows / VS Code
Install Node.js 22+ and run:
```sh
npm install
npm run dev
```
Open the Vite URL. Use Report an issue → Load sample report → Generate demo draft → confirm the suggested duplicate or create a separate report. Switch the role to Authority, open a case, assign it, mark in progress, submit simulated review, switch to Citizen and confirm/dispute the repair. Map markers and filters work; tiles require internet. Records persist locally and sync between tabs on the same origin. Reset in Settings. No real GPS data is sent to a server in demo mode.

## Enable Gemini
Copy .env.example to .env. Get an API key from https://aistudio.google.com/apikey and choose a Flash model available to your account (set GEMINI_MODEL). Never use a VITE_ prefix for private secrets. In terminal one run npm start; in terminal two npm run dev. Vite proxies /api to Node on port 5050. The health check marks Gemini configured, but an actual successful call is required to verify access. Upload a civic photo and analyze; review and edit the draft. For visual comparison, submit your own before and after photographs, then require citizen approval. Images are compressed in the client; remove faces, vehicle plates and private information before upload. Google API terms and data handling apply.
Official docs: https://ai.google.dev/gemini-api/docs/structured-output and https://ai.google.dev/gemini-api/docs/image-understanding.
Node API listens on localhost by default; public binding requires Supabase JWT validation. Configure SUPABASE_URL and SUPABASE_ANON_KEY for auth, set FRONTEND_ORIGIN to exact frontend origin and provide an access token in Settings (memory only). Do not deploy as a production public service without additional auth, per-role authorization, durable rate limiting, monitoring and abuse defenses. Gemini output is validated and must be reviewed; it never changes status automatically.

## Supabase
database/schema.sql defines tables, safe restrictive RLS, and departments. This is an integration starter, NOT a deployed database. The React frontend intentionally keeps demo complaints in localStorage. To go live, add authenticated signup/profile creation, trusted server RPCs for assigning and transitioning cases, storage policies for private evidence, redacted public views, realtime subscriptions and integration tests. Do not reuse the demo role picker for authorization. No actual municipal integration or predictive analytics is claimed.

## Architecture
React/Vite/Tailwind + local demo store → optional Node Express API → Google Gemini (image and text) and Supabase JWT validation. Map uses OpenStreetMap tiles with a schematic fallback. Duplicate candidates use Haversine distance <=100m with same category, excluding resolved cases; user confirms. Priority is heuristic (severity*10 + impact*6 + capped age + capped report count). No computer-vision matching of duplicate images. No actual repair proof or emergency dispatch. Gemini assesses a single issue per report; multi-issue extraction, image duplicate similarity and predictive maintenance are future extensions.

## Build and testing
npm test
npm run build
npm start (serves dist and API)
VITE_API_URL can point at a separately deployed Node API before building. The ChatGPT Sites deployment is static and uses demo mode until a separate API is configured. Test data is fictional. Actual Gemini calls and Supabase migration require credentials and a configured project.

## 3-minute demonstration
1. Show map and issue breakdown. 2. Generate report draft and merge near duplicate. 3. Switch authority role, assign a report, upload after evidence and request review. 4. Switch citizen role, confirm/dispute. 5. Explain the distinction between local demo and real Gemini integration, show measured tests, and describe next steps.

## Voice input
The report form offers English and Hindi dictation using browser speech recognition where available. Microphone permission is required; browser speech services may process audio remotely. Typing remains available. This is not a full bilingual interface.

## Competition use
This is an existing prototype. Confirm the event rules before reusing any code. Disclose AI assistance where required.

## Windows one-click launcher
Double-click START.bat to install dependencies and build once, then serve the production frontend and API together on http://127.0.0.1:5050. If source changes, run npm.cmd run build again. Keep the terminal open. For a different port, update the launch address manually.

## Judge walkthrough and structured export
Use Judge walkthrough in the sidebar for a guided three-minute demonstration, then export a filtered CSV from the report list. The CSV includes IDs, categories, departments, status, priority, report counts and creation time; it excludes descriptions, addresses, photos and precise coordinates. Formula-like cells are escaped. The public site still uses local demo data and simulated roles.
Public demo: https://civiclens-ai-dby.pages.dev/
Source repository: https://github.com/Yogesh-dev02/CivicLens-AI

## Multi-city demo
Kanpur is the default city for the updated prototype. Switch between Kanpur and Mathura in the sidebar. Each city has independent browser-local fictional sample reports, its own map centre, and matching sample duplicate workflow. Locations are illustrative and do not establish real civic complaints. Public site: https://civiclens-india.pages.dev/

## Live civic reporting pilot (December 2026)

Production: https://civiclens-india.pages.dev/ — private, persistent citizen reports in Cloudflare D1. Kanpur default, Mathura optional. The judge demonstration is isolated at https://civiclens-india.pages.dev/?demo=1 and remains browser-local.

Citizens can create a report, optionally attach a recompressed photo and GPS coordinates, download a private receipt, retrieve the report with its random tracking code, and delete it. A tracking code is a bearer credential: store it securely and never publish it. The database stores only its SHA-256 hash. The live API validates fields and request size, rate-limits requests, and rejects cross-origin writes. It does not publicly list reports. Never upload identifying information. No reports are dispatched to a municipal service.

Deployment: npm run build; copy cloudflare/worker.js to dist/_worker.js; upload dist contents to Cloudflare Pages with a production D1 binding named REPORTS_DB. The worker initializes its own tables. The optional admin desk is disabled until an administrator adds a strong, random secret ADMIN_KEY in Cloudflare Pages production variables/secrets and redeploys. Never commit that credential. The administrator role is for the project operator, not a government official. Citizen confirmation follows an administrator request for verification. AI category suggestions in live mode use local text rules; Gemini is not connected to the public pilot. For local demo use http://localhost:5173/?demo=1; the Node server is the older optional Gemini integration, not a D1 emulator.

A production launch beyond a limited pilot needs municipal partnership, abuse monitoring, retention policy, secure multi-user administrator authentication, and external security review. Do not treat the current app as emergency dispatch.

## Choose your own report location
Live reports now accept any manually entered city or town, with Kanpur as the starting suggestion. Select a point on the interactive OpenFreeMap (OpenStreetMap-derived) map, enter coordinates manually, or opt in to device GPS. Confirm the pin and then submit the report. The selected city and coordinates are stored privately with the existing D1 report; only someone with its tracking receipt can retrieve it. The judge demo remains separate and retains its two fictional city workspaces.
