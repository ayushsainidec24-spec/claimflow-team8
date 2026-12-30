-- Synthetic (non-PII) demo corporate, policy, family, and members for AROGYA_MITRA
-- so interactive search, claim registration, calculation, and cover rejection work out of the box.

INSERT INTO corporates (company_id, code, name)
SELECT o.id, 'CORP-DEMO', 'Horizon Manufacturing Demo Ltd'
FROM organisations o
WHERE o.code = 'AROGYA_MITRA'
  AND NOT EXISTS (
      SELECT 1 FROM corporates c WHERE c.company_id = o.id AND c.code = 'CORP-DEMO'
  );

INSERT INTO policies (company_id, insurer_id, corporate_id, policy_no, policy_type, start_date, end_date)
SELECT o.id, i.id, c.id, 'POL-DEMO-2026', 'FLOATER', DATE '2026-04-01', DATE '2027-03-31'
FROM organisations o
JOIN insurers i ON i.company_id = o.id AND i.code = 'INS-ALPHA'
JOIN corporates c ON c.company_id = o.id AND c.code = 'CORP-DEMO'
WHERE o.code = 'AROGYA_MITRA'
  AND NOT EXISTS (
      SELECT 1 FROM policies p WHERE p.company_id = o.id AND p.policy_no = 'POL-DEMO-2026'
  );

INSERT INTO families (company_id, policy_id, family_key, emp_no, sum_insured_paise, held_amount_paise, used_amount_paise)
SELECT o.id, p.id, 'FAM-DEMO-01', 'EMP-DEMO-01', 30000000, 0, 0
FROM organisations o
JOIN policies p ON p.company_id = o.id AND p.policy_no = 'POL-DEMO-2026'
WHERE o.code = 'AROGYA_MITRA'
  AND NOT EXISTS (
      SELECT 1 FROM families f WHERE f.company_id = o.id AND f.policy_id = p.id AND f.family_key = 'FAM-DEMO-01'
  );

INSERT INTO families (company_id, policy_id, family_key, emp_no, sum_insured_paise, held_amount_paise, used_amount_paise)
SELECT o.id, p.id, 'FAM-DEMO-EXP', 'EMP-DEMO-EXP', 20000000, 0, 0
FROM organisations o
JOIN policies p ON p.company_id = o.id AND p.policy_no = 'POL-DEMO-2026'
WHERE o.code = 'AROGYA_MITRA'
  AND NOT EXISTS (
      SELECT 1 FROM families f WHERE f.company_id = o.id AND f.policy_id = p.id AND f.family_key = 'FAM-DEMO-EXP'
  );

INSERT INTO members (
    company_id, policy_id, family_id, member_code, full_name, mobile, relation, dob,
    sum_insured_paise, room_limit_type, room_limit_value_paise, room_limit_percent, copay_percent,
    cover_start_date, cover_end_date
)
SELECT o.id, p.id, f.id, 'DEMO-MEM-001', 'Demo Patient Primary', '9000010001', 'SELF', DATE '1988-05-15',
       30000000, 'PERCENT', NULL, 1.00, 10, DATE '2026-04-01', DATE '2027-03-31'
FROM organisations o
JOIN policies p ON p.company_id = o.id AND p.policy_no = 'POL-DEMO-2026'
JOIN families f ON f.company_id = o.id AND f.policy_id = p.id AND f.family_key = 'FAM-DEMO-01'
WHERE o.code = 'AROGYA_MITRA'
  AND NOT EXISTS (
      SELECT 1 FROM members m WHERE m.company_id = o.id AND m.member_code = 'DEMO-MEM-001'
  );

INSERT INTO members (
    company_id, policy_id, family_id, member_code, full_name, mobile, relation, dob,
    sum_insured_paise, room_limit_type, room_limit_value_paise, room_limit_percent, copay_percent,
    cover_start_date, cover_end_date
)
SELECT o.id, p.id, f.id, 'DEMO-MEM-002', 'Demo Dependent Spouse', '9000010001', 'SPOUSE', DATE '1990-09-20',
       30000000, 'PERCENT', NULL, 1.00, 10, DATE '2026-04-01', DATE '2027-03-31'
FROM organisations o
JOIN policies p ON p.company_id = o.id AND p.policy_no = 'POL-DEMO-2026'
JOIN families f ON f.company_id = o.id AND f.policy_id = p.id AND f.family_key = 'FAM-DEMO-01'
WHERE o.code = 'AROGYA_MITRA'
  AND NOT EXISTS (
      SELECT 1 FROM members m WHERE m.company_id = o.id AND m.member_code = 'DEMO-MEM-002'
  );

INSERT INTO members (
    company_id, policy_id, family_id, member_code, full_name, mobile, relation, dob,
    sum_insured_paise, room_limit_type, room_limit_value_paise, room_limit_percent, copay_percent,
    cover_start_date, cover_end_date
)
SELECT o.id, p.id, f.id, 'DEMO-MEM-EXP', 'Demo Expired Member', '9000010002', 'SELF', DATE '1985-01-10',
       20000000, 'FIXED_PAISE', 300000, NULL, 0, DATE '2025-04-01', DATE '2026-03-31'
FROM organisations o
JOIN policies p ON p.company_id = o.id AND p.policy_no = 'POL-DEMO-2026'
JOIN families f ON f.company_id = o.id AND f.policy_id = p.id AND f.family_key = 'FAM-DEMO-EXP'
WHERE o.code = 'AROGYA_MITRA'
  AND NOT EXISTS (
      SELECT 1 FROM members m WHERE m.company_id = o.id AND m.member_code = 'DEMO-MEM-EXP'
  );
