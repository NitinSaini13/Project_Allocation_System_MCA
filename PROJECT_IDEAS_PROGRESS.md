# Project Ideas & Marketplace — Work Tracker (Person 3 / Mayank)

Branch: `mayank/project-ideas-marketplace`
Repo: `Project_Allocation_System_MCA`
Updated: 2026-11-30

> Progress tracker for the module. Update after each verified phase. Frontend work lives in `frontend/`, backend in `backend/` — this file tracks status, decisions, contracts, and evidence only.

---

## CURRENT WORK SUMMARY — Phase 7 (frontend live serving VERIFIED; browser E2E BLOCKED)

**Phase 7 non-browser verification is DONE.** Frontend dev server started with `VITE_USE_MOCK=false` against live backend (`:5000`) + `projectallocationDB`. Verified: frontend serves (index 200), served `projectService.js` has `VITE_USE_MOCK:"false"` (live API path), and frontend-origin (`localhost:5173`) login + `GET /api/projects` succeed with correct CORS/credentials headers. **Actual browser click-through/E2E could not be performed** — no Playwright/Puppeteer installed and `browser_preview` requires user interaction/captures. `frontend/.env` was NOT modified (live mode via process-env override only).

### Phase status

| # | Phase | Status | Evidence / notes |
|---|-------|--------|------------------|
| 1 | Database & project compatibility audit | DONE | Read-only audit; canonical schema identified |
| 2 | Backend & database compatibility | DONE | `projectService.js`/`projectController.js` updated; `node --check` + import PASS; no live DB test |
| 3 | Frontend & API integration | DONE | Targeted ESLint PASS; `vite build` PASS; old enums removed; select payload fixed |
| 4 | Functional fixes & permissions | DONE | Safe fixes applied; mock data validated; business rules documented pending |
| 5 | Final integration & testing (DB layer) | DONE | Read-only DB connect + schema PASS |
| 6 | Live API integration testing | DONE — read-only | Login/lookups/list/search/filters/details PASS live; LIMIT bug fixed; mutations pending |
| 7 | Frontend browser integration | IN PROGRESS — serving PASS; E2E BLOCKED | `VITE_USE_MOCK=false` dev server + live flag + CORS/cookie PASS; browser E2E needs user interaction |

### Verification status (Phase 5, 6 & 7)

- `backend/.env` updated privately by user to team TiDB: `DB_HOST=gateway01.ap-northeast-1.prod.aws.tidbcloud.com`, `DB_PORT=4000`, `DB_NAME=projectallocationDB`; `DB_USER`/`DB_PASSWORD` set (not printed); `DB_SSL_CA` empty.
- DB connect via existing `backend/config/db.js` pool (`rejectUnauthorized:true`, no CA): **PASS** — MySQL `8.0.11-TiDB-v8.5.3-serverless`; `DATABASE()=projectallocationDB`; 15 tables.
- Canonical table presence (read-only `INFORMATION_SCHEMA`): **PASS** — `users`, `alumni`, `lookup_tags`, `project_ideas`, `project_tech_tags`, `project_allocations`, `allocation_milestones`, `system_settings` all present.
- Person 3 column/enum verification (read-only): **PASS** — `project_ideas` columns match `001_init_schema.sql`; `lookup_tags(id,tag_type,code,label,is_active)`; `project_tech_tags(project_id,tech_name)`; enum types canonical (`PENDING_REVIEW/APPROVED/REJECTED`, `AVAILABLE/FACULTY_ASSIGNED/SELECTED`, `ALUMNI/FACULTY/ADMIN`, `INTERMEDIATE/ADVANCED`, `CATEGORY/SDG/DOMAIN`).
- Row counts (read-only): `project_ideas=4`, `project_tech_tags=15`, `lookup_tags=8`, `users=9`, `alumni=0`, `project_allocations=0`.
- `node --check` on Person 3 backend files: **PASS**; targeted ESLint + `vite build`: **PASS**.
- Person 4 student-select static contract: **PASS** (`{ projectId, remarks? }` → `{ success, message, allocation }`).
- NOT performed: live API calls, migrations, seeds, DB writes, browser E2E, live allocation test, frontend `VITE_USE_MOCK=false` runtime.
- Repo-wide eslint still has 6 PRE-EXISTING errors in `AuthContext.jsx` / `Login.jsx` (untouched, outside Person 3 scope).

**Phase 6 live API (read-only, no DB writes):**
- Backend start against `projectallocationDB`: **PASS** (port 5000, TiDB connected). Note: an initial stale server process caused login 500s; after restart login succeeded (not a code defect).
- `POST /api/auth/login` valid demo creds (ADMIN/FACULTY/STUDENT): **PASS** (200, cookie set); invalid creds: **PASS** (401).
- Auth required (no cookie): `GET /api/projects`, `GET /api/projects/lookups` → **PASS** (401).
- `GET /api/projects/lookups` (STUDENT): **PASS** (categories=2, sdgs=3, domains=3).
- `GET /api/projects` (ADMIN total=4; STUDENT total=4, `nonApproved=0`): **PASS**.
- `GET /api/projects?search=PH-2025-049`: **PASS** (total=1; confirms `project_code` prefix `PH-`).
- `GET /api/projects` filters (category/sdg/domain/difficulty/approval/availability): **PASS** (200; 0 matches for that combo).
- `GET /api/projects/:id` APPROVED as STUDENT and ADMIN: **PASS** (200). Non-APPROVED as STUDENT: SKIP (no non-APPROVED project exists).
- `POST /api/projects` no CSRF (ADMIN): **PASS** (403 `EBADCSRFTOKEN`); total unchanged 4→4 (no write).
- Bug fixed: `listProjects` used `db.execute` with `LIMIT ? OFFSET ?` → `Incorrect arguments to LIMIT` (500); fixed by inlining sanitized integers. Re-test PASS.
- Frontend `VITE_USE_MOCK=false` build: **PASS**; live service path verified; browser E2E NOT performed.
- NOT TESTED: POST create (valid), PATCH edit/status/availability, student-select (creates allocation), faculty submit, admin approve/reject.

**Phase 7 frontend live (non-browser):**
- Backend start: **PASS** (TiDB `projectallocationDB`, port 5000).
- Frontend dev `VITE_USE_MOCK=false npm run dev`: **PASS** — serving `http://localhost:5173` (index 200).
- Live mode active: served `projectService.js` shows `VITE_USE_MOCK:"false"` → `USE_MOCK=false` (real API path; no mock fallback).
- Frontend-origin API: `POST /api/auth/login` → **PASS** (200, cookie); `GET /api/projects` with `Origin: http://localhost:5173` + cookie → **PASS** (200, real data); CORS `Access-Control-Allow-Origin: http://localhost:5173`, `Access-Control-Allow-Credentials: true`.
- `frontend/.env` reviewed (unchanged): `VITE_USE_MOCK=true`, `VITE_ENABLE_DEMO_ACCESS=true`; live mode supplied via process-env override only.
- Browser automation availability: **NONE** (no Playwright/Puppeteer); `browser_preview` opened for user but agent cannot click/type/read console without user-sent captures.
- BLOCKED: UI login flows, Project Management/Marketplace pages, in-browser search/filters/details, role-based UI visibility, console/network errors, responsive layout, browser E2E.

### Phase 5 feature classification

| Feature | Result |
|---------|--------|
| DB connectivity via app config | PASS (`projectallocationDB`, `rejectUnauthorized:true`) |
| Read-only schema/data inspection | PASS (canonical tables/columns/enums verified) |
| Schema compatibility (live) | PASS (matches `001_init_schema.sql`) |
| Backend syntax/import | PASS |
| Backend API runtime (read-only GET) | PASS (live) |
| Auth/login (valid+invalid) | PASS (live) |
| Admin list/search/filter/details | PASS (live, read-only) |
| Admin create/edit/approve/reject/availability | NOT TESTED (+ write approval + business rules) |
| Faculty submit/track/edit | NOT TESTED (+ write approval + business rules) |
| Student browse/search/filter/details | PASS (live, read-only; APPROVED-only enforced) |
| Student select → Person 4 | Contract PASS / live NOT TESTED (needs approval; creates allocation) |
| Frontend live mode config | PARTIAL — `VITE_USE_MOCK=false` dev serving + live flag + CORS/cookie PASS; browser E2E BLOCKED (no automation; needs user) |
| Frontend lint/build | PASS |
| Mock-mode workflows | PASS (static/data; not browser E2E) |
| Person 4 integration | Static PASS / live NOT TESTED |
| Person 7 / DB owner dependency | PARTIAL (schema present; `alumni=0`, `project_allocations=0`, seed completeness to confirm) |

### Files modified in Phase 5, 6 & 7

- Phase 7: documentation only (`STATUS.md`, `PROJECT_IDEAS_PROGRESS.md`, `PROJECT_IDEAS_API.md`, `PROJECT_IDEAS_DATABASE.md`); no source/frontend/backend changes; `frontend/.env` NOT modified (live mode via process-env override).

- `backend/.env` — updated **privately by the user** to team TiDB (`projectallocationDB`); ignored by git, not printed/committed.
- `backend/services/projectService.js` — Phase 6 fix: `listProjects` `LIMIT ? OFFSET ?` (rejected by `db.execute` prepared statements) changed to inlined sanitized integers.
- Documentation: `STATUS.md`, `PROJECT_IDEAS_PROGRESS.md`, `PROJECT_IDEAS_API.md`, `PROJECT_IDEAS_DATABASE.md`.
- Temporary read-only verification/test scripts were created under `backend/` and **deleted** after use; no application/test files remain.
- No `db.js`/shared-code change was needed (TiDB Serverless uses public CA). No Person 4/Person 7 files changed.

### Remaining blockers / pending items

1. **Browser E2E blocked** — frontend live serving/flag/CORS verified, but interactive browser testing needs user action via the open preview (no Playwright/Puppeteer). Write/allocation flows still need approval + business rules.
2. **Seed completeness** — `alumni=0`, `project_allocations=0`; `project_ideas=4`, `lookup_tags=8`, `users=9`, `project_code` prefix `PH-` confirmed; confirm intended (Person 7 / DB owner).
3. **Business rules:** still unconfirmed (faculty approval scope, edit rights, manual availability, defaults, required fields, transitions, student visibility).
4. **Person 4:** availability write ownership, `allow_multiple_teams` effect, whether UI should consume more than `allocation.message`.
5. **Minor:** no `availability_status` filter UI; `project_code` generation has no duplicate retry; search `LIKE` wildcards are not escaped.

---

## Canonical schema decision (Phase 1, implemented in Phase 2)

**Decision:** Treat `backend/db/migrations/001_init_schema.sql` as the source of truth. Do **not** run `backend/migrations/03_project_ideas.sql` against the shared DB. Person 3 backend/frontend were adapted to the canonical schema without schema changes.

### Canonical project fields used by backend + frontend

- `project_ideas`: `id`, `project_code`, `title`, `description`, `contributor_type`, `alumni_id`, `faculty_id`, `category_id`, `sdg_id`, `domain_id`, `difficulty`, `approval_status`, `availability_status`, `allow_multiple_teams`, `created_at`
- `lookup_tags`: `id`, `tag_type`, `code`, `label`, `is_active`
- `project_tech_tags`: `project_id`, `tech_name`
- Related: `users.id/name/role`, `alumni.id/name`

### API-facing aliases (backend returns; frontend consumes)

- `contributor_id` → `faculty_id` (FACULTY) / `alumni_id` (ALUMNI) / `NULL` (ADMIN)
- `contributor_name` → `users.name` / `alumni.name` / `'Department Admin'` (ADMIN)
- `multi_team_eligible` → alias of `allow_multiple_teams` (both returned; frontend uses `allow_multiple_teams` with alias fallback)
- `tags` → `project_tech_tags.tech_name`
- `category_name` / `sdg_name` / `domain_name` → `lookup_tags.label`
- Also returns canonical `faculty_id`, `alumni_id`, `allow_multiple_teams`.

Canonical enum values: `approval_status` = `PENDING_REVIEW/APPROVED/REJECTED`; `difficulty` = `INTERMEDIATE/ADVANCED`; `availability_status` = `AVAILABLE/FACULTY_ASSIGNED/SELECTED`.

---

## Phase 1 mismatches — resolution status

| Area | Phase 1 mismatch | Status |
|------|------------------|--------|
| `project_ideas.id` | INT UNSIGNED vs BIGINT | RESOLVED in code (BIGINT params/joins) |
| contributor | `contributor_id`/`contributor_name` vs `faculty_id`/`alumni_id` | RESOLVED via joins + API aliases |
| multi-team | `multi_team_eligible` vs `allow_multiple_teams` | RESOLVED (`allow_multiple_teams` canonical; `multi_team_eligible` alias) |
| title | VARCHAR(255) vs VARCHAR(200) | RESOLVED (backend 200; form `maxLength=200`) |
| difficulty | EASY/MEDIUM/HARD vs INTERMEDIATE/ADVANCED | RESOLVED backend + frontend |
| approval | PENDING vs PENDING_REVIEW | RESOLVED backend + frontend |
| availability | AVAILABLE/UNAVAILABLE/FULL vs AVAILABLE/FACULTY_ASSIGNED/SELECTED | RESOLVED backend + frontend; live semantics pending |
| lookup_tags | id/name/type vs id/tag_type/code/label/is_active | RESOLVED backend + frontend; live seed pending |
| tech tags | `tag` vs `tech_name` | RESOLVED backend (`tech_name AS tag`) |
| student select | `{ project_id }` vs `{ projectId }` | RESOLVED frontend (sends `{ projectId }`; expects `{ success, message, allocation }`) |
| availability writer | `updateAvailability()` sole writer vs Person 4 direct writes | STILL OPEN — pending Person 4 confirmation |
| faculty edit ownership UI | could show Edit on non-owned/non-faculty projects | RESOLVED Phase 4 (client mirrors backend ownership) |
| student detail visibility | mock could show non-approved details | RESOLVED Phase 4 (student guard mirrors backend 404) |
| post-select availability | UI did not reflect SELECTED | RESOLVED Phase 4 (local `SELECTED` after success) |
| live DB schema | canonical schema not present in configured DB | RESOLVED Phase 5 — `projectallocationDB` has canonical tables/columns/enums |
| live DB SSL | `db.js` rejectUnauthorized fails vs TiDB | RESOLVED Phase 5 — TiDB Serverless public CA; `rejectUnauthorized:true` connects (no CA file needed) |
| live API list | `listProjects` `LIMIT ? OFFSET ?` via `db.execute` → 500 | RESOLVED Phase 6 — inlined sanitized integers; list/search/filters/details PASS live |
| live project_code prefix | `PH-` vs `PRJ-` unknown | RESOLVED Phase 6 — live rows use `PH-` (search `PH-2025-049`) |

---

## Files inspected / modified

### Person 3 backend (Phase 2)
- Modified: `backend/services/projectService.js`, `backend/controllers/projectController.js`
- Unchanged: `backend/routes/projectRoutes.js`, `backend/migrations/03_project_ideas.sql` (do not run), `backend/server.js` (mount only)

### Person 3 frontend (Phase 3 + Phase 4)
- Modified: `frontend/src/services/projectService.js`, `frontend/src/services/mockProjects.js`
- Modified: `frontend/src/components/project-ideas/{Badges,ProjectFilters,ProjectFormModal,ProjectManagementTable,ProjectCard}.jsx`
- Modified: `frontend/src/pages/project-ideas/{ProjectManagement,ProjectDetails,StudentMarketplace}.jsx`
- Unchanged: `ConfirmModal.jsx`, `Pagination.jsx`, `TagInput.jsx`, `Toast.jsx`, `frontend/src/App.jsx`

### Shared / teammate contracts (read-only)
- `backend/db/migrations/001_init_schema.sql`
- `backend/config/db.js`, `backend/config/env.js`
- `backend/middleware/authMiddleware.js`, `backend/middleware/csrfMiddleware.js`
- `backend/routes/protectedRoutes.js`, `authRoutes.js`, `userRoutes.js`
- `backend/routes/allocationRoutes.js`, `backend/controllers/allocationController.js`, `backend/services/allocationService.js`, `backend/utils/allocationHelper.js`
- `backend/scripts/runMigrations.js`, `backend/scripts/seedAllocationDemo.js`
- `frontend/src/App.jsx`, `frontend/src/services/authService.js`, `frontend/src/services/allocationService.js`, `frontend/src/pages/allocations/*`, `frontend/src/components/allocations/*`, dashboard layout/sidebar/topbar

---

## Pending confirmations before live use

### 1. Safe decisions from canonical schema — implemented (Phase 2 + 3)
- Canonical schema is source of truth; `03_project_ideas.sql` not run; no schema changes.
- Canonical columns, BIGINT ids, `title <= 200`, canonical enum literals, parameterized SQL, transactions, auth/CSRF/roles, response convention preserved.
- Contributor names derived from `users.name` / `alumni.name`; ADMIN shows `'Department Admin'`.
- Frontend uses canonical enums/fields; `multi_team_eligible` kept only as API alias fallback.

### 2. Requires confirmation from Person 4
- Availability semantics/write ownership: allowed values, who may set them, whether admin availability endpoint remains/restricts/removes, and how Person 3 `updateAvailability`/`validateSelectable` relate to Person 4 direct writes.
- Whether `allow_multiple_teams` should affect student self-selection and how Person 3 exposes it (Person 4 already checks it in `studentSelectProject`).
- Whether faculty approval/rejection of project ideas is Person 3 scope or only consumed by allocation.
- Whether UI should consume more than `allocation.message` from student-select (e.g., `allocation.status`, `allocationCode`).

### 3. Requires confirmation from Person 7 / DB owner
- ~~Confirm live DB has `001_init_schema.sql` applied~~ — **VERIFIED Phase 5**: `projectallocationDB` has canonical tables/columns/enums. Still confirm `03_project_ideas.sql` will not run.
- Confirm seed/demo data ownership and `project_code` prefix — **VERIFIED Phase 6**: live rows use `PH-` (e.g., `PH-2025-049`). Current counts: `project_ideas=4`, `lookup_tags=8`, `users=9`, `alumni=0`, `project_allocations=0`.
- Confirm whether any schema change is allowed; if business needs `UNAVAILABLE/FULL`, `contributor_name` snapshot, admin attribution, or `updated_at`, schema change needs explicit approval.
- Confirm `lookup_tags` seed contents (8 rows) and whether `is_active` must filter options.
- Confirm alumni table usage/invitation flow and when `alumni_id` can be set (`alumni=0` currently).
- Confirm `DB_NAME`/user point to the intended shared schema DB — **VERIFIED**: `projectallocationDB`.

### 4. Requires confirmation about admin/faculty business rules
- Faculty approval/rejection scope: all projects vs own only vs pending only; whether faculty may approve at all.
- Faculty/admin edit rights for `APPROVED`/`REJECTED`/allocated projects; whether edits reset `approval_status`.
- Whether admin manual availability management is still required given canonical allocation-driven statuses; whether admin may set `SELECTED`/`FACULTY_ASSIGNED` manually.
- New-project defaults: `approval_status` (`PENDING_REVIEW`), `availability_status` (`AVAILABLE` canonical vs unavailable-until-enabled), `allow_multiple_teams` default TRUE vs false.
- Required fields: category/sdg/domain/difficulty/tags required or optional (schema allows NULL lookups and difficulty default; backend currently requires category/sdg/domain/difficulty).
- Allowed status transitions and whether rejection requires remarks/reason; whether revert to `PENDING_REVIEW` is allowed.
- Student visibility of approved-but-allocated projects and which availability states are selectable/filterable.

---

## Commands

- Backend run: `cd backend && npm run dev` (requires `backend/.env`; DB connect verified to `projectallocationDB`)
- Frontend run: `cd frontend && npm run dev`
- Frontend lint: `cd frontend && npm run lint`
- Targeted Person 3 lint: `cd frontend && npx eslint src/services/projectService.js src/services/mockProjects.js src/components/project-ideas src/pages/project-ideas`
- Frontend build: `cd frontend && npm run build`
- Backend syntax check example: `node --check backend/services/projectService.js`
- Canonical migration (approval required; NOT run): `node backend/scripts/runMigrations.js`
- DB inspection (approval required; creates DB if missing; NOT run): `cd backend && npm run test:db`

---

## Final status

All phases through 7 are code-complete; the shared DB layer, **read-only live GET API**, and **frontend live serving** (`VITE_USE_MOCK=false`, live flag, CORS/cookie from `localhost:5173`) are verified against `projectallocationDB`. One Person 3 pagination bug was found and fixed. **Interactive browser E2E is BLOCKED** (no automation tool; needs user interaction via the open preview) and **write/allocation flows are NOT performed** (need explicit approval + confirmed business rules). Do not claim live write/E2E success until those are tested.
