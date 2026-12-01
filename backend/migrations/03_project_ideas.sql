-- ============================================================================
-- Module 3: Project Ideas & Marketplace
-- Migration: 03_project_ideas.sql
--
-- Idempotent: safe to run multiple times (CREATE TABLE IF NOT EXISTS).
--
-- NOTE ON FOREIGN KEYS:
--   This script intentionally does NOT create FK constraints to `users` or
--   `lookup_tags` inside CREATE TABLE. Teammate tables may not exist yet, and
--   their PK types (INT vs BIGINT) are unconfirmed. Uncomment and run the
--   ALTER TABLE statements at the bottom once those tables are confirmed.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- project_ideas: one row per proposed project idea
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS project_ideas (
    id                  INT UNSIGNED     NOT NULL AUTO_INCREMENT,
    project_code        VARCHAR(20)      NOT NULL,
    title               VARCHAR(255)     NOT NULL,
    description         TEXT             NOT NULL,
    contributor_type    ENUM('ADMIN','FACULTY','ALUMNI') NOT NULL,
    contributor_id      INT UNSIGNED     NULL,
    contributor_name    VARCHAR(150)     NULL,
    category_id         INT UNSIGNED     NOT NULL,
    sdg_id              INT UNSIGNED     NOT NULL,
    domain_id           INT UNSIGNED     NOT NULL,
    difficulty          ENUM('EASY','MEDIUM','HARD') NOT NULL,
    approval_status     ENUM('PENDING','APPROVED','REJECTED') NOT NULL DEFAULT 'PENDING',
    availability_status ENUM('AVAILABLE','UNAVAILABLE','FULL') NOT NULL DEFAULT 'UNAVAILABLE',
    multi_team_eligible TINYINT(1)       NOT NULL DEFAULT 0,
    created_at          TIMESTAMP        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at          TIMESTAMP        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    PRIMARY KEY (id),
    UNIQUE KEY uq_project_code (project_code),
    KEY idx_approval_status (approval_status),
    KEY idx_availability_status (availability_status),
    KEY idx_category_id (category_id),
    KEY idx_sdg_id (sdg_id),
    KEY idx_domain_id (domain_id),
    KEY idx_contributor (contributor_type, contributor_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
-- project_tech_tags: tech-stack tags per project (cascade delete with project)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS project_tech_tags (
    id         INT UNSIGNED NOT NULL AUTO_INCREMENT,
    project_id INT UNSIGNED NOT NULL,
    tag        VARCHAR(50)  NOT NULL,

    PRIMARY KEY (id),
    UNIQUE KEY uq_project_tag (project_id, tag),
    KEY idx_project_id (project_id),
    CONSTRAINT fk_tech_tags_project
        FOREIGN KEY (project_id)
        REFERENCES project_ideas (id)
        ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- FOREIGN KEYS — UNCOMMENT AFTER TEAMMATE TABLES ARE CONFIRMED
-- ============================================================================
--
-- 1) contributor_id -> users.id  (only for ADMIN/FACULTY contributors;
--    ALUMNI rows keep contributor_id NULL until alumni reference is agreed)
--
-- ALTER TABLE project_ideas
--     ADD CONSTRAINT fk_project_contributor
--     FOREIGN KEY (contributor_id)
--     REFERENCES users (id)
--     ON DELETE SET NULL;
--
-- 2) category_id / sdg_id / domain_id -> lookup_tags.id
--    (adjust table/column names to match Rijul's final lookup schema;
--     assumes a single lookup_tags table with a `type` discriminator such as
--     'CATEGORY' | 'SDG' | 'DOMAIN' — if separate tables are used instead,
--     write three separate FKs)
--
-- ALTER TABLE project_ideas
--     ADD CONSTRAINT fk_project_category
--     FOREIGN KEY (category_id) REFERENCES lookup_tags (id),
--     ADD CONSTRAINT fk_project_sdg
--     FOREIGN KEY (sdg_id)      REFERENCES lookup_tags (id),
--     ADD CONSTRAINT fk_project_domain
--     FOREIGN KEY (domain_id)   REFERENCES lookup_tags (id);
--
-- ============================================================================
