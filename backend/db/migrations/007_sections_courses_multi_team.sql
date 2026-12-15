-- Sections master, multi-course definitions, section-to-course mappings, and course-scoped allocations/teams

CREATE TABLE IF NOT EXISTS sections (
    name VARCHAR(50) PRIMARY KEY,
    created_by BIGINT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_sections_created_by FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS courses (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    course_code VARCHAR(32) NOT NULL UNIQUE,
    title VARCHAR(150) NOT NULL,
    description TEXT NULL,
    academic_year VARCHAR(16) NULL,
    semester VARCHAR(24) NULL,
    applies_to_all_sections BOOLEAN NOT NULL DEFAULT TRUE,
    allow_cross_course_repick BOOLEAN NOT NULL DEFAULT TRUE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_by BIGINT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_courses_active (is_active, applies_to_all_sections),
    CONSTRAINT fk_courses_created_by FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS course_sections (
    course_id BIGINT NOT NULL,
    section VARCHAR(50) NOT NULL,
    PRIMARY KEY (course_id, section),
    INDEX idx_cs_section (section),
    CONSTRAINT fk_cs_course FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Seed existing discovered sections into sections master table idempotently
INSERT IGNORE INTO sections (name)
SELECT DISTINCT TRIM(section)
FROM users
WHERE role = 'STUDENT' AND section IS NOT NULL AND TRIM(section) <> '';

INSERT IGNORE INTO sections (name)
SELECT DISTINCT TRIM(section)
FROM section_faculty_assignments
WHERE section IS NOT NULL AND TRIM(section) <> '';

INSERT IGNORE INTO sections (name)
SELECT DISTINCT TRIM(section)
FROM section_rules
WHERE section IS NOT NULL AND TRIM(section) <> '';
