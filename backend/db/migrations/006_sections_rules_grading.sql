-- Section Assignments, Class Rules, Per-Team Size Overrides, and Milestone Marks/Grades

CREATE TABLE IF NOT EXISTS section_faculty_assignments (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    section VARCHAR(50) NOT NULL,
    faculty_id BIGINT NOT NULL,
    assigned_by BIGINT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_sfa_section_faculty (section, faculty_id),
    INDEX idx_sfa_faculty (faculty_id),
    CONSTRAINT fk_sfa_faculty FOREIGN KEY (faculty_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_sfa_assigned_by FOREIGN KEY (assigned_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS section_rules (
    section VARCHAR(50) PRIMARY KEY,
    allocation_mode ENUM('TEAM', 'INDIVIDUAL') NOT NULL DEFAULT 'TEAM',
    max_team_size TINYINT NOT NULL DEFAULT 4,
    evaluation_mode ENUM('MARKS', 'GRADES') NOT NULL DEFAULT 'MARKS',
    default_max_marks DECIMAL(6,2) NOT NULL DEFAULT 100.00,
    updated_by BIGINT NULL,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_sr_updated_by FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS allocation_milestone_scores (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    milestone_id BIGINT NOT NULL,
    allocation_id BIGINT NOT NULL,
    student_id BIGINT NOT NULL,
    marks_obtained DECIMAL(6,2) NULL,
    max_marks DECIMAL(6,2) NULL,
    grade VARCHAR(16) NULL,
    remarks VARCHAR(300) NULL,
    updated_by BIGINT NULL,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_ams_milestone_student (milestone_id, student_id),
    INDEX idx_ams_allocation (allocation_id),
    CONSTRAINT fk_ams_milestone FOREIGN KEY (milestone_id) REFERENCES allocation_milestones(id) ON DELETE CASCADE,
    CONSTRAINT fk_ams_allocation FOREIGN KEY (allocation_id) REFERENCES project_allocations(id) ON DELETE CASCADE,
    CONSTRAINT fk_ams_student FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_ams_updated_by FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
