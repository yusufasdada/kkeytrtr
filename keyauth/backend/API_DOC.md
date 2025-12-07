# KeyAuth Backend API Documentation

**Base URL:** `https://yusufii.netlify.app`

## Authentication
- Firebase ID token: `Authorization: Bearer <idToken>` header — tokens are verified and `req.user` will be available.
- API key: `x-api-key` header — can be used for programmatic or server-to-server interaction.
- Admin-only endpoints must be accessed either using a token with admin claim (or Firestore users collection role) or an admin API key.

## Collections
- `licenses` — license documents keyed by license code. Fields: code, note, createdBy, createdAt, expiresAt, allowHwidBinding, maxHwids, hwids[], revoked, lastUsedAt.
- `users` — application user documents keyed by Firebase UID. Fields: uid, displayName, email, roles[], createdAt, lastLogin, lastHwid, banned.
- `apiKeys` — API keys for server integrations. Fields: key, name, admin, createdAt.
- `logs` — event entries for usage and auditing.
- `hwid_bans` — banned HWID records. Fields: hwid, reason, bannedBy, bannedAt, active.

## Endpoints

### Public Endpoints:

#### POST `/api/licenses/verify`
Verify a license code and optional HWID.

**Request:**
{
  "key": "ABCD-1234-EFGH-5678-IJKL-9012",
  "hwid": "optional-hwid-string"
}**Response (Success):**
{
  "success": true,
  "message": "OK",
  "license": {
    "code": "ABCD-1234-EFGH-5678-IJKL-9012",
    "expiresAt": "2025-12-31T00:00:00.000Z",
    "hwids": ["hwid1", "hwid2"],
    "note": "Pro License",
    "allowHwidBinding": true,
    "maxHwids": 1
  },
  "hwid": "hwid-string",
  "timestamp": "2024-01-15T10:30:00.000Z"
}
**Response (Error):**
{
  "success": false,
  "message": "Invalid key" | "Revoked" | "Expired" | "HWID is banned" | "HWID limit reached" | "HWID mismatch",
  "reason": "Ban reason (if banned)"
}**cURL Example:**
curl -X POST https://yusufii.netlify.app/api/licenses/verify \
  -H "Content-Type: application/json" \
  -d '{"key":"YOUR-LICENSE-KEY","hwid":"YOUR-HWID"}'#### POST `/api/users/check-hwid`
Check if a HWID is banned.

**Request:**
{
  "hwid": "hwid-string"
}**Response:**
{
  "success": true,
  "banned": false
}or

{
  "success": false,
  "banned": true,
  "reason": "Ban reason"
}**cURL Example:**
curl -X POST https://yusufii.netlify.app/api/users/check-hwid \
  -H "Content-Type: application/json" \
  -d '{"hwid":"YOUR-HWID"}'### Admin Endpoints (Require admin token or API key):

#### POST `/api/licenses/create`
Create a new license.

**Headers:**