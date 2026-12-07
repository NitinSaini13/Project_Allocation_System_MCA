-- Enforce the application rule that a student belongs to at most one team.
-- runMigrations.js checks for pre-existing duplicate memberships before applying.
ALTER TABLE team_members
    ADD UNIQUE KEY uq_team_members_student (student_id);
