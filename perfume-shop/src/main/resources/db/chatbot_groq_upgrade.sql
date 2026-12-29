-- Chay trong database perfume_shop neu muon tao bang yeu cau mua hang bang tay.
-- Neu spring.jpa.hibernate.ddl-auto=update, Spring Boot se tu tao bang nay khi khoi dong.
CREATE TABLE IF NOT EXISTS chatbot_order_requests (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    user_id BIGINT UNSIGNED NULL,
    product_id BIGINT UNSIGNED NOT NULL,
    customer_name VARCHAR(120) NOT NULL,
    customer_phone VARCHAR(25) NOT NULL,
    customer_address VARCHAR(600) NOT NULL,
    quantity INT NOT NULL,
    unit_price DECIMAL(12,2) NOT NULL,
    customer_note VARCHAR(1000) NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    created_at DATETIME(6) NOT NULL,
    PRIMARY KEY (id),
    KEY idx_chatbot_request_status (status),
    KEY idx_chatbot_request_created (created_at),
    CONSTRAINT fk_chatbot_request_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
    CONSTRAINT fk_chatbot_request_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
