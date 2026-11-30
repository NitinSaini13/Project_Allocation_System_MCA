# STATUS — Project Ideas & Marketplace (Person 3 / Mayank)

Branch: `mayank/project-ideas-marketplace` · Updated: 2026-11-30
Detailed tracker: `PROJECT_IDEAS_PROGRESS.md` · API: `PROJECT_IDEAS_API.md` · DB: `PROJECT_IDEAS_DATABASE.md`

## Status: PHASE 7 — Frontend live serving VERIFIED (non-browser); browser E2E BLOCKED pending interactive testing

Frontend dev server was started with `VITE_USE_MOCK=false` against the live backend (`:5000`) and team TiDB `projectallocationDB`. Non-browser verification passed; **actual browser click-through/E2E could not be performed by the agent** (no browser-automation tool installed; `browser_preview` requires the user to interact and send captures).

### Phase 7 verified (non-browser)
- Backend start: **PASS** (TiDB `projectallocationDB`, port 5000).
- Frontend dev server `VITE_USE_MOCK=false npm run dev`: **PASS** — serving `http://localhost:5173` (index 200).
- Live mode active: served `projectService.js` shows `VITE_USE_MOCK: "false"` → `USE_MOCK=false` (real API path, no mock fallback).
- Frontend-origin API access: login `POST /api/auth/login` → **PASS** (200, cookie set); `GET /api/projects` with `Origin: http://localhost:5173` + cookie → **PASS** (200, real data) with `Access-Control-Allow-Origin: http://localhost:5173` and `Access-Control-Allow-Credentials: true`.
- `frontend/.env` reviewed: `VITE_USE_MOCK=true`, `VITE_ENABLE_DEMO_ACCESS=true` (unchanged; live mode was provided via process env override for this test only — `.env` not modified).

### Phase 7 BLOCKED (requires interactive browser)
- Admin/Faculty/Student **login via UI**, Project Management & Student Marketplace pages, in-browser search/filters/details, role-based visibility, browser console/network errors, responsive layout — **NOT TESTED in a real browser**. A preview is open at the frontend URL for manual testing; agent cannot click/type or read console without user-sent captures.

## Phase roadmap

| Phase | Status |
|-------|--------|
| 1 — Database & project compatibility audit | DONE |
| 2 — Backend & database compatibility | DONE |
| 3 — Frontend & API integration | DONE |
| 4 — Functional fixes & permissions | DONE |
| 5 — DB layer verification | DONE |
| 6 — Live API read-only testing | DONE (GET PASS; writes pending) |
| 7 — Frontend browser integration | IN PROGRESS — serving/live-flag/CORS PASS; browser E2E blocked |

## Verification status
- PASS: DB connect, canonical schema, backend syntax, targeted ESLint, `vite build` (mock + `VITE_USE_MOCK=false`), live read-only GET API, frontend live serving + live flag + CORS/cookie from `localhost:5173`.
- NOT TESTED: browser UI login/flows, in-browser search/filters/details, role-based UI visibility, console/network errors, responsive layout, all write endpoints, student-select, browser E2E.
- BLOCKED: interactive browser testing (no automation tool; needs user interaction via preview).

## Remaining issues / pending confirmations
- Browser E2E pending user interactive testing (preview open).
- Write/allocation flows untested (need approval; business rules unconfirmed).
- `alumni=0`, `project_allocations=0`.
- Person 4/7 dependencies unchanged (availability ownership, `allow_multiple_teams`, seed completeness).
- Minor: no `availability_status` filter UI; `project_code` no duplicate retry; search `LIKE` wildcards unescaped.

## Next
User performs browser testing in the open preview (login as ADMIN/FACULTY/STUDENT demo users, browse Project Management + Student Marketplace, check console/network), or approves write/allocation tests. Agent can re-verify once captures are shared.
