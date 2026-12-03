# Project Ideas & Marketplace — API Documentation

Owner: Person 3 (Mayank) · Branch: `mayank/project-ideas-marketplace`
Updated: 2026-11-30 · Phase: 7 — live read-only API + frontend live serving VERIFIED; browser E2E & mutations pending

Base path: `/api/projects` · Auth: `authenticateUser` on every route; mutations also require `doubleCsrfProtection`.

## Status

Backend is **schema-compatible** and the Person 3 frontend is **contract-aligned**. Phase 5 read-only DB verification **PASSED** (`projectallocationDB`, canonical schema). Phase 6 **live read-only API testing PASSED**: real demo-seed logins (ADMIN/FACULTY/STUDENT) succeeded; auth-required returns 401; `GET /api/projects`, `/lookups`, `/:id`, search and filters all return 200 against live data (4 projects); STUDENT list/details are APPROVED-only; `POST /api/projects` without CSRF returns 403 with no write. One bug was fixed: `listProjects` `LIMIT ? OFFSET ?` via `db.execute` caused 500 (`Incorrect arguments to LIMIT`) — now inlined sanitized integers. **Mutations (create/edit/status/availability) and student-select are NOT TESTED** (would write to shared DB / create allocation — need approval). Frontend `VITE_USE_MOCK=false` build PASS; browser E2E not performed. Phase 7 additionally verified frontend live **serving** (dev server `VITE_USE_MOCK=false` on `:5173`, served module shows `VITE_USE_MOCK:"false"`) and frontend-origin (`localhost:5173`) login + `GET /api/projects` with correct CORS/credentials headers — all non-browser. Interactive browser E2E remains BLOCKED pending user testing (no automation tool).

Phase 4 notes (confirmed requirements only): faculty Edit is client-side restricted to own `FACULTY` projects via `faculty_id`/`contributor_id` (mirrors backend ownership); students cannot view non-`APPROVED` details; successful student select marks the project `SELECTED` locally. Business-rule items (faculty approval scope, edit rights for approved/allocated projects, manual availability, status transitions, required fields, student visibility) remain pending confirmation and were not changed.

Pending-confirmation decision list is maintained in `STATUS.md` and `PROJECT_IDEAS_PROGRESS.md`.

## Response convention

Every endpoint returns `{ success, message, ... }`. List endpoints add `data` (array) + `pagination`.

```json
{ "success": true, "message": "...", "data": [], "pagination": { "page": 1, "limit": 10, "total": 0, "totalPages": 1 } }
```

Errors: `{ "success": false, "message": "..." }` with status 400 / 401 / 403 / 404 / 409 / 500. Mutation controllers map service validation/client errors to 4xx and return generic messages for 500 to avoid leaking DB details.

## Project object — canonical source → API field

Backend reads canonical columns and returns canonical enum values plus compatibility aliases consumed by the frontend.

| API field | Canonical source | Status |
|-----------|------------------|----------------|
| `id` | `project_ideas.id` BIGINT | OK |
| `project_code` | `project_ideas.project_code` VARCHAR(32) | OK; prefix to confirm (`PRJ-` vs seed `PH-`) |
| `title` | `project_ideas.title` VARCHAR(200) | OK; backend enforces <= 200 |
| `description` | `project_ideas.description` | OK |
| `contributor_type` | `project_ideas.contributor_type` | OK values `ALUMNI/FACULTY/ADMIN` |
| `contributor_id` | derived: `faculty_id` (FACULTY) / `alumni_id` (ALUMNI) / `NULL` (ADMIN) | Alias added |
| `contributor_name` | derived: `users.name` / `alumni.name` / `'Department Admin'` (ADMIN) | Alias added |
| `faculty_id` | `project_ideas.faculty_id` | Returned |
| `alumni_id` | `project_ideas.alumni_id` | Returned |
| `category_id` / `sdg_id` / `domain_id` | `project_ideas.*_id` INT NULL | OK; backend requires values for create/update |
| `category_name` / `sdg_name` / `domain_name` | `lookup_tags.label` via `tag_type` | OK |
| `difficulty` | `project_ideas.difficulty` | Canonical `INTERMEDIATE/ADVANCED` |
| `approval_status` | `project_ideas.approval_status` | Canonical `PENDING_REVIEW/APPROVED/REJECTED` |
| `availability_status` | `project_ideas.availability_status` | Canonical `AVAILABLE/FACULTY_ASSIGNED/SELECTED` |
| `multi_team_eligible` | alias of `allow_multiple_teams` | Returned; `allow_multiple_teams` also returned |
| `allow_multiple_teams` | `project_ideas.allow_multiple_teams` | Returned |
| `tags` | `project_tech_tags.tech_name` | OK |
| `created_at` | `project_ideas.created_at` DATETIME | OK |

## Endpoints

| Method | Path | Roles | Purpose | Status |
|--------|------|-------|---------|----------------|
| GET | `/api/projects/lookups` | ALL | Category / SDG / Domain options → `{ categories, sdgs, domains }` using `lookup_tags.tag_type/label/is_active` | Live PASS (Phase 6) |
| GET | `/api/projects` | ALL | List + search + filters + pagination; STUDENT forced to `APPROVED` | Live PASS (Phase 6) |
| POST | `/api/projects` | ADMIN, FACULTY | Create project + `project_tech_tags.tech_name`; starts `PENDING_REVIEW`/`AVAILABLE` | Contract-aligned; not live-tested |
| GET | `/api/projects/:id` | ALL | Full details incl. tags; students get 404 for non-`APPROVED` | Live PASS (Phase 6) |
| PATCH | `/api/projects/:id` | ADMIN, FACULTY | Edit fields + replace `tech_name` tags; faculty own only (`faculty_id`) | Contract-aligned; edit rules pending |
| PATCH | `/api/projects/:id/availability` | ADMIN | Set canonical availability | Contract-aligned; manual availability semantics pending |
| PATCH | `/api/projects/:id/status` | ADMIN, FACULTY | Set canonical approval status | Contract-aligned; transition rules pending |

## List query params (`GET /api/projects`)

`search` (title + project_code LIKE), `category_id`, `sdg_id`, `domain_id`, `difficulty`, `approval_status`, `availability_status`, `page` (default 1), `limit` (default 10, max 100).

Canonical enum-valued params:

- `difficulty`: `INTERMEDIATE` | `ADVANCED`
- `approval_status`: `PENDING_REVIEW` | `APPROVED` | `REJECTED`
- `availability_status`: `AVAILABLE` | `FACULTY_ASSIGNED` | `SELECTED`

STUDENT requests are forced to `approval_status = 'APPROVED'` server-side regardless of query params.

## Cross-module service exports (`backend/services/projectService.js`)

For other modules — do not write `project_ideas` directly:

- `createProjectForAlumni(payload)` — for Mahi; requires canonical `alumni_id`, verifies the alumni row exists, and derives contributor name from `alumni.name`. Alumni invitation/existence rules pending.
- `validateSelectable(projectId)` — for Person 4 pre-allocation check; requires `approval_status='APPROVED'` and `availability_status='AVAILABLE'`; throws 404/409.
- `updateAvailability(projectId, status)` — accepts canonical `AVAILABLE/FACULTY_ASSIGNED/SELECTED`; ownership vs Person 4 direct writes pending.
- `updateProjectStatus(projectId, status, actor)` — accepts canonical `PENDING_REVIEW/APPROVED/REJECTED`; `actor` currently unused; transition/audit rules pending.
- `getLookupTags()` — reads `lookup_tags` where `is_active = TRUE`; returns `{ categories, sdgs, domains }` with `{ id, name: label, code }`.

## Frontend integration point (Phase 3 complete)

`frontend/src/services/projectService.js` switches mock/live via `VITE_USE_MOCK`. Live mode must use `VITE_USE_MOCK=false`; `frontend/.env` still has `VITE_USE_MOCK=true` and was not modified.

Phase 3 resolved the student-select contract:

- `selectProjectForStudent(projectId)` posts `{ projectId }` to `/api/allocations/student-select` (no `remarks` sent; field is optional in Person 4).
- Live response is returned as-is: `{ success, message, allocation }` (Person 4 does **not** wrap it in `data`).
- Mock mode returns the same top-level shape `{ success, message, allocation }` and marks the mock project `SELECTED`.
- UI callers currently consume only `message`; consuming `allocation.status`/`allocationCode` is a Phase 4 decision.

Person 4 contract observed:

- `POST /api/allocations/student-select` body: `{ projectId, remarks? }`
- Response: `{ success, message, allocation }` where `allocation` = `{ id, allocationCode, targetType, targetId, targetName, studentIds, status, progressPercent, batch, assignedDate, deadlineDate }`
- `GET /api/allocations/options` returns `{ success, projects, teams, students }` with camelCase project fields for faculty assignment.
