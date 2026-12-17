-- 010_project_sdg_tags.sql
-- Support multiple SDGs per project idea.
-- project_ideas.sdg_id remains the PRIMARY SDG (first selected) for
-- backward compatibility; project_sdg_tags holds the full set.
-- Idempotent: CREATE TABLE IF NOT EXISTS + INSERT IGNORE backfill.

CREATE TABLE IF NOT EXISTS project_sdg_tags (
    project_id BIGINT NOT NULL,
    sdg_id INT NOT NULL,
    PRIMARY KEY (project_id, sdg_id),
    CONSTRAINT fk_pst_project FOREIGN KEY (project_id) REFERENCES project_ideas(id) ON DELETE CASCADE,
    CONSTRAINT fk_pst_sdg FOREIGN KEY (sdg_id) REFERENCES lookup_tags(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Backfill: every existing project's primary sdg_id becomes its first tag row.
INSERT IGNORE INTO project_sdg_tags (project_id, sdg_id)
SELECT id, sdg_id FROM project_ideas WHERE sdg_id IS NOT NULL;
