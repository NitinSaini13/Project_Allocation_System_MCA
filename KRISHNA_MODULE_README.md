# Krishna's Module — Directory and Profile Management

This module is integrated into the existing Project Allocation System. It extends the existing React/Vite, Express and MySQL architecture; it does not introduce a second application or duplicate authentication.

## Owned areas

- Administrator: Student Management (create, search, edit, Excel import/export)
- Administrator: Faculty Management (create, search, edit, Excel import/export)
- Student: Student Profile (personal, academic, team and project information)
- Team and team-member data services used by allocation workflows

## Database ownership

Uses the existing tables from `backend/db/migrations/001_init_schema.sql`:

- `student_profiles`
- `faculty_profiles`
- `teams`
- `team_members`

User identity remains owned by the authentication module (`users`). The directory controller provisions accounts through the existing `createUser` service and does not take ownership of authentication logic.

## API endpoints

All endpoints below require the existing authenticated HttpOnly JWT cookie. Mutating requests also use the existing CSRF protection.

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| GET | `/api/users/directory/STUDENT` | Admin | Search student directory |
| GET | `/api/users/directory/FACULTY` | Admin | Search faculty directory |
| POST | `/api/users` | Admin | Create student/faculty account |
| PATCH | `/api/users/directory/:role/:id` | Admin | Update directory/profile fields |
| POST | `/api/users/import/students` | Admin | Import student XLSX |
| POST | `/api/users/import/faculty` | Admin | Import faculty XLSX |
| GET | `/api/users/export/STUDENT` | Admin | Download student XLSX |
| GET | `/api/users/export/FACULTY` | Admin | Download faculty XLSX |
| GET | `/api/users/profile/me` | Student | Read own profile and composed team/project information |
| PUT | `/api/users/profile/me` | Student | Update permitted personal fields |
| GET | `/api/users/teams` | Admin/Faculty | Read team directory |
| POST | `/api/users/teams` | Admin | Create a team and its initial membership |
| POST | `/api/users/teams/:id/members` | Admin | Add team members |
| DELETE | `/api/users/teams/:id/members/:studentId` | Admin | Remove a team member |

Directory query parameters: `search`, `status`, `page`, `limit`, and (for students) `batch` or (for faculty) `department`.

## Frontend routes

- `/admin/students`
- `/admin/faculty`
- `/student/profile`

The Admin sidebar already contains the student/faculty navigation entries; the Student sidebar already contains Profile.

## XLSX import columns

Student import: `name`, `email`, `collegeId`, `section`. Supports `.csv` and `.xlsx`.

Faculty import: `name`, `email`, `collegeId`. Supports `.csv` and `.xlsx`.

The existing import controller validates duplicate email/College ID values and returns per-row success/failure details.

## Local setup

Use the repository's existing setup instructions and environment variables. Ensure MySQL is running and the initial schema migration has been applied. Then start the backend and frontend using their existing npm scripts.

No new environment variables or database tables were introduced by this contribution.
