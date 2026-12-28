# ClaimFlow Security Specification

## 1. Data Invariants
1. **Authentication & Verified Email**: All reads and writes to private workspace records require `request.auth != null` and `request.auth.token.email_verified == true` for writes.
2. **Owner / Admin Scoping**: Every claim, staff directory record, and RBAC matrix row binds `ownerId == request.auth.uid` on creation and restricts list queries to `resource.data.ownerId == request.auth.uid || isAdmin()`.
3. **PII Isolation**: Private user profiles (`/users/{userId}`) containing `email` and `mobile` are readable and writable only by `isOwner(userId)` or `isAdmin()`.
4. **Immutable Audit Trail**: `/claims/{claimId}/auditEvents/{eventId}` is strictly append-only (`allow update, delete: if false`).
5. **Master Gate on Subcollections**: Access to `auditEvents`, `billItems`, and `documents` validates parent claim ownership via `get(/databases/$(database)/documents/claims/$(claimId))`.
6. **Terminal State Lock**: Claims with `stage == 'Closed'` reject non-admin updates.
7. **ID Poisoning & Shadow Field Defense**: All document IDs satisfy `^[a-zA-Z0-9_\-]+$` with `size() <= 128`, and every `create` enforces `hasAll` + `hasOnly` while every `update` enforces `isValid[Entity]` + `affectedKeys().hasOnly(...)`.

## 2. Dirty Dozen Malicious Payloads (All Must Return `PERMISSION_DENIED`)
1. Unauthenticated write to `/claims/c1` (`request.auth == null`).
2. Unverified email spoofing admin email `surajknayak957@gmail.com` with `email_verified: false`.
3. Owner spoofing: creating `/claims/c2` with `ownerId: "victim-uid"`.
4. Shadow field injection: creating `/claims/c3` with extra field `isApprovedOverride: true`.
5. Oversized ID poisoning: writing to `/claims/` with a 150-char invalid ID containing `$` or spaces.
6. Client timestamp forgery: creating `/claims/c4` with `createdAt: Timestamp(2020-01-01)` instead of `request.time`.
7. Updating immutable `ownerId` or `createdAt` on `/claims/c1`.
8. Updating a `Closed` claim as a non-admin user.
9. Modifying or deleting an entry in `/claims/c1/auditEvents/ev1`.
10. Blanket list query on `/users` by a non-admin user.
11. Reading another user's `/users/other-uid` document containing PII.
12. Escalating own role in `/users/{uid}` from `Desk Executive` to `Administrator`.
