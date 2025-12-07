KeyAuth Backend Sample

This is a minimal Node/Express backend scaffold to demonstrate API endpoints and Firebase Admin token verification. It is intended as an MVP — a starting point for implementing a full licensing system.

Setup
1. Create a Firebase service account and download the JSON file.
2. Copy the JSON path to `FIREBASE_SERVICE_ACCOUNT` in `.env` or set `GOOGLE_APPLICATION_CREDENTIALS`.
3. Run:

```bash
npm install
npm run dev
```

Environment
- Set `FIREBASE_SERVICE_ACCOUNT` to the JSON file path for firebase-admin initialization.

Available Endpoints (MVP)
- Public:
	- POST /api/licenses/verify
	- POST /api/logs/record
- Admin (requires Firebase admin token or API key):
	- POST /api/licenses/create
	- POST /api/licenses/revoke
	- GET  /api/licenses/:code
	- POST /api/licenses/fetch
	- POST /api/users/fetch
	- POST /api/users/create
	- POST /api/apikeys/create
	- POST /api/apikeys/revoke
	- POST /api/logs/fetch
	- GET  /api/stats/summary

Notes
- For production, replace the sample DataTables fetch with Firestore server-side pagination, ordering and searching.
- The backend accepts either Firebase ID tokens (Authorization: Bearer <idToken>) or `x-api-key` for server-to-server requests.

Quick Commands / Examples
Use a valid Firebase ID token or an API key with `admin:true` for admin-only endpoints.

Verify license (public):
```bash
curl -X POST -H "Content-Type: application/json" -d '{"key":"YOUR-LICENSE-CODE","hwid":"SOMEHWID"}' http://localhost:3000/api/licenses/verify
```

Create license (admin):
```bash
curl -X POST -H "Content-Type: application/json" -H "Authorization: Bearer <idToken>" -d '{"expiresAt":"2026-12-31T00:00:00Z","allowHwidBinding":true}' http://localhost:3000/api/licenses/create
```

Create API Key (admin):
```bash
curl -X POST -H "Content-Type: application/json" -H "Authorization: Bearer <idToken>" -d '{"name":"server-key","admin":true}' http://localhost:3000/api/apikeys/create
```