KeyAuth Clone — Frontend + Backend Sample

Goal: Provide a KeyAuth-like dashboard UI (frontend) that works with a Firestore backend and a Node/Express example backend.

Frontend
- Files to edit: `index.html`, `panel.html`, `styles.css`, `panel.css`, `genel.js`, `s.js`, `cdn.js`, `scriptbundele.js`
- Steps to run locally: open `index.html` and `panel.html` with a static host or preview connector (e.g., `live-server` or Netlify).

Firebase Setup
- Configure your Firebase project and update `firebase.js` config with your keys.
- For backend token verification, obtain a Firebase service account JSON and set it as `FIREBASE_SERVICE_ACCOUNT` env var for the backend.

Backend (Node/Express sample)
- Location: `backend/`
- Install: `cd backend && npm install`
- Start: `npm run dev` (requires `nodemon`) or `npm start`.
- Configure `.env` or env vars for `FIREBASE_SERVICE_ACCOUNT` (path to service account JSON file) and `PORT`.
- The backend exposes sample DataTables endpoints under `/api/*` responding in DataTables format.

DataTables & Auth
- DataTables AJAX calls will send the Firebase ID token as `Authorization: Bearer <idToken>`.
- The backend validates tokens using `firebase-admin`.

HWID Note
- Browsers cannot read HWID; implement a native client (electron/C#/c++) to collect HWID and create sessions; clients send HWID to the backend via API.

Next actions
- I can implement Firestore queries in the backend endpoints and add create/edit/delete endpoints if you want.
- I can help add more detailed UI to match KeyAuth, including license generation, tokens, and sessions logic.

If you want to continue, tell me which part to focus on first:
- Build Node/Express endpoints (`/api/users`, `/api/licenses` etc.) using Firestore
- Finish UI polish and tie more UI actions to those endpoints
- Implement full CRUD and business logic for license generation and HWID enforcement
