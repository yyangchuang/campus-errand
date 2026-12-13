-- ===== 用户表 =====
CREATE TABLE IF NOT EXISTS `user` (
  id          BIGINT PRIMARY KEY AUTO_INCREMENT,
  openid      VARCHAR(64) NOT NULL UNIQUE,
  nickname    VARCHAR(32) NOT NULL,
  phone       VARCHAR(16),
  role        VARCHAR(16) NOT NULL DEFAULT 'user',
  avatar      VARCHAR(128),
  school      VARCHAR(64),
  rating      DECIMAL(3,2) DEFAULT 5.0,
  rating_count INT NOT NULL DEFAULT 0,
  created_at  DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_role (role)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ===== 用户常用地址 =====
CREATE TABLE IF NOT EXISTS user_address (
  id           BIGINT PRIMARY KEY AUTO_INCREMENT,
  user_id      BIGINT NOT NULL,
  contact_name VARCHAR(32) NOT NULL,
  phone        VARCHAR(16) NOT NULL,
  label        VARCHAR(16),
  address      VARCHAR(256) NOT NULL,
  is_default   TINYINT(1) DEFAULT 0,
  last_used_at DATETIME,
  created_at   DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at   DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_user_default (user_id, is_default)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ===== 驿站表 =====
CREATE TABLE IF NOT EXISTS station (
  id    VARCHAR(32) PRIMARY KEY,
  name  VARCHAR(64) NOT NULL,
  addr  VARCHAR(128)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ===== 订单表 =====
CREATE TABLE IF NOT EXISTS orders (
  id             VARCHAR(24) PRIMARY KEY,
  user_id        BIGINT NOT NULL,
  runner_id      BIGINT,
  station_id     VARCHAR(32) NOT NULL,
  station_name   VARCHAR(64) NOT NULL,
  station_addr   VARCHAR(128),
  address_id     BIGINT,
  contact_name   VARCHAR(32) NOT NULL,
  contact_phone  VARCHAR(16) NOT NULL,
  address_label  VARCHAR(16),
  address        VARCHAR(256) NOT NULL,
  note           VARCHAR(512),
  total          DECIMAL(8,2) NOT NULL,
  status         VARCHAR(16) NOT NULL,
  take_mode      VARCHAR(8) DEFAULT 'assign',
  paid           TINYINT(1) DEFAULT 0,
  paid_at        DATETIME,
  pay_method     VARCHAR(16),
  refunded       TINYINT(1) DEFAULT 0,
  refund_at      DATETIME,
  delivery_proof VARCHAR(512),
  delivered_at   DATETIME,
  estimated_time DATETIME,
  created_at     DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at     DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_user (user_id),
  INDEX idx_runner (runner_id),
  INDEX idx_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ===== 包裹表 =====
CREATE TABLE IF NOT EXISTS package (
  id       BIGINT PRIMARY KEY AUTO_INCREMENT,
  order_id VARCHAR(24) NOT NULL,
  express  VARCHAR(32) NOT NULL,
  code     VARCHAR(64) NOT NULL,
  tail     VARCHAR(8),
  ptype    VARCHAR(8) NOT NULL,
  price    DECIMAL(8,2) NOT NULL,
  name     VARCHAR(64),
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_order (order_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ===== 订单时间线 =====
CREATE TABLE IF NOT EXISTS order_timeline (
  id         BIGINT PRIMARY KEY AUTO_INCREMENT,
  order_id   VARCHAR(24) NOT NULL,
  status     VARCHAR(16) NOT NULL,
  remark     VARCHAR(256),
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_order (order_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ===== 站内通知 =====
CREATE TABLE IF NOT EXISTS notification (
  id         BIGINT PRIMARY KEY AUTO_INCREMENT,
  user_id    BIGINT NOT NULL,
  order_id   VARCHAR(24),
  type       VARCHAR(24) NOT NULL,
  title      VARCHAR(64) NOT NULL,
  content    VARCHAR(256),
  is_read    TINYINT(1) DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_notification_user_read (user_id, is_read),
  INDEX idx_notification_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ===== 订单评价（一单一评） =====
CREATE TABLE IF NOT EXISTS order_rating (
  id         BIGINT PRIMARY KEY AUTO_INCREMENT,
  order_id   VARCHAR(24) NOT NULL,
  user_id    BIGINT NOT NULL,
  runner_id  BIGINT NOT NULL,
  score      TINYINT NOT NULL,
  content    VARCHAR(500),
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uk_order_rating_order (order_id),
  INDEX idx_order_rating_runner (runner_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ===== 异常求助与意见反馈 =====
CREATE TABLE IF NOT EXISTS feedback (
  id         BIGINT PRIMARY KEY AUTO_INCREMENT,
  user_id    BIGINT NOT NULL,
  user_name  VARCHAR(32),
  order_id   VARCHAR(24),
  type       VARCHAR(16) NOT NULL,
  content    VARCHAR(1000) NOT NULL,
  contact    VARCHAR(64),
  status     VARCHAR(16) NOT NULL DEFAULT 'pending',
  reply      VARCHAR(1000),
  handled_by BIGINT,
  handled_at DATETIME,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_feedback_user (user_id),
  INDEX idx_feedback_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;