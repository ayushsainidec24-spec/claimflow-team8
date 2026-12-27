-- ClaimFlow Week 3 & 4 supporting tables: denial reasons, documents, non-payables, and bill line items.

CREATE TABLE denial_reasons (
    id          BIGSERIAL PRIMARY KEY,
    company_id  BIGINT       NOT NULL REFERENCES organisations(id),
    code        VARCHAR(60)  NOT NULL,
    label       VARCHAR(200) NOT NULL,
    active      BOOLEAN      NOT NULL DEFAULT TRUE,
    UNIQUE (company_id, code)
);

CREATE TABLE claim_documents (
    id                 BIGSERIAL PRIMARY KEY,
    company_id         BIGINT       NOT NULL REFERENCES organisations(id),
    claim_id           BIGINT       NOT NULL REFERENCES claims(id),
    doc_type           VARCHAR(60)  NOT NULL,
    original_filename  VARCHAR(255) NOT NULL,
    detected_mime_type VARCHAR(100) NOT NULL,
    size_bytes         BIGINT       NOT NULL,
    sha256             VARCHAR(64)  NOT NULL,
    storage_key        VARCHAR(500) NOT NULL,
    uploaded_by        BIGINT       NOT NULL REFERENCES users(id),
    uploaded_at        TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_claim_documents_claim ON claim_documents (company_id, claim_id);

CREATE TABLE non_payable_items (
    id          BIGSERIAL PRIMARY KEY,
    company_id  BIGINT       NOT NULL REFERENCES organisations(id),
    item_name   VARCHAR(160) NOT NULL,
    category    VARCHAR(40)  NOT NULL DEFAULT 'CONSUMABLES',
    active      BOOLEAN      NOT NULL DEFAULT TRUE,
    UNIQUE (company_id, item_name)
);

CREATE TABLE claim_bill_items (
    id                BIGSERIAL PRIMARY KEY,
    company_id        BIGINT       NOT NULL REFERENCES organisations(id),
    claim_id          BIGINT       NOT NULL REFERENCES claims(id),
    line_no           INT          NOT NULL,
    item_name         VARCHAR(200) NOT NULL,
    category          VARCHAR(40)  NOT NULL,
    billed_paise      BIGINT       NOT NULL,
    deducted_paise    BIGINT       NOT NULL,
    deduction_reason  VARCHAR(120),
    admissible_paise  BIGINT       NOT NULL,
    created_by        BIGINT       NOT NULL REFERENCES users(id),
    created_at        TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_claim_bill_items_claim ON claim_bill_items (company_id, claim_id, line_no);

INSERT INTO denial_reasons (company_id, code, label)
SELECT o.id, v.code, v.label
FROM organisations o
CROSS JOIN (VALUES
    ('NOT_COVERED_IN_POLICY',       'Treatment or diagnosis not covered under policy'),
    ('PRE_EXISTING_WAITING_PERIOD', 'Pre-existing disease waiting period applies'),
    ('EXCLUSION_CLAUSE',            'Standard policy exclusion applies'),
    ('NON_DISCLOSURE',              'Material non-disclosure of medical history'),
    ('NON_NETWORK_HOSPITAL',        'Hospital is not in network'),
    ('INSUFFICIENT_DOCUMENTS',      'Required medical documents not submitted'),
    ('COVER_EXPIRED',               'Member cover not in force on admission date')
) AS v(code, label)
WHERE o.code = 'AROGYA_MITRA';

INSERT INTO non_payable_items (company_id, item_name, category)
SELECT o.id, v.item_name, v.category
FROM organisations o
CROSS JOIN (VALUES
    ('Gloves', 'CONSUMABLES'),
    ('Masks', 'CONSUMABLES'),
    ('Syringes and Needles', 'CONSUMABLES'),
    ('Cotton and Bandages', 'CONSUMABLES'),
    ('Admission Fee', 'OTHER'),
    ('Registration Fee', 'OTHER'),
    ('Documentation and File Charge', 'OTHER'),
    ('Toiletries Kit', 'CONSUMABLES'),
    ('Thermometer', 'CONSUMABLES'),
    ('Attendant Food and Bed Charge', 'OTHER'),
    ('Bio-Medical Waste Charge', 'OTHER'),
    ('Hand Sanitizer', 'CONSUMABLES')
) AS v(item_name, category)
WHERE o.code = 'AROGYA_MITRA';
