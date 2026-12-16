# Project Allocation System — KIET MCA Department Portal

A full-stack, role-based academic project lifecycle platform built for the **Department of Master of Computer Applications (MCA)**. It replaces fragmented forms and spreadsheets with a unified workflow covering idea curation, course/section rules, student team formation, concurrency-safe project allocation, 7-stage milestone evaluation, concern resolution, analytics export, and administrative audit logging.

> **Official SRS Document:** [SRS - Project Allocation System.pdf](./SRS%20-%20Project%20Allocation%20System.pdf) *(IEEE Std 830-1998, Version 1.0)*

---

## Table of Contents

- [Key Features by Role](#key-features-by-role)
- [Tech Stack](#tech-stack)
- [Architecture & Security](#architecture--security)
- [Repository Structure](#repository-structure)
- [Prerequisites & Local Setup](#prerequisites--local-setup)
- [Environment Configuration](#environment-configuration)
- [API Endpoints Overview](#api-endpoints-overview)
- [Database & Migrations](#database--migrations)
- [Verification & Scripts](#verification--scripts)

---

## Key Features by Role

### Administrator
- **User & Directory Management**: Create, update, filter, bulk-import (`.xlsx` / `.csv`), and export Student and Faculty records with automated email activation links and password setup/reset workflows.
- **Courses & Sections Engine**: Create and delete academic sections, configure multi-section or targeted courses (e.g., `WD`), assign faculty coordinators to sections, define per-section allocation formats (`TEAM` vs. `INDIVIDUAL`), team size limits, evaluation modes (`MARKS` vs. `GRADES`), and cross-course project re-pick rules.
- **Team Management**: Create and oversee teams across courses, manage membership, and assign faculty mentors.
- **Alumni Outreach & Idea Collection**: Maintain the alumni directory, bulk-import alumni from Excel/CSV, configure and send batch email invitations, and monitor funnel status (`NOT_INVITED`, `INVITATION_SENT`, `LINK_OPENED`, `IDEA_SUBMITTED`).
- **Unified Project Ideas & Taxonomy**: Manage curated `PRJ-*` and student-submitted `SPI-*` ideas in a single unified directory with Category, UN SDG, Domain, Difficulty, Tech Stack tags, and `2+ Teams Allowed` eligibility controls.
- **Allocations, Analytics & Audit Trail**: Inspect the full allocation ledger with Excel (`XLSX`) export, configure global system rules/deadlines, send broadcast notifications, review student concerns, and audit every mutation via the Admin-only **Activity Logs**.

### Faculty Coordinator & Mentor
- **Class & Team Control Workspace**: View assigned section rosters and all selected project ideas displaying **Team Name**, **Team Leader**, **Project Idea**, and **Tech Stack**.
- **Row Inspection & Team Capacity Controls**: Click any selection row to inspect full team and project specifications in a modal, adjust allowed members per team (`max_members_override`) dynamically, and approve or delete selections individually or in bulk (`Select All`).
- **7-Stage Milestone Evaluation**: Claim unassigned selections as mentor, update stage progress across all 7 milestones (**Proposal approved**, **Presentation 1**, **MSE1 Evaluation**, **Presentation 2**, **MSE2 Evaluation**, **Presentation 3**, **ESE Evaluation**), and record marks or grades team-wide or per individual member.
- **Permission-Scoped Project Ideas**: Section-assigned faculty can curate, edit, toggle multi-team sharing, and remove directory ideas; faculty without an assigned section are restricted to editing and deleting their own submitted ideas.
- **Concerns & Reassignment**: Review student concerns with attachments and optionally approve, reject, or reassign projects while retaining historical allocations (`CHANGED`).

### Student
- **Course-Aware Dashboard**: Switch between enrolled courses to view active allocation status, faculty mentor details, team members, 7-stage visual milestone progress, scores/grades, and notifications.
- **Self-Service Team Formation**: Create a team (`TEAM` mode), search eligible batchmates/section peers, send invitations, and accept, decline, or cancel pending invites.
- **Browse Projects & Submit Ideas**: Filter the unified Project Ideas repository by category, SDG, domain, difficulty, and keywords, or submit an independent idea (`SPI-YYYY-XXXX`) synchronized straight into the directory. Once a student/team holds an active allocation in a course, duplicate selection in that course is prevented.
- **Concerns & Profile**: Raise categorized concerns (`INTEREST_MISMATCH`, `TECHNOLOGY_ISSUE`, `TEAM_ISSUE`, `PROJECT_DIFFICULTY`) with optional file attachments (`PNG`, `JPG`, `PDF`) and update profile details / avatar photo.

### External Alumni Contributors
- **Token-Secured Submission Form**: Access `/alumni/invitation?token=...` via emailed invitation links, verify token validity/expiry, and submit industry project proposals without creating an internal portal account.

---

## Tech Stack

| Layer | Technology / Library | Purpose |
| :--- | :--- | :--- |
| **Frontend** | React `19.3`, Vite `8.3`, React Router DOM `7.18` | Lazy-loaded SPA with role-protected routes |
| **Styling & UI** | Tailwind CSS `4.3` (`@tailwindcss/vite`), `lucide-react` `1.73` | Responsive dashboard layout, tables, badges & modals |
| **HTTP Client** | Axios `1.21` | Credentialed requests (`withCredentials: true`) + automatic `X-CSRF-Token` injection |
| **Backend** | Node.js (ESM), Express `5.3` | Modular route → controller → service REST API |
| **Database** | MySQL 8 / TiDB Cloud Serverless (`mysql2` `3.24`) | Pooled TLS connections across 24 normalized InnoDB tables |
| **Auth & Security** | `jsonwebtoken` `9.0`, `bcryptjs` `3.0`, `csrf-csrf` `4.1`, `helmet` `8.3`, `cors` `2.8`, `express-rate-limit` `8.7`, `cookie-parser` `1.4` | `HttpOnly` JWT sessions, salted password hashing, double-submit CSRF, HTTP hardening & rate limiting |
| **Files & Mail** | `multer` `2.5`, `cloudinary` `2.11`, `exceljs` `4.4`, `nodemailer` `10.6` | Avatar & attachment uploads, Excel import/export, SMTP mail delivery |
| **Tooling** | ESLint `10.14`, `eslint-plugin-react-hooks`, `nodemon` | Code quality checks and local hot-reload development |

---

## Architecture & Security

- **Three-Tier Architecture**:
  - **Presentation Tier**: React SPA (`frontend/`) consuming JSON APIs over cookies and `X-CSRF-Token` headers.
  - **Application Tier**: Express REST API (`backend/`) structured into routes (`backend/routes/`), controllers (`backend/controllers/`), transactional services (`backend/services/`), and middleware (`authMiddleware.js`, `csrfMiddleware.js`, `uploadMiddleware.js`).
  - **Data & External Tier**: Relational database (`24` normalized tables with foreign keys, unique constraints, and soft deletes on ideas), Cloudinary for profile avatars, and Nodemailer SMTP for activation/reset/alumni emails.
- **Concurrency Safety**: Project self-selection, faculty assignment, concern reassignment, and team member updates execute inside database transactions using row-level `SELECT ... FOR UPDATE` locks to prevent double-booking or size-limit races.
- **Role & Scope Enforcement**: Every protected route validates server-side JWT + active `account_status`, role authorization (`authorizeRoles`), CSRF tokens on state mutations, and service-level section/ownership boundaries (e.g., cross-section faculty access and unassigned-faculty edit restrictions return HTTP `403`).

---

## Repository Structure

```text
Project_Allocation_System_MCA/
├── SRS - Project Allocation System.pdf   # IEEE Std 830-1998 SRS (v1.0)
├── README.md                             # Project documentation
├── backend/
│   ├── server.js                         # Express entry point & middleware setup
│   ├── test-db.js                        # Database connectivity smoke check
│   ├── .env.example                      # Environment variable template
│   ├── config/
│   │   ├── env.js                        # dotenv loader
│   │   └── db.js                         # mysql2/promise connection pool + TLS
│   ├── controllers/                      # HTTP handlers (12 modules)
│   ├── routes/                           # Express routers mounted at /api/*
│   ├── middleware/                       # JWT auth, double-submit CSRF, Multer uploads
│   ├── services/                         # Transactional business logic & audit logging
│   ├── utils/                            # Allocation/milestone helpers & token signing
│   ├── db/migrations/                    # Ordered SQL migrations (001 .. 008)
│   └── scripts/
│       ├── runMigrations.js              # Idempotent schema migration runner
│       ├── createAdmin.js                # CLI bootstrap for initial Admin user
│       └── seedAllocationDemo.js         # Demo allocation seed utility
└── frontend/
    ├── package.json
    ├── vite.config.js
    └── src/
        ├── App.jsx                       # Route tree & role-protected SPA views
        ├── context/AuthContext.jsx       # Session & section/portal rules context
        ├── components/                   # Layout, modals, badges, alumni & student widgets
        ├── pages/                        # Role portals (admin, faculty, student, alumni, directory)
        ├── services/                     # Axios API service wrappers
        └── utils/                        # Avatar & status label formatters
```

---

## Prerequisites & Local Setup

### Prerequisites
- **Node.js**: `v20.19+` or `v22.12+` (required by Vite 8) and `npm`
- **Database**: MySQL 8+ or TiDB Cloud Serverless

### 1. Install Dependencies
```bash
# Backend
cd backend
npm install

# Frontend
cd ../frontend
npm install
```

### 2. Configure Environment & Run Migrations
Create `backend/.env` using [backend/.env.example](./backend/.env.example) as reference, then initialize the database schema and initial Admin account:

```bash
cd backend

# Verify database connectivity
npm run test:db

# Apply all schema migrations (001 through 008)
node scripts/runMigrations.js

# Optional: Create the initial Administrator (reads ADMIN_* env vars)
npm run create:admin
```

### 3. Start Development Servers
Run the backend and frontend in separate terminals:

```bash
# Terminal 1 — Backend API (http://localhost:5000)
cd backend
npm run dev

# Terminal 2 — Frontend Vite SPA (http://localhost:5173)
cd frontend
npm run dev
```

Open **http://localhost:5173/** in your browser.

---

## Environment Configuration

Configure the following variables inside `backend/.env` (never commit `.env` to version control):

| Variable | Description | Example / Notes |
| :--- | :--- | :--- |
| `PORT` | Express API port | `5000` |
| `NODE_ENV` | Runtime mode (`development` / `production`) | `development` |
| `CLIENT_URL` | Allowed CORS frontend origin(s), comma-separated | `http://localhost:5173` |
| `DB_HOST` | MySQL / TiDB hostname | `<your-db-host>` |
| `DB_PORT` | Database port (`3306` local MySQL, `4000` TiDB Cloud) | `4000` |
| `DB_USER` | Database username | `<your-db-user>` |
| `DB_PASSWORD` | Database password | `<your-db-password>` |
| `DB_NAME` | Target database name | `projectallocationDB` |
| `DB_SSL` | Force TLS (`true` / `false`; auto-enabled for remote hosts) | `true` |
| `JWT_SECRET` | Secret key for signing `token` cookies | `<random-secret>` |
| `JWT_EXPIRES_IN` | JWT expiration window | `1d` |
| `CSRF_SECRET` | Secret key for `csrf-csrf` double-submit tokens | `<random-secret>` |
| `EMAIL_HOST` | SMTP host for account activation, reset & alumni emails | `<smtp-host>` |
| `EMAIL_PORT` | SMTP port | `587` |
| `EMAIL_USER` | SMTP account email | `<smtp-user>` |
| `EMAIL_PASSWORD` | SMTP password / app password | `<smtp-password>` |
| `CLOUDINARY_CLOUD_NAME` | Cloudinary cloud name for profile avatar uploads | `<cloud-name>` |
| `CLOUDINARY_API_KEY` | Cloudinary API key | `<api-key>` |
| `CLOUDINARY_API_SECRET` | Cloudinary API secret | `<api-secret>` |
| `CLOUDINARY_AVATAR_FOLDER` | Destination Cloudinary folder | `projecthub/avatars` |
| `ADMIN_NAME` / `ADMIN_EMAIL` / `ADMIN_COLLEGE_ID` / `ADMIN_INITIAL_PASSWORD` | Used once by `npm run create:admin` (min 12-char password) | Optional bootstrap vars |

> Note: The frontend Axios client targets `http://localhost:5000/api` by default in `frontend/src/services/authService.js`.

---

## API Endpoints Overview

All routes below are mounted under `/api` in [backend/server.js](./backend/server.js):

| Mount Path | Router Module | Core Capabilities |
| :--- | :--- | :--- |
| `/api/auth` | `authRoutes.js` | Login, logout, password reset/activation emails (`rate-limit` protected) |
| `/api/protected` | `protectedRoutes.js` | Session check (`/me`), CSRF token generation (`/csrf-token`) |
| `/api/users` | `userRoutes.js` | Student/Faculty directories, Excel import/export, profiles, avatars, Admin teams |
| `/api/sections` | `sectionRoutes.js` | Section & course management, section rules, faculty class workspace, team member capacity |
| `/api/projects` | `projectRoutes.js` | Unified Project Ideas CRUD, lookup tags, availability & multi-team toggles |
| `/api/student-ideas` | `studentIdeaRoutes.js` | Student project idea submissions synchronized to `project_ideas` |
| `/api/student-teams` | `studentTeamRoutes.js` | Team creation, batchmate candidate search, invitations & responses |
| `/api/allocations` | `allocationRoutes.js` | Allocation wizard, self-selection, single/bulk approve & delete, 7 milestones, ledger & XLSX export |
| `/api/concerns` | `concernRoutes.js` | Concern filing with attachments, faculty/admin review, reassignment workflow |
| `/api/alumni` | `alumniRoutes.js` | Alumni directory, Excel import, batch outreach emails, public token idea form |
| `/api/notifications` | `notificationRoutes.js` | In-portal notifications, mark read/unread, Admin broadcasts |
| `/api/analytics` | `analyticsRoutes.js` | Admin & Faculty analytics KPIs and multi-sheet Excel export |
| `/api/admin` | `adminRoutes.js` | Global system settings, Category/SDG/Domain tag manager, Admin **Activity Logs** (`/logs`) |

---

## Database & Migrations

The relational schema in `backend/db/migrations/` spans **8 incremental migrations** (`001_init_schema.sql` through `008_activity_logs.sql`) creating **24 tables**:

- **Users & Access**: `users`, `student_profiles`, `faculty_profiles`, `password_reset_tokens`
- **Academic Structure**: `sections`, `section_rules`, `section_faculty_assignments`, `courses`, `course_sections`
- **Teams**: `teams`, `team_members`, `team_invitations`
- **Project Bank & Alumni**: `alumni`, `lookup_tags`, `project_ideas`, `project_tech_tags`, `student_project_ideas`
- **Allocations & Evaluation**: `project_allocations`, `allocation_milestones` (7 stages), `allocation_milestone_scores`
- **Support, Config & Audit**: `student_concerns`, `notifications`, `system_settings`, `activity_logs`

---

## Verification & Scripts

Run linting, production builds, and database verification commands from the respective package folders:

```bash
# Frontend static analysis & production build
npm --prefix frontend run lint
npm --prefix frontend run build

# Backend database check & server run
npm --prefix backend run test:db
npm --prefix backend start
```
