# Security Specification — SIPENA SMP

## 1. Data Invariants
1. **Strict RBAC & Verified Identity**: Every read/write requires `request.auth != null && request.auth.token.email_verified == true`. Role escalation via self-registration on `users/{uid}` is impossible; self-creation is locked to `SISWA` (except the bootstrapped school Super Admin `dzaki.agung46@guru.smp.belajar.id`).
2. **UU PDP Child Data Isolation**:
   - `locations/{studentId}` (home coordinates/KK address) and `social_profiles/{studentId}` (Desil DTSEN, PKH/KIP/PIP, CIBI IQ) are restricted exclusively to Super Admin, Admin, Guru BK, and the owning student/parent (`authorizedUids`).
   - `counseling_cases/{caseId}` and `counseling_cases/{caseId}/messages/{messageId}` are restricted exclusively to `GURU_BK`, `SUPER_ADMIN`, and the case's `studentUid` (never readable by general `ADMIN`, `WALI_KELAS`, or other students).
3. **Zero DB Lookups in List Rules**: Every `allow list` rule evaluates `resource.data` directly (`isBootstrappedSuperAdmin()`, `resource.data.visibility == 'SCHOOL_PUBLIC'`, or `request.auth.uid in resource.data.authorizedUids`) to eliminate O(n) read amplification.
4. **Immutable Provenance & Strict Keys**: `createdAt` and `ownerUid` cannot be altered after creation; all writes enforce strict `keys().hasAll(...)` / `keys().hasOnly(...)` on create and `affectedKeys().hasOnly(...)` on update, alongside `isValidId()` and bounded string/list sizes.

## 2. "Dirty Dozen" Attack Payloads (Expected: PERMISSION_DENIED)
1. **Privilege Escalation on `users/{uid}`**: Student attempts `setDoc(doc(db, 'users', uid), { role: 'SUPER_ADMIN', ... })` -> Denied because self-create requires `role == 'SISWA'`.
2. **Role Tampering Update on `users/{uid}`**: Non-admin user updates `users/{uid}` changing `role` to `'GURU_BK'` -> Denied via `affectedKeys().hasOnly(['displayName', 'updatedAt'])`.
3. **Unverified Email Spoofing**: Request with matching admin email where `email_verified == false` -> Denied by `isVerifiedUser()`.
4. **Cross-Student Counseling Snooping**: `WALI_KELAS` or another `SISWA` calls `getDoc(doc(db, 'counseling_cases', otherCaseId))` -> Denied because UID is absent from `authorizedUids` and role is not `GURU_BK`/`SUPER_ADMIN`.
5. **Shadow/Ghost Field Injection on `students/{studentId}`**: Payload includes extra key `bypassQuota: true` -> Denied by `keys().hasOnly(...)`.
6. **ID Poisoning on `students/{studentId}`**: Document ID exceeds 128 chars or contains `/../` -> Denied by `isValidId()`.
7. **Desil Social Profile Read by Unlinked Student**: Student A reads `social_profiles/studentB` -> Denied.
8. **Location Coordinate Snooping**: Student A queries `locations` without `ownerUid == auth.uid` -> Denied by `allow list`.
9. **Parent Approval Hijack**: Non-parent student attempts to set `status: 'APPROVED'` on `parent_approvals/{id}` with someone else's `parentUid` -> Denied.
10. **Catalog Tampering**: Student attempts to overwrite `admission_rules/jabar_2026_sma_reguler` -> Denied because catalog writes require `isAdmin()`.
11. **Oversized Message / Denial of Wallet**: Counseling message `body` exceeds 2000 characters -> Denied by `body.size() <= 2000`.
12. **Timestamp Spoofing**: Client sets `createdAt` different from `request.time` -> Denied by temporal integrity check.
