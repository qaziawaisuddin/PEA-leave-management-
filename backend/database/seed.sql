-- ============================================================================
-- Sample seed data for local development / demo only.
-- Passwords below are bcrypt hashes of "Password123!" — CHANGE before real use.
-- Generate your own with: node -e "console.log(require('bcryptjs').hashSync('yourpassword',10))"
-- ============================================================================

INSERT INTO users (employee_id, full_name, official_email, password_hash, role, department, is_probation, date_joined)
VALUES
('PEA-1001', 'Ahmed Khan',        'ahmed.khan@pea.ae',     '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'teacher',       'Primary',        FALSE, '2021-08-01'),
('PEA-1002', 'Sana Malik',        'sana.malik@pea.ae',     '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'teacher',       'Secondary',      TRUE,  '2026-03-01'),
('PEA-1003', 'Hina Yousuf',       'hina.yousuf@pea.ae',    '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'hr',            'HR',             FALSE, '2019-01-15'),
('PEA-1004', 'Dr. Imran Siddiqui','imran.siddiqui@pea.ae', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'principal',     'Administration', FALSE, '2016-09-01'),
('PEA-1005', 'System Admin',      'admin@pea.ae',          '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'administrator', 'Administration', FALSE, '2015-01-01');
