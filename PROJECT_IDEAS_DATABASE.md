# Project Ideas & Marketplace — Database Documentation

Owner: Person 3 (Mayank) · Branch: `mayank/project-ideas-marketplace`
Updated: 2026-11-30 · Phase: 7 — DB layer VERIFIED (`projectallocationDB`); frontend live serving VERIFIED; browser E2E/mutations pending

## Source of truth

The canonical shared schema is `backend/db/migrations/001_init_schema.sql`. It is executed by `backend/scripts/runMigrations.js`. Person 3 must use these tables/columns; it must not introduce a conflicting `project_ideas` schema.

`backend/migrations/03_project_ideas.sql` is **incompatible** with the canonical schema and must **not** be run against the shared database.

Pending-confirmation decision list is maintained in `STATUS.md` and `PROJECT_IDEAS_PROGRESS.md`. DB/schema-affecting pending items: live schema state, seed/enum values, `project_code` prefix, `lookup_tags` contents, alumni `alumni_id` timing, and whether any schema change is allowed.

## Phase 5 live database verification (read-only)

Performed with a temporary read-only script using the existing `backend/config/db.js` pool (deleted after use); no writes, migrations, or seeds. `backend/.env` was updated privately by the user to the team TiDB config; no secret values were printed.

- `DB_HOST=gateway01.ap-northeast-1.prod.aws.tidbcloud.com`, `DB_PORT=4000`, `DB_NAME=projectallocationDB`; `DB_USER`/`DB_PASSWORD` set privately; `DB_SSL_CA` empty.
- Connection **PASS** via `backend/config/db.js` with `rejectUnauthorized:true` (SSL verification enabled; no `rejectUnauthorized:false`, no CA file needed for TiDB Serverless public endpoint): MySQL `8.0.11-TiDB-v8.5.3-serverless`; `DATABASE()=projectallocationDB`; 15 tables.
- Canonical tables **present**: `users`, `alumni`, `lookup_tags`, `project_ideas`, `project_tech_tags`, `project_allocations`, `allocation_milestones`, `system_settings`.
- Person 3 columns verified: `project_ideas(id,project_code,title,description,contributor_type,alumni_id,faculty_id,category_id,sdg_id,domain_id,difficulty,approval_status,availability_status,allow_multiple_teams,created_at)`; `lookup_tags(id,tag_type,code,label,is_active)`; `project_tech_tags(project_id,tech_name)`.
- Enum types verified canonical: `approval_status enum('PENDING_REVIEW','APPROVED','REJECTED')`, `availability_status enum('AVAILABLE','FACULTY_ASSIGNED','SELECTED')`, `contributor_type enum('ALUMNI','FACULTY','ADMIN')`, `difficulty enum('INTERMEDIATE','ADVANCED')`, `lookup_tags.tag_type enum('CATEGORY','SDG','DOMAIN')`.
- Row counts (read-only): `project_ideas=4`, `project_tech_tags=15`, `lookup_tags=8`, `users=9`, `alumni=0`, `project_allocations=0`.
- Conclusion: canonical schema **is applied** to `projectallocationDB` and matches `001_init_schema.sql`.
- Phase 6 live API (read-only, no writes): backend served `GET /api/projects`, `/lookups`, `/:id`, search and filters successfully against this DB; live `project_code` prefix confirmed as `PH-` (e.g., `PH-2025-049`). `alumni` and `project_allocations` remain empty (0 rows). Mutations/student-select not tested.
- Phase 7: DB unchanged; frontend live serving verified (`VITE_USE_MOCK=false` dev server + CORS/cookie from `localhost:5173`). Browser E2E still pending user interaction.

## Connection

Backend uses `mysql2/promise` pool in `backend/config/db.js` with `DB_HOST`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `DB_PORT` from ignored `backend/.env` (loaded by `backend/config/env.js`). No credentials are stored in this document.

## Canonical tables used by Person 3

### `project_ideas`

| Column | Type | Constraints / notes |
|--------|------|---------------------|
| id | BIGINT | AI PK |
| project_code | VARCHAR(32) | UNIQUE; seed uses `PH-YYYY-NNN`, Person 3 backend generates `PRJ-YYYY-NNNN` — prefix to confirm |
| title | VARCHAR(200) | NOT NULL; backend enforces <= 200 |
| description | TEXT | NOT NULL |
| contributor_type | ENUM('ALUMNI','FACULTY','ADMIN') | NOT NULL |
| alumni_id | BIGINT NULL | FK → `alumni.id` ON DELETE SET NULL |
| faculty_id | BIGINT NULL | FK → `users.id` ON DELETE SET NULL |
| category_id | INT NULL | FK → `lookup_tags.id` ON DELETE SET NULL |
| sdg_id | INT NULL | FK → `lookup_tags.id` ON DELETE SET NULL |
| domain_id | INT NULL | FK → `lookup_tags.id` ON DELETE SET NULL |
| difficulty | ENUM('INTERMEDIATE','ADVANCED') | NOT NULL DEFAULT 'INTERMEDIATE' |
| approval_status | ENUM('PENDING_REVIEW','APPROVED','REJECTED') | NOT NULL DEFAULT 'PENDING_REVIEW' |
| availability_status | ENUM('AVAILABLE','FACULTY_ASSIGNED','SELECTED') | NOT NULL DEFAULT 'AVAILABLE' |
| allow_multiple_teams | BOOLEAN | NOT NULL DEFAULT TRUE |
| created_at | DATETIME | NOT NULL DEFAULT CURRENT_TIMESTAMP |

Index: `idx_pi_filter (approval_status, availability_status, domain_id, category_id, sdg_id, difficulty)`.

There is **no** `contributor_id`, `contributor_name`, `multi_team_eligible`, or `updated_at` column in the canonical table.

### `lookup_tags`

| Column | Type | Constraints / notes |
|--------|------|---------------------|
| id | INT | AI PK |
| tag_type | ENUM('CATEGORY','SDG','DOMAIN') | NOT NULL |
| code | VARCHAR(32) | NOT NULL |
| label | VARCHAR(100) | NOT NULL |
| is_active | BOOLEAN | NOT NULL DEFAULT TRUE |

Unique key: `(tag_type, code)`. Backend reads `tag_type`/`label`/`is_active`; options are filtered by `is_active = TRUE`.

### `project_tech_tags`

| Column | Type | Constraints / notes |
|--------|------|---------------------|
| project_id | BIGINT | NOT NULL; PK with `tech_name`; FK → `project_ideas.id` ON DELETE CASCADE |
| tech_name | VARCHAR(50) | NOT NULL |

Primary key: `(project_id, tech_name)`. There is no surrogate `id` and no `tag` column. Backend selects `tech_name AS tag` for API compatibility.

### Related canonical tables

| Table | Person 3 relevance |
|-------|--------------------|
| `users` | `id BIGINT` PK; `name`, `email`, `role ENUM('ADMIN','FACULTY','STUDENT')`, `account_status`. Used for faculty contributor name (`faculty_id` → `users.name`) and auth. |
| `alumni` | `id BIGINT` PK; `name`, `email`, `invitation_status`, etc. Used for `ALUMNI` contributor attribution via `project_ideas.alumni_id` → `alumni.name`. |
| `project_allocations` | Person 4 allocation ledger; `project_id BIGINT` FK → `project_ideas.id`. Person 3 must not write this table. |
| `allocation_milestones` | Person 4 only. |
| `system_settings` | Person 4 reads `selection_deadline`, `allow_student_self_selection`, `require_faculty_approval`. |

## Phase 2 backend implementation mapping

Backend now uses canonical columns and returns API-facing aliases:

| API alias | Canonical source |
|-----------|------------------|
| `contributor_id` | `faculty_id` when `contributor_type='FACULTY'`; `alumni_id` when `'ALUMNI'`; `NULL` when `'ADMIN'` |
| `contributor_name` | `users.name` / `alumni.name` / `'Department Admin'` (ADMIN) |
| `multi_team_eligible` | alias of `allow_multiple_teams` (both returned) |
| `tags` | `project_tech_tags.tech_name` |
| `category_name` / `sdg_name` / `domain_name` | `lookup_tags.label` joined by `id` + `tag_type` |

Canonical enum values used by backend: `approval_status` = `PENDING_REVIEW/APPROVED/REJECTED`; `difficulty` = `INTERMEDIATE/ADVANCED`; `availability_status` = `AVAILABLE/FACULTY_ASSIGNED/SELECTED`.

## Person 3's incompatible migration

`backend/migrations/03_project_ideas.sql` assumes:

- `project_ideas.id INT UNSIGNED`, `contributor_id`, `contributor_name`, `multi_team_eligible`
- `difficulty ENUM('EASY','MEDIUM','HARD')`
- `approval_status ENUM('PENDING','APPROVED','REJECTED')`
- `availability_status ENUM('AVAILABLE','UNAVAILABLE','FULL')`
- `title VARCHAR(255)`
- `project_tech_tags.tag`
- `lookup_tags(id,name,type)`

None of these match the canonical schema. Do not execute `03_project_ideas.sql` on the shared DB. It remains in the repo only as historical context; Phase 2 adapted backend code instead of changing schema.

## Enum/status values

| Field | Canonical value | Backend Phase 2 | Frontend Phase 3 |
|-------|-----------------|-----------------|------------------|
| `approval_status` | `PENDING_REVIEW`, `APPROVED`, `REJECTED` | Uses canonical | Uses canonical |
| `availability_status` | `AVAILABLE`, `FACULTY_ASSIGNED`, `SELECTED` | Uses canonical | Uses canonical |
| `difficulty` | `INTERMEDIATE`, `ADVANCED` | Uses canonical | Uses canonical |
| `contributor_type` | `ALUMNI`, `FACULTY`, `ADMIN` | Uses canonical | Uses canonical |
| `allow_multiple_teams` | BOOLEAN default TRUE | Uses canonical; `multi_team_eligible` alias returned | Uses canonical; `multi_team_eligible` alias fallback |

## Write-path rules (current repo reality)

- `project_ideas.approval_status` is changed through Person 3's `PATCH /:id/status` endpoint / `updateProjectStatus()`.
- `project_ideas.availability_status` is currently written directly by Person 4's `allocationService.js` (`SELECTED` / `FACULTY_ASSIGNED` / back to `AVAILABLE` on rejected selection with no remaining active allocations). Person 3's `updateAvailability()` export exists and accepts canonical values, but ownership is pending confirmation.
- Person 3 must not implement allocation logic or write `project_allocations` / `allocation_milestones`.
- `project_tech_tags` writes are transactional with `project_ideas` create/update inside Person 3 service only.

Phase 4 made **no database or schema changes**; it only adjusted Person 3 frontend permission/visibility guards. Business-rule items that would affect writes (faculty approval scope, edit rights for approved/allocated projects, manual availability management, status transitions, required fields, student visibility) remain pending confirmation and were not implemented.

## Migrations

- Canonical migration: `backend/db/migrations/001_init_schema.sql` via `node backend/scripts/runMigrations.js` — run only with explicit approval; it creates the DB if needed and applies the shared schema.
- Person 3 migration `backend/migrations/03_project_ideas.sql`: **do not run**; incompatible and superseded by canonical schema.
- `backend/test-db.js` can list databases/tables but also creates the target DB if missing; do not run without approval.

## Confirmations needed from Person 7 / DB owner

1. Confirm the shared DB pointed to by `backend/.env` already has `001_init_schema.sql` applied.
2. Confirm no one will run `backend/migrations/03_project_ideas.sql`.
3. Confirm seed/demo data ownership (`seedAllocationDemo.js` uses canonical `PH-` project codes and `INTERMEDIATE/ADVANCED`).
4. Confirm whether schema changes are allowed at all; Phase 2 assumed **no schema changes**.
