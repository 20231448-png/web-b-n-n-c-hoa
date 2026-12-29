-- Chay mot lan trong phpMyAdmin, chon database perfume_shop truoc khi import.
-- Mo rong bang user_behavior_events de luu hanh vi cua ca khach vang lai.
ALTER TABLE user_behavior_events
    MODIFY COLUMN user_id BIGINT NULL,
    ADD COLUMN session_key VARCHAR(128) NULL AFTER user_id,
    ADD COLUMN search_term VARCHAR(255) NULL AFTER product_id,
    ADD COLUMN event_weight DECIMAL(6,2) NOT NULL DEFAULT 1.00 AFTER metadata,
    ADD COLUMN occurred_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP AFTER event_weight;

CREATE INDEX idx_behavior_occurred_at ON user_behavior_events(occurred_at);
CREATE INDEX idx_behavior_type_time ON user_behavior_events(event_type, occurred_at);
CREATE INDEX idx_behavior_session ON user_behavior_events(session_key);
