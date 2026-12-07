-- Allow allocations and concerns to remain unmentored until a faculty mentor is assigned.
ALTER TABLE project_allocations
    MODIFY COLUMN faculty_id BIGINT NULL;

ALTER TABLE student_concerns
    MODIFY COLUMN faculty_id BIGINT NULL;
