-- ClaimFlow Phase 1: Core multi-company schema
-- Every business table carries company_id NOT NULL referencing organisations(id).

CREATE TABLE organisations (
    id          BIGSERIAL PRIMARY KEY,
    code        VARCHAR(40)  NOT NULL UNIQUE,
    name        VARCHAR(200) NOT NULL,
    active      BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE branches (
    id          BIGSERIAL PRIMARY KEY,
    company_id  BIGINT       NOT NULL REFERENCES organisations(id),
    code        VARCHAR(40)  NOT NULL,
    name        VARCHAR(160) NOT NULL,
    city        VARCHAR(100) NOT NULL,
    active      BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    UNIQUE (company_id, code)
);

CREATE TABLE roles (
    id          BIGSERIAL PRIMARY KEY,
    code        VARCHAR(50)  NOT NULL UNIQUE,
    name        VARCHAR(120) NOT NULL,
    description VARCHAR(255)
);

CREATE TABLE insurers (
    id          BIGSERIAL PRIMARY KEY,
    company_id  BIGINT       NOT NULL REFERENCES organisations(id),
    code        VARCHAR(50)  NOT NULL,
    name        VARCHAR(200) NOT NULL,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    UNIQUE (company_id, code)
);

CREATE TABLE corporates (
    id          BIGSERIAL PRIMARY KEY,
    company_id  BIGINT       NOT NULL REFERENCES organisations(id),
    code        VARCHAR(80)  NOT NULL,
    name        VARCHAR(200) NOT NULL,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    UNIQUE (company_id, code)
);

CREATE TABLE network_hospitals (
    id          BIGSERIAL PRIMARY KEY,
    company_id  BIGINT       NOT NULL REFERENCES organisations(id),
    code        VARCHAR(50)  NOT NULL,
    name        VARCHAR(200) NOT NULL,
    city        VARCHAR(100) NOT NULL,
    active      BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    UNIQUE (company_id, code)
);

CREATE TABLE users (
    id             BIGSERIAL PRIMARY KEY,
    company_id     BIGINT       NOT NULL REFERENCES organisations(id),
    branch_id      BIGINT       NOT NULL REFERENCES branches(id),
    role_id        BIGINT       NOT NULL REFERENCES roles(id),
    insurer_id     BIGINT       REFERENCES insurers(id),
    email          VARCHAR(160) NOT NULL,
    full_name      VARCHAR(160) NOT NULL,
    password_hash  VARCHAR(255) NOT NULL,
    regn_no        VARCHAR(80),
    active         BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    UNIQUE (company_id, email)
);

CREATE TABLE user_branches (
    user_id     BIGINT NOT NULL REFERENCES users(id),
    branch_id   BIGINT NOT NULL REFERENCES branches(id),
    company_id  BIGINT NOT NULL REFERENCES organisations(id),
    PRIMARY KEY (user_id, branch_id)
);

CREATE TABLE policies (
    id            BIGSERIAL PRIMARY KEY,
    company_id    BIGINT      NOT NULL REFERENCES organisations(id),
    insurer_id    BIGINT      NOT NULL REFERENCES insurers(id),
    corporate_id  BIGINT      NOT NULL REFERENCES corporates(id),
    policy_no     VARCHAR(80) NOT NULL,
    policy_type   VARCHAR(20) NOT NULL DEFAULT 'FLOATER',
    start_date    DATE        NOT NULL,
    end_date      DATE        NOT NULL,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (company_id, policy_no)
);

CREATE TABLE families (
    id                 BIGSERIAL PRIMARY KEY,
    company_id         BIGINT      NOT NULL REFERENCES organisations(id),
    policy_id          BIGINT      NOT NULL REFERENCES policies(id),
    family_key         VARCHAR(80) NOT NULL,
    emp_no             VARCHAR(80),
    sum_insured_paise  BIGINT      NOT NULL DEFAULT 0,
    held_amount_paise  BIGINT      NOT NULL DEFAULT 0,
    used_amount_paise  BIGINT      NOT NULL DEFAULT 0,
    created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (company_id, policy_id, family_key)
);

CREATE TABLE members (
    id                      BIGSERIAL PRIMARY KEY,
    company_id              BIGINT       NOT NULL REFERENCES organisations(id),
    policy_id               BIGINT       NOT NULL REFERENCES policies(id),
    family_id               BIGINT       NOT NULL REFERENCES families(id),
    member_code             VARCHAR(80)  NOT NULL,
    full_name               VARCHAR(160) NOT NULL,
    mobile                  VARCHAR(30),
    relation                VARCHAR(40)  NOT NULL,
    dob                     DATE,
    sum_insured_paise       BIGINT       NOT NULL DEFAULT 0,
    room_limit_type         VARCHAR(30)  NOT NULL DEFAULT 'NO_LIMIT',
    room_limit_value_paise  BIGINT,
    room_limit_percent      NUMERIC(5,2),
    copay_percent           INT          NOT NULL DEFAULT 0,
    cover_start_date        DATE         NOT NULL,
    cover_end_date          DATE         NOT NULL,
    created_at              TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    UNIQUE (company_id, member_code)
);

CREATE INDEX idx_members_company_mobile ON members (company_id, mobile);
CREATE INDEX idx_members_company_name ON members (company_id, LOWER(full_name));

CREATE TABLE member_load_batches (
    id               BIGSERIAL PRIMARY KEY,
    company_id       BIGINT       NOT NULL REFERENCES organisations(id),
    file_name        VARCHAR(255) NOT NULL,
    file_sha256      VARCHAR(64)  NOT NULL,
    total_rows       INT          NOT NULL DEFAULT 0,
    loaded_count     INT          NOT NULL DEFAULT 0,
    corrected_count  INT          NOT NULL DEFAULT 0,
    left_out_count   INT          NOT NULL DEFAULT 0,
    status           VARCHAR(30)  NOT NULL,
    started_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    completed_at     TIMESTAMPTZ,
    UNIQUE (company_id, file_sha256)
);

CREATE TABLE member_load_rows (
    id               BIGSERIAL PRIMARY KEY,
    company_id       BIGINT       NOT NULL REFERENCES organisations(id),
    batch_id         BIGINT       NOT NULL REFERENCES member_load_batches(id),
    row_number       INT          NOT NULL,
    raw_member_code  VARCHAR(100),
    status           VARCHAR(40)  NOT NULL,
    message          VARCHAR(500),
    created_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_member_load_rows_batch ON member_load_rows (company_id, batch_id);

CREATE TABLE claim_sequences (
    company_id      BIGINT      NOT NULL REFERENCES organisations(id),
    branch_id       BIGINT      NOT NULL REFERENCES branches(id),
    financial_year  VARCHAR(10) NOT NULL,
    last_seq        INT         NOT NULL DEFAULT 0,
    PRIMARY KEY (company_id, branch_id, financial_year)
);

CREATE TABLE claims (
    id                          BIGSERIAL PRIMARY KEY,
    company_id                  BIGINT       NOT NULL REFERENCES organisations(id),
    branch_id                   BIGINT       NOT NULL REFERENCES branches(id),
    insurer_id                  BIGINT       NOT NULL REFERENCES insurers(id),
    member_id                   BIGINT       NOT NULL REFERENCES members(id),
    family_id                   BIGINT       NOT NULL REFERENCES families(id),
    hospital_id                 BIGINT       NOT NULL REFERENCES network_hospitals(id),
    claim_number                VARCHAR(60)  NOT NULL,
    admission_date              DATE         NOT NULL,
    diagnosis                   VARCHAR(500) NOT NULL,
    planned_treatment           VARCHAR(500) NOT NULL,
    stage                       VARCHAR(40)  NOT NULL,
    initial_approved_paise      BIGINT       NOT NULL DEFAULT 0,
    enhancement_approved_paise  BIGINT       NOT NULL DEFAULT 0,
    held_amount_paise           BIGINT       NOT NULL DEFAULT 0,
    final_approved_paise        BIGINT       NOT NULL DEFAULT 0,
    registered_at               TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    first_response_at           TIMESTAMPTZ,
    query_paused_seconds        BIGINT       NOT NULL DEFAULT 0,
    closed_at                   TIMESTAMPTZ,
    cancelled_reason            VARCHAR(500),
    created_by                  BIGINT       NOT NULL REFERENCES users(id),
    created_at                  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at                  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    UNIQUE (company_id, claim_number)
);

CREATE INDEX idx_claims_company_stage ON claims (company_id, stage);
CREATE INDEX idx_claims_company_insurer ON claims (company_id, insurer_id);

CREATE TABLE claim_stage_history (
    id               BIGSERIAL PRIMARY KEY,
    company_id       BIGINT      NOT NULL REFERENCES organisations(id),
    claim_id         BIGINT      NOT NULL REFERENCES claims(id),
    from_stage       VARCHAR(40),
    to_stage         VARCHAR(40) NOT NULL,
    actor_user_id    BIGINT      NOT NULL REFERENCES users(id),
    branch_id        BIGINT      NOT NULL REFERENCES branches(id),
    reason           VARCHAR(500),
    transitioned_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_claim_stage_history_claim ON claim_stage_history (company_id, claim_id, transitioned_at);
