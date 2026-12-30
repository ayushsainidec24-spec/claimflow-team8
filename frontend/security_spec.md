# ClaimFlow Security Specification

## 1. Multi-Company & Role Invariants (Spring Security + JWT)
1. **Stateless JWT Authentication**: Protected endpoints under `/api/**` (except `/api/auth/login` and `/actuator/health`) require a valid HMAC-SHA256 JWT in `Authorization: Bearer <token>`.
2. **Server-Derived Tenant Scoping (`company_id`)**: Every business table carries `company_id NOT NULL`. Authenticated requests derive `companyId`, `branchId`, `roleCode`, and `insurerId` exclusively from the verified `TenantPrincipal` in the JWT—never from request bodies or query parameters.
3. **Cross-Tenant Isolation**: Lookups scoped to another company return `HTTP 404 Not Found` (`"not found"`) without leaking existence.
4. **Insurer Viewer Scope**: Users with `INSURER_VIEWER` role are read-only and strictly scoped to `company_id` and their assigned `insurer_id`.
5. **Immutable Audit Trail**: `claim_stage_history` is append-only (`actor_user_id`, `branch_id`, `from_stage`, `to_stage`, `reason`, `transitioned_at`); claims and audit records are never hard-deleted.
6. **Upload Magic-Byte Validation**: `/api/claims/{claimId}/documents` enforces a 15 MB per-file size cap and verifies PDF, JPEG, and PNG magic bytes regardless of filename extension.
7. **PII Protection (Annexure A.4)**: Real member CSV exports are gitignored (`local-data/`), and only synthetic non-PII fixtures are used in database seeds, screenshots, and automated tests.
