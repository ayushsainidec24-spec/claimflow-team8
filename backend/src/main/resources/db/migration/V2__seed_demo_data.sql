-- Synthetic (non-PII) reference & demo data for staging and automated tests.

INSERT INTO roles (code, name, description) VALUES
    ('ADMIN',                 'Administrator',          'Users, lists, limits'),
    ('DESK_EXECUTIVE',        'Desk Executive',         'Registers requests, checks documents, enters bills'),
    ('MEDICAL_OFFICER',       'Medical Officer',        'Approves, queries or recommends denial'),
    ('SENIOR_MEDICAL_OFFICER','Senior Medical Officer', 'Approvals above Rs. 2,00,000; denials'),
    ('INSURER_VIEWER',        'Insurer Viewer',         'Own insurer claims only, read-only'),
    ('ACCOUNTS',              'Accounts',               'Approved amounts and insurer reports');

INSERT INTO organisations (code, name) VALUES
    ('AROGYA_MITRA', 'Arogya Mitra TPA Services Private Limited'),
    ('HORIZON_DEMO', 'Horizon Demo TPA Services');

INSERT INTO branches (company_id, code, name, city)
SELECT id, 'HYD-BEG', 'Begumpet Cashless Desk', 'Hyderabad'
FROM organisations WHERE code = 'AROGYA_MITRA';

INSERT INTO branches (company_id, code, name, city)
SELECT id, 'BLR-HQ', 'Bengaluru Operations', 'Bengaluru'
FROM organisations WHERE code = 'HORIZON_DEMO';

INSERT INTO insurers (company_id, code, name)
SELECT id, 'INS-ALPHA', 'Alpha Health Insurance Co.'
FROM organisations WHERE code = 'AROGYA_MITRA';

INSERT INTO insurers (company_id, code, name)
SELECT id, 'INS-BETA', 'Beta General Insurance Co.'
FROM organisations WHERE code = 'AROGYA_MITRA';

INSERT INTO network_hospitals (company_id, code, name, city)
SELECT id, 'HOSP-HYD-01', 'City Care Multispeciality Hospital', 'Hyderabad'
FROM organisations WHERE code = 'AROGYA_MITRA';

INSERT INTO network_hospitals (company_id, code, name, city)
SELECT id, 'HOSP-HYD-02', 'Deccan Surgical Institute', 'Hyderabad'
FROM organisations WHERE code = 'AROGYA_MITRA';

-- Demo accounts (passwords hashed at startup by BootstrapPasswordRunner when hash = 'BOOTSTRAP')
INSERT INTO users (company_id, branch_id, role_id, insurer_id, email, full_name, password_hash)
SELECT o.id, b.id, r.id, NULL, 'admin@arogyamitra.demo', 'Demo Administrator', 'BOOTSTRAP'
FROM organisations o
JOIN branches b ON b.company_id = o.id AND b.code = 'HYD-BEG'
JOIN roles r ON r.code = 'ADMIN'
WHERE o.code = 'AROGYA_MITRA';

INSERT INTO users (company_id, branch_id, role_id, insurer_id, email, full_name, password_hash)
SELECT o.id, b.id, r.id, NULL, 'desk@arogyamitra.demo', 'Demo Desk Executive', 'BOOTSTRAP'
FROM organisations o
JOIN branches b ON b.company_id = o.id AND b.code = 'HYD-BEG'
JOIN roles r ON r.code = 'DESK_EXECUTIVE'
WHERE o.code = 'AROGYA_MITRA';

INSERT INTO users (company_id, branch_id, role_id, insurer_id, email, full_name, password_hash, regn_no)
SELECT o.id, b.id, r.id, NULL, 'mo@arogyamitra.demo', 'Demo Medical Officer', 'BOOTSTRAP', 'REG-DEMO-MO1'
FROM organisations o
JOIN branches b ON b.company_id = o.id AND b.code = 'HYD-BEG'
JOIN roles r ON r.code = 'MEDICAL_OFFICER'
WHERE o.code = 'AROGYA_MITRA';

INSERT INTO users (company_id, branch_id, role_id, insurer_id, email, full_name, password_hash, regn_no)
SELECT o.id, b.id, r.id, NULL, 'smo@arogyamitra.demo', 'Demo Senior Medical Officer', 'BOOTSTRAP', 'REG-DEMO-001'
FROM organisations o
JOIN branches b ON b.company_id = o.id AND b.code = 'HYD-BEG'
JOIN roles r ON r.code = 'SENIOR_MEDICAL_OFFICER'
WHERE o.code = 'AROGYA_MITRA';

INSERT INTO users (company_id, branch_id, role_id, insurer_id, email, full_name, password_hash)
SELECT o.id, b.id, r.id, i.id, 'viewer.alpha@arogyamitra.demo', 'Alpha Insurer Viewer', 'BOOTSTRAP'
FROM organisations o
JOIN branches b ON b.company_id = o.id AND b.code = 'HYD-BEG'
JOIN roles r ON r.code = 'INSURER_VIEWER'
JOIN insurers i ON i.company_id = o.id AND i.code = 'INS-ALPHA'
WHERE o.code = 'AROGYA_MITRA';

INSERT INTO users (company_id, branch_id, role_id, insurer_id, email, full_name, password_hash)
SELECT o.id, b.id, r.id, NULL, 'accounts@arogyamitra.demo', 'Demo Accounts Executive', 'BOOTSTRAP'
FROM organisations o
JOIN branches b ON b.company_id = o.id AND b.code = 'HYD-BEG'
JOIN roles r ON r.code = 'ACCOUNTS'
WHERE o.code = 'AROGYA_MITRA';

INSERT INTO users (company_id, branch_id, role_id, insurer_id, email, full_name, password_hash)
SELECT o.id, b.id, r.id, NULL, 'desk@horizondemo.demo', 'Horizon Desk Executive', 'BOOTSTRAP'
FROM organisations o
JOIN branches b ON b.company_id = o.id AND b.code = 'BLR-HQ'
JOIN roles r ON r.code = 'DESK_EXECUTIVE'
WHERE o.code = 'HORIZON_DEMO';

INSERT INTO user_branches (user_id, branch_id, company_id)
SELECT id, branch_id, company_id FROM users;
