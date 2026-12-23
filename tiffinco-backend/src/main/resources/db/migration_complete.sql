-- Safe, idempotent schema migration for Tiffin & Co. (tiffin_co_db)
-- Preserves all existing tables and real records.

USE tiffin_co_db;

DELIMITER //
DROP PROCEDURE IF EXISTS tiffinco_add_col //
CREATE PROCEDURE tiffinco_add_col(
    IN tbl VARCHAR(64),
    IN col VARCHAR(64),
    IN col_def TEXT
)
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE()
          AND TABLE_NAME = tbl
          AND COLUMN_NAME = col
    ) THEN
        SET @sql_stmt = CONCAT('ALTER TABLE `', tbl, '` ADD COLUMN `', col, '` ', col_def);
        PREPARE stmt FROM @sql_stmt;
        EXECUTE stmt;
        DEALLOCATE PREPARE stmt;
    END IF;
END //

DROP PROCEDURE IF EXISTS tiffinco_add_idx //
CREATE PROCEDURE tiffinco_add_idx(
    IN tbl VARCHAR(64),
    IN idx VARCHAR(64),
    IN idx_def TEXT
)
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM INFORMATION_SCHEMA.STATISTICS
        WHERE TABLE_SCHEMA = DATABASE()
          AND TABLE_NAME = tbl
          AND INDEX_NAME = idx
    ) THEN
        SET @sql_stmt = CONCAT('CREATE INDEX `', idx, '` ON `', tbl, '` ', idx_def);
        PREPARE stmt FROM @sql_stmt;
        EXECUTE stmt;
        DEALLOCATE PREPARE stmt;
    END IF;
END //
DELIMITER ;

-- 1. Fix empty category ID if present
UPDATE categories SET id = UUID() WHERE id = '';

-- 2. Enhance profiles
ALTER TABLE profiles MODIFY COLUMN coin_balance INT NOT NULL DEFAULT 0;
UPDATE profiles p
JOIN user_roles ur ON ur.user_id = p.id
SET p.approved = 1
WHERE ur.role = 'ADMIN';

-- 3. Enhance vendor_applications
CALL tiffinco_add_col('vendor_applications', 'image_url', 'TEXT NULL');
CALL tiffinco_add_col('vendor_applications', 'service_area', 'VARCHAR(255) NULL');
CALL tiffinco_add_col('vendor_applications', 'cuisine', 'VARCHAR(100) NULL');
CALL tiffinco_add_col('vendor_applications', 'specialties', 'VARCHAR(255) NULL');
CALL tiffinco_add_col('vendor_applications', 'operating_hours', 'VARCHAR(100) NULL');
CALL tiffinco_add_col('vendor_applications', 'delivery_options', 'VARCHAR(100) NULL');
CALL tiffinco_add_col('vendor_applications', 'restaurant_id', 'CHAR(36) NULL');

-- 4. Enhance restaurants
CALL tiffinco_add_col('restaurants', 'vendor_type', "ENUM('HOME_CHEF','RESTAURANT','TIFFIN_CENTRE') NOT NULL DEFAULT 'RESTAURANT'");
CALL tiffinco_add_col('restaurants', 'contact_number', 'VARCHAR(20) NULL');
CALL tiffinco_add_col('restaurants', 'service_area', 'VARCHAR(255) NULL');
CALL tiffinco_add_col('restaurants', 'operating_hours', 'VARCHAR(100) NULL');
CALL tiffinco_add_col('restaurants', 'delivery_options', 'VARCHAR(100) NULL');
CALL tiffinco_add_col('restaurants', 'rating_avg', 'DECIMAL(3,2) NOT NULL DEFAULT 0.00');
CALL tiffinco_add_col('restaurants', 'rating_count', 'INT NOT NULL DEFAULT 0');

-- Sync existing approved vendor_applications into restaurants preserving their UUIDs
INSERT IGNORE INTO restaurants (id, owner_user_id, name, description, cuisine, image_url, address, active, approved, vendor_type, contact_number)
SELECT
    va.id,
    va.user_id,
    va.business_name,
    va.description,
    CASE va.business_type
        WHEN 'HOME_CHEF' THEN 'Home Chef Kitchen'
        WHEN 'TIFFIN_CENTRE' THEN 'Tiffin Centre'
        ELSE 'South Indian & Tiffins'
    END,
    va.image_url,
    va.business_address,
    1,
    1,
    va.business_type,
    va.contact_number
FROM vendor_applications va
WHERE va.application_status = 'APPROVED';

UPDATE vendor_applications
SET restaurant_id = id
WHERE application_status = 'APPROVED' AND restaurant_id IS NULL;

-- 5. Enhance food_items
CALL tiffinco_add_col('food_items', 'dietary_tags', 'VARCHAR(255) NULL');
CALL tiffinco_add_col('food_items', 'allergens', 'VARCHAR(255) NULL');
CALL tiffinco_add_col('food_items', 'prep_time_mins', 'INT NOT NULL DEFAULT 20');
UPDATE food_items SET is_veg = vegetarian WHERE is_veg IS NULL;
CALL tiffinco_add_idx('food_items', 'idx_food_restaurant', '(restaurant_id)');
CALL tiffinco_add_idx('food_items', 'idx_food_category', '(category_id)');

-- 6. Enhance daily_specials
CALL tiffinco_add_col('daily_specials', 'restaurant_id', 'CHAR(36) NULL');
CALL tiffinco_add_col('daily_specials', 'dish_name', 'VARCHAR(255) NULL');
CALL tiffinco_add_col('daily_specials', 'description', 'TEXT NULL');
CALL tiffinco_add_col('daily_specials', 'image_url', 'TEXT NULL');
CALL tiffinco_add_col('daily_specials', 'total_portions', 'INT NOT NULL DEFAULT 20');
CALL tiffinco_add_col('daily_specials', 'start_time', 'VARCHAR(20) NULL');
CALL tiffinco_add_col('daily_specials', 'end_time', 'VARCHAR(20) NULL');
ALTER TABLE daily_specials MODIFY COLUMN food_item_id CHAR(36) NULL;

UPDATE daily_specials ds
JOIN food_items f ON f.id = ds.food_item_id
SET
    ds.restaurant_id = COALESCE(ds.restaurant_id, f.restaurant_id),
    ds.dish_name = COALESCE(ds.dish_name, f.name),
    ds.description = COALESCE(ds.description, f.description),
    ds.image_url = COALESCE(ds.image_url, f.image_url),
    ds.total_portions = GREATEST(ds.total_portions, ds.available_portions);

-- 7. Last-minute deals table
CREATE TABLE IF NOT EXISTS last_minute_deals (
    id CHAR(36) PRIMARY KEY,
    restaurant_id CHAR(36) NULL,
    food_item_id CHAR(36) NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT NULL,
    image_url TEXT NULL,
    original_price DECIMAL(10,2) NOT NULL,
    discounted_price DECIMAL(10,2) NOT NULL,
    total_portions INT NOT NULL DEFAULT 1,
    remaining_portions INT NOT NULL DEFAULT 1,
    expires_at DATETIME(6) NOT NULL,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    INDEX idx_deals_active_exp (is_active, expires_at),
    CONSTRAINT fk_deals_restaurant FOREIGN KEY (restaurant_id) REFERENCES restaurants(id) ON DELETE SET NULL,
    CONSTRAINT fk_deals_food FOREIGN KEY (food_item_id) REFERENCES food_items(id) ON DELETE SET NULL
);

-- 8. Coupons and coupon_usages
CREATE TABLE IF NOT EXISTS coupons (
    id CHAR(36) PRIMARY KEY,
    code VARCHAR(50) NOT NULL UNIQUE,
    description VARCHAR(255) NULL,
    discount_type ENUM('PERCENTAGE','FLAT') NOT NULL DEFAULT 'PERCENTAGE',
    discount_value DECIMAL(10,2) NOT NULL,
    min_order_amount DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    max_discount_amount DECIMAL(10,2) NULL,
    valid_from DATETIME(6) NULL,
    valid_until DATETIME(6) NULL,
    usage_limit INT NULL,
    used_count INT NOT NULL DEFAULT 0,
    per_user_limit INT NOT NULL DEFAULT 1,
    active TINYINT(1) NOT NULL DEFAULT 1,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
);

CREATE TABLE IF NOT EXISTS coupon_usages (
    id CHAR(36) PRIMARY KEY,
    coupon_id CHAR(36) NOT NULL,
    user_id CHAR(36) NOT NULL,
    order_id CHAR(36) NULL,
    discount_applied DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    used_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    INDEX idx_coupon_usage_user (coupon_id, user_id),
    CONSTRAINT fk_cu_coupon FOREIGN KEY (coupon_id) REFERENCES coupons(id) ON DELETE CASCADE,
    CONSTRAINT fk_cu_user FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE
);

-- 9. Loyalty & game configuration
CREATE TABLE IF NOT EXISTS loyalty_config (
    id VARCHAR(36) PRIMARY KEY,
    points_per_game_score_divisor INT NOT NULL DEFAULT 10,
    max_coins_per_game_round INT NOT NULL DEFAULT 100,
    coins_per_rupee INT NOT NULL DEFAULT 10,
    max_redemption_percent INT NOT NULL DEFAULT 50,
    min_order_for_redemption DECIMAL(10,2) NOT NULL DEFAULT 99.00,
    min_coins_to_redeem INT NOT NULL DEFAULT 10,
    refund_coins_on_cancel TINYINT(1) NOT NULL DEFAULT 1,
    updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6)
);

INSERT IGNORE INTO loyalty_config (id) VALUES ('default');

-- 10. Enhance orders
CALL tiffinco_add_col('orders', 'payment_method', "VARCHAR(30) NOT NULL DEFAULT 'COD'");
CALL tiffinco_add_col('orders', 'subtotal_amount', 'DECIMAL(10,2) NULL');
CALL tiffinco_add_col('orders', 'coupon_code', 'VARCHAR(50) NULL');
CALL tiffinco_add_col('orders', 'coupon_discount', 'DECIMAL(10,2) NOT NULL DEFAULT 0.00');
CALL tiffinco_add_col('orders', 'pickup_slot', 'VARCHAR(100) NULL');
CALL tiffinco_add_col('orders', 'fulfillment_type', "VARCHAR(20) NOT NULL DEFAULT 'DELIVERY'");
CALL tiffinco_add_col('orders', 'group_order_id', 'CHAR(36) NULL');
CALL tiffinco_add_col('orders', 'container_type', "VARCHAR(30) NOT NULL DEFAULT 'STANDARD'");
CALL tiffinco_add_col('orders', 'container_returned', 'TINYINT(1) NOT NULL DEFAULT 0');
CALL tiffinco_add_col('orders', 'delivery_person_name', 'VARCHAR(100) NULL');
CALL tiffinco_add_col('orders', 'delivery_person_phone', 'VARCHAR(20) NULL');
CALL tiffinco_add_col('orders', 'delivery_notes', 'TEXT NULL');

-- 11. Enhance player_wallets and wallet_transactions
CALL tiffinco_add_col('player_wallets', 'cash_balance', 'DECIMAL(10,2) NOT NULL DEFAULT 0.00');
CALL tiffinco_add_col('wallet_transactions', 'tx_type', "VARCHAR(20) NOT NULL DEFAULT 'CREDIT'");
CALL tiffinco_add_col('wallet_transactions', 'currency_type', "VARCHAR(20) NOT NULL DEFAULT 'COINS'");
CALL tiffinco_add_col('wallet_transactions', 'cash_amount', 'DECIMAL(10,2) NOT NULL DEFAULT 0.00');
CALL tiffinco_add_col('wallet_transactions', 'description', 'VARCHAR(255) NULL');
CALL tiffinco_add_col('wallet_transactions', 'balance_after', 'INT NULL');

INSERT IGNORE INTO player_wallets (user_id, balance, cash_balance)
SELECT id, COALESCE(coin_balance, 0), 0.00 FROM profiles;

-- 12. Enhance group_orders and group_order_members
CALL tiffinco_add_col('group_orders', 'title', "VARCHAR(150) NOT NULL DEFAULT 'Group Order'");
CALL tiffinco_add_col('group_orders', 'delivery_address', 'TEXT NULL');
CALL tiffinco_add_col('group_orders', 'payment_mode', "ENUM('CREATOR_PAYS_ALL','SPLIT_INDIVIDUAL') NOT NULL DEFAULT 'SPLIT_INDIVIDUAL'");
CALL tiffinco_add_col('group_orders', 'min_order_amount', 'DECIMAL(10,2) NOT NULL DEFAULT 0.00');
CALL tiffinco_add_col('group_orders', 'placed_order_id', 'CHAR(36) NULL');
CALL tiffinco_add_col('group_orders', 'payment_status', "ENUM('PENDING','PARTIAL','PAID') NOT NULL DEFAULT 'PENDING'");

CALL tiffinco_add_col('group_order_members', 'member_name', 'VARCHAR(150) NULL');
CALL tiffinco_add_col('group_order_members', 'payment_status', "ENUM('PENDING','PAID') NOT NULL DEFAULT 'PENDING'");
CALL tiffinco_add_col('group_order_members', 'paid_amount', 'DECIMAL(10,2) NOT NULL DEFAULT 0.00');

-- 13. Enhance customer_subscriptions to support direct restaurant + plan details
CALL tiffinco_add_col('customer_subscriptions', 'restaurant_id', 'CHAR(36) NULL');
CALL tiffinco_add_col('customer_subscriptions', 'plan_name', 'VARCHAR(150) NULL');
CALL tiffinco_add_col('customer_subscriptions', 'total_meals', 'INT NOT NULL DEFAULT 5');
CALL tiffinco_add_col('customer_subscriptions', 'remaining_meals', 'INT NOT NULL DEFAULT 5');
CALL tiffinco_add_col('customer_subscriptions', 'meal_preference', "VARCHAR(30) NOT NULL DEFAULT 'Veg'");
CALL tiffinco_add_col('customer_subscriptions', 'fulfillment_type', "VARCHAR(20) NOT NULL DEFAULT 'DELIVERY'");
CALL tiffinco_add_col('customer_subscriptions', 'delivery_slot', "VARCHAR(20) NOT NULL DEFAULT 'LUNCH'");
CALL tiffinco_add_col('customer_subscriptions', 'delivery_address', 'TEXT NULL');
CALL tiffinco_add_col('customer_subscriptions', 'total_amount', 'DECIMAL(10,2) NOT NULL DEFAULT 0.00');

-- 14. Reviews table
CREATE TABLE IF NOT EXISTS reviews (
    id CHAR(36) PRIMARY KEY,
    user_id CHAR(36) NOT NULL,
    restaurant_id CHAR(36) NOT NULL,
    order_id CHAR(36) NULL,
    rating INT NOT NULL,
    comment TEXT NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    INDEX idx_reviews_restaurant (restaurant_id),
    CONSTRAINT fk_reviews_user FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE,
    CONSTRAINT fk_reviews_restaurant FOREIGN KEY (restaurant_id) REFERENCES restaurants(id) ON DELETE CASCADE
);

-- 15. Password reset tokens table
CREATE TABLE IF NOT EXISTS password_reset_tokens (
    id CHAR(36) PRIMARY KEY,
    user_id CHAR(36) NOT NULL,
    token VARCHAR(100) NOT NULL UNIQUE,
    expires_at DATETIME(6) NOT NULL,
    used TINYINT(1) NOT NULL DEFAULT 0,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT fk_prt_user FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE
);

DROP PROCEDURE IF EXISTS tiffinco_add_col;
DROP PROCEDURE IF EXISTS tiffinco_add_idx;
