-- LifeLink MySQL Schema (aligned with Section 10 of Project Report)
CREATE DATABASE IF NOT EXISTS lifelink CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE lifelink;

CREATE TABLE IF NOT EXISTS blood_banks (
    bank_id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(180) NOT NULL,
    address VARCHAR(255) NOT NULL,
    city VARCHAR(100) NOT NULL,
    area VARCHAR(100) NULL,
    pin_code VARCHAR(12) NULL,
    latitude DECIMAL(9, 6) NOT NULL,
    longitude DECIMAL(9, 6) NOT NULL,
    phone VARCHAR(40) NULL,
    is_sample BOOLEAN NOT NULL DEFAULT TRUE,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS blood_stock (
    stock_id INT AUTO_INCREMENT PRIMARY KEY,
    bank_id INT NOT NULL,
    blood_group ENUM('A+','A-','B+','B-','O+','O-','AB+','AB-') NOT NULL,
    units INT NOT NULL DEFAULT 0,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    source VARCHAR(150) NOT NULL DEFAULT 'Sample Verified Registry (Demo)',
    is_sample BOOLEAN NOT NULL DEFAULT TRUE,
    CONSTRAINT fk_stock_bank FOREIGN KEY (bank_id) REFERENCES blood_banks(bank_id) ON DELETE CASCADE,
    UNIQUE KEY uq_bank_blood_group (bank_id, blood_group)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS emergency_requests (
    request_id VARCHAR(32) PRIMARY KEY,
    blood_group ENUM('A+','A-','B+','B-','O+','O-','AB+','AB-') NOT NULL,
    units INT NOT NULL,
    hospital VARCHAR(180) NOT NULL,
    location VARCHAR(150) NOT NULL,
    urgency ENUM('Critical','High','Standard') NOT NULL DEFAULT 'High',
    contact_method VARCHAR(150) NOT NULL,
    requester_name VARCHAR(120) NULL,
    notes VARCHAR(500) NULL,
    status ENUM('Submitted','Under Review','Contacting Facilities','Fulfilled','Closed') NOT NULL DEFAULT 'Submitted',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- Donors table: MUST only store authorized/consented donor network records.
CREATE TABLE IF NOT EXISTS donors (
    donor_id INT AUTO_INCREMENT PRIMARY KEY,
    blood_group ENUM('A+','A-','B+','B-','O+','O-','AB+','AB-') NOT NULL,
    area VARCHAR(120) NOT NULL,
    city VARCHAR(100) NOT NULL,
    contact_ref VARCHAR(120) NOT NULL,
    consent BOOLEAN NOT NULL DEFAULT FALSE,
    availability BOOLEAN NOT NULL DEFAULT TRUE,
    is_sample BOOLEAN NOT NULL DEFAULT TRUE,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS donor_responses (
    response_id INT AUTO_INCREMENT PRIMARY KEY,
    request_id VARCHAR(32) NOT NULL,
    donor_id INT NOT NULL,
    response ENUM('Accepted','Declined','No Response') NOT NULL,
    responded_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    note VARCHAR(255) NULL,
    CONSTRAINT fk_resp_request FOREIGN KEY (request_id) REFERENCES emergency_requests(request_id) ON DELETE CASCADE,
    CONSTRAINT fk_resp_donor FOREIGN KEY (donor_id) REFERENCES donors(donor_id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS backup_queue (
    queue_id INT AUTO_INCREMENT PRIMARY KEY,
    request_id VARCHAR(32) NOT NULL,
    donor_id INT NOT NULL,
    stage INT NOT NULL,
    notified_at DATETIME NULL,
    status ENUM('Pending','Notified','Accepted','Declined','Timed Out','Stopped') NOT NULL DEFAULT 'Pending',
    response_token VARCHAR(64) NOT NULL,
    CONSTRAINT fk_queue_request FOREIGN KEY (request_id) REFERENCES emergency_requests(request_id) ON DELETE CASCADE,
    CONSTRAINT fk_queue_donor FOREIGN KEY (donor_id) REFERENCES donors(donor_id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS donation_camps (
    camp_id INT AUTO_INCREMENT PRIMARY KEY,
    organizer VARCHAR(180) NOT NULL,
    venue VARCHAR(255) NOT NULL,
    city VARCHAR(100) NOT NULL,
    event_date DATE NOT NULL,
    event_time VARCHAR(80) NOT NULL,
    contact VARCHAR(120) NOT NULL,
    is_sample BOOLEAN NOT NULL DEFAULT TRUE,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS admins (
    admin_id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(80) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(40) NOT NULL DEFAULT 'admin',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS system_settings (
    setting_key VARCHAR(80) PRIMARY KEY,
    setting_value VARCHAR(255) NOT NULL,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS import_logs (
    log_id INT AUTO_INCREMENT PRIMARY KEY,
    source_name VARCHAR(120) NOT NULL,
    status ENUM('Success','Unavailable','Unauthorized','Error') NOT NULL,
    records_processed INT NOT NULL DEFAULT 0,
    message VARCHAR(500) NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;
