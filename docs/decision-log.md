# Architecture & Engineering Decision Log

Per BRD Annexure A.5, key architectural and product decisions are recorded here.

| ID | Date | Decision | Context / Rationale | Status |
|---|---|---|---|---|
| DEC-001 | 2026-12-17 | Store all monetary values as whole paise (`BIGINT`) in PostgreSQL and `long` / `BigDecimal` in Java | Prevents floating-point rounding drift (Annexure A.3). Proportion calculations use `BigDecimal` (`RoundingMode.HALF_UP`) before converting back to paise. | Accepted |
| DEC-002 | 2026-12-17 | Enforce multi-tenancy via `company_id` column on every business table + JWT-derived `TenantContext` | Satisfies R1 and Annexure A.2. Cross-tenant queries filter by `company_id` and return HTTP 404 (`"not found"`). | Accepted |
| DEC-003 | 2026-12-17 | Use pessimistic row locking (`claim_sequences`) for branch+FY claim numbering | Guarantees gap-free, duplicate-free sequential numbers even when 20+ requests arrive simultaneously (Acceptance #3). PostgreSQL `SERIAL` / sequences can leave gaps on rollback, so transactional table locking is preferred. | Accepted |
| DEC-004 | 2026-12-17 | Use SHA-256 file checksum + row-level upsert key in `member_load_batches` for idempotent CSV loading | Satisfies R29 and Acceptance #8 so re-uploading `AMT_MEMBERS_17NOV.csv` changes nothing while preserving the 32,656-row report. | Accepted |
| DEC-005 | 2026-12-17 | Keep all client files (`AMT_MEMBERS_17NOV.csv`) out of Git via `.gitignore` and use synthetic non-PII fixtures in tests/seeds | Satisfies Annexure A.4 (no real member names, phones, or IDs in repo, logs, screenshots, or demo video). | Accepted |
