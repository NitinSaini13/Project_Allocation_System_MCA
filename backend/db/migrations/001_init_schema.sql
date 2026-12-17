-- Project Allocation System | MCA Department, KIET University
-- Initial Relational Schema (MySQL 8.0+ / TiDB Cloud Compatible)
-- Reconciles existing Auth/User module code with the Project Allocation System IEEE 830 SRS.

-- 1. Core Users (Preserves existing Auth & User import columns)
CREATE TABLE IF NOT EXISTS users (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    college_id VARCHAR(50) NOT NULL UNIQUE,
    email VARCHAR(255) NOT NULL UNIQUE,
    name VARCHAR(150) NOT NULL,
    alternate_email VARCHAR(255) NULL,
    mobile VARCHAR(20) NULL,
    password_hash VARCHAR(255) NULL,
    temp_password_hash VARCHAR(255) NULL,
    temp_password_expires_at DATETIME NULL,
    must_change_password BOOLEAN NOT NULL DEFAULT FALSE,
    password_changed_at DATETIME NULL,
    role ENUM('ADMIN', 'FACULTY', 'STUDENT') NOT NULL,
    avatar_url VARCHAR(500) NULL,
    account_status ENUM('PENDING_ACTIVATION', 'ACTIVE', 'ON_LEAVE', 'INACTIVE') NOT NULL DEFAULT 'PENDING_ACTIVATION',
    section VARCHAR(50) NULL,
    created_by BIGINT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_users_created_by FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 2. Password Reset & Account Activation Tokens (Used by existing passwordService.js)
CREATE TABLE IF NOT EXISTS password_reset_tokens (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    token_hash CHAR(64) NOT NULL,
    expires_at DATETIME NOT NULL,
    used_at DATETIME NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_prt_token_hash (token_hash),
    INDEX idx_prt_user_unused (user_id, used_at),
    CONSTRAINT fk_prt_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 3. Student Profiles
CREATE TABLE IF NOT EXISTS student_profiles (
    user_id BIGINT PRIMARY KEY,
    batch VARCHAR(16) NULL,
    department VARCHAR(64) NOT NULL DEFAULT 'MCA Department',
    course VARCHAR(32) NOT NULL DEFAULT 'MCA',
    semester VARCHAR(24) NULL,
    assigned_faculty_id BIGINT NULL,
    excel_synced_at DATETIME NULL,
    CONSTRAINT fk_sp_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_sp_faculty FOREIGN KEY (assigned_faculty_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 4. Faculty Profiles
CREATE TABLE IF NOT EXISTS faculty_profiles (
    user_id BIGINT PRIMARY KEY,
    department VARCHAR(64) NOT NULL DEFAULT 'MCA Department',
    designation VARCHAR(64) NULL,
    room_no VARCHAR(32) NULL,
    extension_no VARCHAR(16) NULL,
    max_supervision_limit INT NOT NULL DEFAULT 10,
    evaluation_mode ENUM('MARKS', 'GRADES') NOT NULL DEFAULT 'MARKS',
    default_max_marks DECIMAL(6,2) NOT NULL DEFAULT 100.00,
    CONSTRAINT fk_fp_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 5. Teams
CREATE TABLE IF NOT EXISTS teams (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    team_code VARCHAR(32) NOT NULL UNIQUE,
    team_name VARCHAR(100) NOT NULL,
    batch VARCHAR(16) NOT NULL,
    course_id BIGINT NULL,
    leader_student_id BIGINT NOT NULL,
    assigned_faculty_id BIGINT NULL,
    max_members_override TINYINT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_teams_leader FOREIGN KEY (leader_student_id) REFERENCES users(id),
    CONSTRAINT fk_teams_faculty FOREIGN KEY (assigned_faculty_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 6. Team Members
CREATE TABLE IF NOT EXISTS team_members (
    team_id BIGINT NOT NULL,
    student_id BIGINT NOT NULL,
    course_scope_id BIGINT NOT NULL DEFAULT 0,
    joined_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (team_id, student_id),
    INDEX idx_tm_student (student_id),
    UNIQUE KEY uq_tm_student_course (student_id, course_scope_id),
    CONSTRAINT fk_tm_team FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE,
    CONSTRAINT fk_tm_student FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 7. Alumni Directory & Outreach Funnel
CREATE TABLE IF NOT EXISTS alumni (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    email VARCHAR(255) NOT NULL UNIQUE,
    invite_token VARCHAR(128) NULL UNIQUE,
    invite_expires_at DATETIME NULL,
    name VARCHAR(150) NOT NULL,
    graduation_year SMALLINT NULL,
    company VARCHAR(100) NULL,
    designation VARCHAR(100) NULL,
    invitation_status ENUM('NOT_INVITED', 'INVITATION_SENT', 'LINK_OPENED', 'IDEA_SUBMITTED') NOT NULL DEFAULT 'NOT_INVITED',
    last_contact_at DATETIME NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 8. Lookup Tags (Category, UN SDG, Domain)
CREATE TABLE IF NOT EXISTS lookup_tags (
    id INT AUTO_INCREMENT PRIMARY KEY,
    tag_type ENUM('CATEGORY', 'SDG', 'DOMAIN') NOT NULL,
    code VARCHAR(32) NOT NULL,
    label VARCHAR(100) NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    UNIQUE KEY uq_lookup_tag (tag_type, code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 9. Project Ideas Repository
CREATE TABLE IF NOT EXISTS project_ideas (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    project_code VARCHAR(32) NOT NULL UNIQUE,
    title VARCHAR(200) NOT NULL,
    description TEXT NOT NULL,
    contributor_type ENUM('ALUMNI', 'FACULTY', 'ADMIN') NOT NULL,
    alumni_id BIGINT NULL,
    faculty_id BIGINT NULL,
    category_id INT NULL,
    sdg_id INT NULL,
    domain_id INT NULL,
    difficulty ENUM('EASY', 'INTERMEDIATE', 'ADVANCED') NOT NULL DEFAULT 'INTERMEDIATE',
    approval_status ENUM('PENDING_REVIEW', 'APPROVED', 'REJECTED') NOT NULL DEFAULT 'APPROVED',
    availability_status ENUM('AVAILABLE', 'FACULTY_ASSIGNED', 'SELECTED') NOT NULL DEFAULT 'AVAILABLE',
    allow_multiple_teams BOOLEAN NOT NULL DEFAULT TRUE,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_pi_filter (approval_status, availability_status, domain_id, category_id, sdg_id, difficulty),
    CONSTRAINT fk_pi_alumni FOREIGN KEY (alumni_id) REFERENCES alumni(id) ON DELETE SET NULL,
    CONSTRAINT fk_pi_faculty FOREIGN KEY (faculty_id) REFERENCES users(id) ON DELETE SET NULL,
    CONSTRAINT fk_pi_category FOREIGN KEY (category_id) REFERENCES lookup_tags(id) ON DELETE SET NULL,
    CONSTRAINT fk_pi_sdg FOREIGN KEY (sdg_id) REFERENCES lookup_tags(id) ON DELETE SET NULL,
    CONSTRAINT fk_pi_domain FOREIGN KEY (domain_id) REFERENCES lookup_tags(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 10. Project Technology Stack Tags
CREATE TABLE IF NOT EXISTS project_tech_tags (
    project_id BIGINT NOT NULL,
    tech_name VARCHAR(50) NOT NULL,
    PRIMARY KEY (project_id, tech_name),
    CONSTRAINT fk_ptt_project FOREIGN KEY (project_id) REFERENCES project_ideas(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 11. Project Allocations Ledger (Person 4 / Module 5 Core)
CREATE TABLE IF NOT EXISTS project_allocations (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    allocation_code VARCHAR(32) NOT NULL UNIQUE,
    project_id BIGINT NOT NULL,
    course_id BIGINT NULL,
    target_type ENUM('TEAM', 'STUDENT') NOT NULL,
    team_id BIGINT NULL,
    student_id BIGINT NULL,
    faculty_id BIGINT NULL,
    allocation_type ENUM('STUDENT_SELECTED', 'FACULTY_ASSIGNED', 'FACULTY_REASSIGNED') NOT NULL,
    status ENUM('PENDING_APPROVAL', 'ASSIGNED', 'IN_PROGRESS', 'CHANGED', 'COMPLETED') NOT NULL DEFAULT 'ASSIGNED',
    progress_percent TINYINT UNSIGNED NOT NULL DEFAULT 0,
    batch VARCHAR(16) NOT NULL,
    assigned_date DATE NOT NULL,
    deadline_date DATE NULL,
    remarks TEXT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_pa_filters (batch, allocation_type, status),
    INDEX idx_pa_team (team_id, status),
    INDEX idx_pa_student (student_id, status),
    INDEX idx_pa_faculty (faculty_id, status),
    CONSTRAINT fk_pa_project FOREIGN KEY (project_id) REFERENCES project_ideas(id),
    CONSTRAINT fk_pa_team FOREIGN KEY (team_id) REFERENCES teams(id),
    CONSTRAINT fk_pa_student FOREIGN KEY (student_id) REFERENCES users(id),
    CONSTRAINT fk_pa_faculty FOREIGN KEY (faculty_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 12. 7-Stage Allocation Milestones (Person 4 / Module 5 Core)
CREATE TABLE IF NOT EXISTS allocation_milestones (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    allocation_id BIGINT NOT NULL,
    stage_order TINYINT NOT NULL,
    title VARCHAR(100) NOT NULL,
    due_date DATE NULL,
    completed_at DATE NULL,
    status ENUM('COMPLETED', 'CURRENT', 'UPCOMING') NOT NULL DEFAULT 'UPCOMING',
    marks_obtained DECIMAL(6,2) NULL,
    max_marks DECIMAL(6,2) NULL,
    grade VARCHAR(16) NULL,
    evaluation_remarks VARCHAR(500) NULL,
    evaluated_by BIGINT NULL,
    evaluated_at DATETIME NULL,
    UNIQUE KEY uq_am_stage (allocation_id, stage_order),
    CONSTRAINT fk_am_allocation FOREIGN KEY (allocation_id) REFERENCES project_allocations(id) ON DELETE CASCADE,
    CONSTRAINT fk_am_evaluated_by FOREIGN KEY (evaluated_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 13. Student Concerns & Project Change Requests
CREATE TABLE IF NOT EXISTS student_concerns (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    allocation_id BIGINT NOT NULL,
    student_id BIGINT NOT NULL,
    faculty_id BIGINT NULL,
    category ENUM('INTEREST_MISMATCH', 'TECHNOLOGY_ISSUE', 'TEAM_ISSUE', 'PROJECT_DIFFICULTY') NOT NULL,
    reason_summary VARCHAR(255) NOT NULL,
    detailed_explanation TEXT NOT NULL,
    attachment_url VARCHAR(255) NULL,
    status ENUM('PENDING_REVIEW', 'UNDER_DISCUSSION', 'APPROVED', 'REJECTED') NOT NULL DEFAULT 'PENDING_REVIEW',
    submitted_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    resolved_at DATETIME NULL,
    INDEX idx_sc_faculty_status (faculty_id, status),
    CONSTRAINT fk_sc_allocation FOREIGN KEY (allocation_id) REFERENCES project_allocations(id),
    CONSTRAINT fk_sc_student FOREIGN KEY (student_id) REFERENCES users(id),
    CONSTRAINT fk_sc_faculty FOREIGN KEY (faculty_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 14. In-Portal Notifications
CREATE TABLE IF NOT EXISTS notifications (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    recipient_user_id BIGINT NOT NULL,
    title VARCHAR(160) NOT NULL,
    message VARCHAR(500) NOT NULL,
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_notif_recipient (recipient_user_id, is_read, created_at),
    CONSTRAINT fk_notif_user FOREIGN KEY (recipient_user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 15. System Settings (Singleton Row)
CREATE TABLE IF NOT EXISTS system_settings (
    id TINYINT PRIMARY KEY DEFAULT 1,
    department_name VARCHAR(100) NOT NULL DEFAULT 'MCA Department',
    academic_year VARCHAR(16) NOT NULL DEFAULT '2025-26',
    project_coordinator VARCHAR(150) NOT NULL DEFAULT 'Dr. Rajeev Saxena',
    selection_deadline DATE NULL,
    max_team_size TINYINT NOT NULL DEFAULT 4,
    allocation_mode ENUM('TEAM', 'INDIVIDUAL') NOT NULL DEFAULT 'TEAM',
    allow_student_self_selection BOOLEAN NOT NULL DEFAULT TRUE,
    require_faculty_approval BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Seed default singleton settings row (idempotent)
INSERT IGNORE INTO system_settings (
    id, department_name, academic_year, project_coordinator,
    selection_deadline, max_team_size, allow_student_self_selection, require_faculty_approval
) VALUES (
    1, 'MCA Department', '2025-26', 'Dr. Rajeev Saxena',
    '2026-12-31', 4, TRUE, FALSE
);
