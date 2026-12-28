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
- **User Roles & Access Control:** Every user belongs to one `company_id`, is assigned to one or more `branches` via `user_branches`, and holds one of six roles enforced by Spring Security + JWT claims:

| Role Code | Display Name | Scope & Responsibilities |
|---|---|---|
| `ADMIN` | Administrator | Manages users, branch assignments, non-payable/rule lists, and company limits |
| `DESK_EXECUTIVE` | Desk Executive | Registers cashless claims, uploads/verifies documents, runs CSV member loads, enters final bills |
| `MEDICAL_OFFICER` | Medical Officer | Reviews claims, raises/resolves queries, recommends denial, approves up to ₹2,00,000 |
| `SENIOR_MEDICAL_OFFICER` | Senior Medical Officer | Approves claims above ₹2,00,000 and holds exclusive authority to move claims to `DENIED` |
| `INSURER_VIEWER` | Insurer Viewer | Read-only access strictly scoped to `company_id` and own `insurer_id` claims |
| `ACCOUNTS` | Accounts | Reviews finally approved amounts, payment/settlement sheets, and insurer reports |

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
- **Documented Rounding Rule (Annexure A.3 & Business Rule 4):**
  - Proportionate deductions use exact `BigDecimal` rational arithmetic (`admissibleRupees = billedRupees * roomLimitPerDay / roomChargedPerDay`) and round **`HALF_UP` to the nearest whole rupee** (`100` paise) per line item so every line in the Final Bill Processing Sheet matches hand calculation to the rupee.
  - Co-pay (`totalAdmissibleRupees * copayPercent / 100`) is also rounded **`HALF_UP` to the nearest whole rupee** (`100` paise).
- **Calculation Order (per line item & claim total):**
  1. **Non-payable deduction:** Items matching the non-payable list are deducted 100% (`admissible = 0`, reason `Non-payable`).
  2. **Room-rent limit & proportionate deduction:**
     - Room limit per day is resolved from `member.room_limit_type`: `FIXED_PAISE`, `PERCENT` (`1%` normal room, `2%` ICU of sum insured), or `NO_LIMIT` (`SINGLE_AC` uses explicit room tariff when provided).
     - If `room_charged_per_day > room_limit_per_day`, room rent is capped (`Above limit`), and associated categories (`ICU`, `PROFESSIONAL_FEES`, `INVESTIGATIONS`, `OTHER`) are reduced by `limit / charged` (`Proportionate`).
     - **Pharmacy** and **Consumables** are never reduced in proportion (Rule 3).
  3. **Co-pay:** Applied to total admissible amount after all deductions (`after_copay = total_admissible - copay`).
  4. **Sum Insured Cap:** `final_approved = min(after_copay, family_sum_insured - used - other_claims_held)`. Patient payable = `total_billed - final_approved`.
- **Verified Review Cases (Matching Hand Calculations to the Rupee):**
  1. *AMT Format Sheet Case (`4` days, limit `₹3,000/day`, charged `₹5,000/day` -> `0.6` proportion):* Room `₹20,000 -> ₹12,000`, Surgeon `₹45,000 -> ₹27,000`, Gloves/masks (non-payable) `₹1,850 -> ₹0`, Medicines `₹12,400 -> ₹12,400`; total admissible `₹51,400`, `10%` co-pay `₹5,140`, final approved **`₹46,260`**, patient payable **`₹32,990`**.
  2. *`1%` Sum Insured Limit + `HALF_UP` Rounding (`3` days, `1%` of `₹3,00,000` = `₹3,000/day`, charged `₹4,000/day` -> `0.75` proportion):* Room `₹12,000 -> ₹9,000`, Investigations `₹5,555 -> ₹4,166.25` (`₹4,166`), Consumables `₹3,000 -> ₹3,000`, Admission kit (non-payable) `₹500 -> ₹0`; total admissible `₹16,166`, `15%` co-pay `₹2,424.90` (`₹2,425`), final approved **`₹13,741`**, patient payable **`₹7,314`**.
  3. *Sum Insured Exhaustion Cap (`NO_LIMIT`, family SI `₹2,00,000`, used `₹1,50,000`, other claim hold `₹20,000` -> `₹30,000` left):* Bill admissible `₹80,000`, `10%` co-pay `₹8,000` -> `₹72,000` after co-pay, capped at remaining SI **`₹30,000`**, patient payable **`₹50,000`**.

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

## 7. Member File Double-Load Verification (`AMT_MEMBERS_17NOV.csv`)
Executed `LocalClientFilePostgresLoadTest` against PostgreSQL 16.15 (Testcontainers, Flyway `V1`–`V3`) loading `AMT_MEMBERS_17NOV.csv` (`32,656` data rows) twice without clearing the database:

| Metric | Load 1 (`load1.csv`) | Load 2 (`load2.csv`) |
|---|---|---|
| Batch ID | `1` | `1` (SHA-256 idempotent hit) |
| Total CSV Rows | `32,656` | `32,656` |
| Loaded Cleanly | `1,193` | `1,193` |
| Loaded With Stated Correction | `31,463` *(includes `467` duplicate `MEMBER_ID` updates)* | `31,463` |
| Left Out | `0` | `0` |
| Unique `members` Rows in PostgreSQL | `32,189` (`32,656 - 467` duplicate updates) | `32,189` |
| `load1.csv` vs `load2.csv` Diff | Identical (`0` differences) | Identical (`0` differences) |

---

## 8. Module Ownership (Team No 8)
The six core Phase 1 modules are split across the team with one named primary owner per module (with Ayush stepping in on backend/Flyway implementation where teammates were blocked or reassigned):

| Module | Package / Scope | Named Owner | Notes |
|---|---|---|---|
| `loader` | `com.claimflow.loader` (CSV parser, RabbitMQ worker, idempotency report) | **Sanket** | Backend loader & 32,656-row Postgres double-load test completed with Ayush |
| `registration` | `com.claimflow.claim` (Claim registration, eligibility & family SI lock) | **Mandhare** | Backend registration & Flyway schema implemented by Ayush while reassigned |
| `numbering` | `com.claimflow.numbering` (`<BRANCH_CODE>-<YYYY-YY>-<000001>`, 20-thread test) | **Ayush** | Implemented and verified (`ClaimNumberingConcurrencyTest`) |
| `stages` | `com.claimflow.claim` (Stage state machine, audit history, SLA timestamps) | **Mandhare** | Backend transitions, role gates & history implemented by Ayush |
| `documents` | `com.claimflow.document`, `com.claimflow.pdf` (Upload, magic-byte MIME, PDFs) | **Suraj** | Security/UI/BRD Week 1 lead; backend upload & OpenPDF endpoints by Ayush |
| `calculation` | `com.claimflow.calculation` (Room-rent proportion, co-pay, SI cap, `HALF_UP`) | **Ayush** | Implemented and verified against 3 hand-calculated review cases |

> **Team Size Note:** LogicVeda Roster for Team No 8 currently has 4 members (Ayush, Suraj, Mandhare, Sanket); backend integration, CI, and PostgreSQL/Testcontainers verification are coordinated by Ayush while React 18 frontend integration is led by Suraj.
