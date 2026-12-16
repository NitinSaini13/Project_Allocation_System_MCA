CREATE TABLE IF NOT EXISTS activity_logs (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    actor_user_id BIGINT NULL,
    actor_name VARCHAR(120) NOT NULL DEFAULT 'System',
    actor_email VARCHAR(160) NULL,
    actor_role VARCHAR(32) NOT NULL DEFAULT 'SYSTEM',
    action VARCHAR(64) NOT NULL,
    module VARCHAR(48) NOT NULL,
    entity_type VARCHAR(48) NULL,
    entity_id VARCHAR(64) NULL,
    entity_label VARCHAR(200) NULL,
    description TEXT NOT NULL,
    metadata JSON NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_logs_created_at (created_at DESC),
    INDEX idx_logs_module_action (module, action),
    INDEX idx_logs_actor_user (actor_user_id),
    CONSTRAINT fk_logs_actor FOREIGN KEY (actor_user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
