# ClaimFlow Phase 1: Design Document (Team No 8)

**Project:** ClaimFlow, Release 1.0  
**Client:** Arogya Mitra TPA Services Private Limited  
**Reference BRD:** `LV/DEL/BRD/2026-132` (v1.0)

---

## 1. Architecture & Multi-Tenancy
- **Backend:** Java 21, Spring Boot 3, Spring Security (stateless JWT), Spring Data JPA, PostgreSQL 16 + Flyway, Redis, RabbitMQ.
- **Frontend:** React 18 + TypeScript (Vite).
- **Multi-Company Isolation (`company_id`):**
  - Every business table (`branches`, `insurers`, `corporates`, `network_hospitals`, `users`, `policies`, `families`, `members`, `claims`, `claim_stage_history`, `member_load_batches`, `member_load_rows`, `claim_sequences`) carries `company_id NOT NULL`.
  - Authenticated requests extract `companyId` (and `insurerId` for `INSURER_VIEWER`) exclusively from the verified JWT token—never from client request bodies or query parameters.
  - Cross-company lookups or updates filter by `company_id = currentCompanyId` and return HTTP `404 Not Found` (`"not found"`) when no record matches.
  - `INSURER_VIEWER` users are additionally restricted to `insurer_id = currentInsurerId` (read-only).

## 2. Core Data Model
- **Organisation & Access:** `organisations` → `branches`, `roles`, `users`, `user_branches`.
- **Client Master Data:** `insurers`, `corporates`, `network_hospitals`.
- **Policy & Members:** `policies` → `families` (holds `sum_insured_paise`, `held_amount_paise`, `used_amount_paise`) → `members` (holds `cover_start_date`, `cover_end_date`, `room_limit_type`, `room_limit_value`, `copay_percent`).
- **Claims & Audit:**
  - `claim_sequences` (`company_id`, `branch_id`, `financial_year`, `last_seq`) for gap-free, duplicate-free numbering.
  - `claims` (references `company_id`, `branch_id`, `insurer_id`, `member_id`, `family_id`, `hospital_id`, amounts in `BIGINT` paise, SLA timestamps `registered_at`, `first_response_at`, `query_paused_seconds`).
  - `claim_stage_history` (append-only log: `claim_id`, `from_stage`, `to_stage`, `actor_user_id`, `branch_id`, `reason`, `transitioned_at`). Nothing is ever deleted.
- **CSV Loader Tracking:** `member_load_batches` (file checksum for idempotency) + `member_load_rows` (`LOADED`, `LOADED_WITH_CORRECTION`, `LEFT_OUT` + reason).

## 3. Claim Stage State Machine
Allowed transitions (enforced server-side in `ClaimStageService`):
- `REGISTERED` → `UNDER_REVIEW`, `CANCELLED`
- `UNDER_REVIEW` → `QUERY_RAISED`, `INITIALLY_APPROVED`, `DENIED` *(Senior Medical Officer only)*
- `QUERY_RAISED` → `UNDER_REVIEW`, `DENIED` *(Senior Medical Officer only)*
- `INITIALLY_APPROVED` → `ENHANCEMENT_REQUESTED`, `FINAL_BILL_RECEIVED`
- `ENHANCEMENT_REQUESTED` → `INITIALLY_APPROVED`, `FINAL_BILL_RECEIVED`
- `FINAL_BILL_RECEIVED` → `FINALLY_APPROVED` *(requires all mandatory documents)*, `DENIED` *(Senior Medical Officer only)*
- `FINALLY_APPROVED` → `CLOSED`
- `DENIED` → `CLOSED`
- `CLOSED` → `UNDER_REVIEW` *(only within 15 days of closing with a reason; R13)*

Any disallowed transition throws a domain validation error (`400`/`409`) regardless of UI state.

## 4. Money, Rounding & Final Bill Calculation
- **Storage:** All monetary amounts are stored as **whole paise (`BIGINT` / `long`)** on the server; never `float` or `double`.
- **Rounding Rule:** Standard **HALF_UP** rounding to the nearest rupee (100 paise) at the final deduction/co-pay step as required by Rule 4.
- **Calculation Order (per line item & claim total):**
  1. **Non-payable deduction:** Items matching the non-payable list are deducted 100% (`admissible = 0`).
  2. **Room-rent limit & proportionate deduction:**
     - If `room_charged_per_day > room_limit_per_day`, `proportion = room_limit_per_day / room_charged_per_day` (computed with high-precision `BigDecimal`, scale 6, before multiplying associated line items).
     - Excess room rent is deducted; associated charges are reduced using `proportion`.
     - **Pharmacy** and **Consumables** are never reduced in proportion (Rule 3).
  3. **Co-pay:** Applied to total admissible amount after all deductions (`copay = round(admissible * copay_percent / 100)`).
  4. **Sum Insured Cap:** `final_approved = min(admissible - copay, available_sum_insured + current_claim_held_amount)`.

## 5. Concurrency & Measurable Targets
- **Gap-free Claim Numbering (`<BRANCH_CODE>-<YYYY-YY>-<000001>`, e.g. `HYD-BEG-2026-27-000001`):**
  - *Format:* Branch code + Indian financial year (`Apr–Mar`) + 6-digit zero-padded sequence.
  - *Locked Counter Table vs DB Sequence (`DEC-003`):* We chose a **locked counter table (`claim_sequences`)** with `INSERT ... ON CONFLICT DO NOTHING` and row-level `SELECT ... FOR UPDATE` (`PESSIMISTIC_WRITE`) inside the claim registration transaction rather than a PostgreSQL `SEQUENCE`, because PostgreSQL sequences do not roll back on failed transactions and would leave sequence gaps (violating R9 / Acceptance #3). With `claim_sequences`, 20 parallel registrations receive 20 consecutive numbers with zero gaps and zero duplicates.
- **Sum Insured Hold Safety:** Row-level pessimistic lock (`SELECT ... FOR UPDATE`) on `families` (or `members` for individual policies) during initial approval, enhancement, and final approval guarantees concurrent claims for one family cannot exceed `sum_insured_paise`.
- **Measurable Non-Functional Targets (Section 10):**
  - Open claim detail response time: `< 2 seconds` (p95) under 150 concurrent users.
  - Member lookup response time: `< 500 ms` (p95) using PostgreSQL B-tree / trigram indexes on `(company_id, member_id)` and `(company_id, mobile)`.
  - Audit completeness: `100%` of state changes and approvals recorded in `claim_stage_history` with actor, branch, and timestamp; zero hard deletes.

## 6. Key Risks & Mitigations
1. **Dirty CSV Data (`AMT_MEMBERS_17NOV.csv`):** Inconsistent dates, corporate names, blank `EMP_NO`, and ambiguous `SINGLE AC` / floater flags. *Mitigation:* Deterministic parser with explicit correction rules, idempotent batch checksums, and a full 32,656-row reconciliation report.
2. **Open Client Clarifications:** Associated charges for proportionate deduction, co-pay scope, and non-payable list. *Mitigation:* Configurable rule table in DB + questions escalated to Dr. Reddy in Week 1.
3. **Personal Data Exposure (Annexure A.4):** *Mitigation:* Client CSV excluded via `.gitignore`, synthetic data only in Seed/Tests, PII redaction in logs.
