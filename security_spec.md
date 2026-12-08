# Security Specification & Invariants

## 1. Data Invariants
1. Every document in `defectTypes`, `suppliers`, `products`, and `defectLogs` requires an authenticated user with a verified email (`request.auth.token.email_verified == true`).
2. `ownerId` must always equal `request.auth.uid` on creation and is immutable after creation.
3. `orgDomain` must be either `""` (private single-owner scope) or a non-public corporate domain strictly matching the authenticated user's verified email domain (`request.auth.token.email.split('@')[1]`).
4. `defectLogs` creation must verify via `exists()` that `productId`, `supplierId`, and `defectTypeId` exist in their respective collections and belong to the same access scope.
5. `createdAt` must equal `request.time` on creation and remain immutable; `updatedAt` must equal `request.time` on both creation and update.
6. `defectLogs` reaching terminal status `resolvido` cannot be modified by non-admin users.
7. User PII (`email`) is strictly isolated in `/users/{userId}/private/profile` readable and writable only by the owning user.

## 2. Adversarial "Dirty Dozen" Payloads
1. Unauthenticated write to `/defectLogs/log1` -> `PERMISSION_DENIED`.
2. Unverified email user attempting to create a `DefectType` -> `PERMISSION_DENIED`.
3. Spoofed `ownerId` (different from `request.auth.uid`) on `Supplier` create -> `PERMISSION_DENIED`.
4. Spoofed corporate `orgDomain` (`"vickytex.com.br"`) from a `@gmail.com` account -> `PERMISSION_DENIED`.
5. Public email domain (`"gmail.com"`) placed in `orgDomain` to scrape other users' data -> `PERMISSION_DENIED`.
6. Ghost/shadow field (`isAdmin: true` or `extraField: "x"`) on `DefectLog` create -> `PERMISSION_DENIED`.
7. Oversized `notes` (> 300 chars) or oversized document ID (> 128 chars or invalid chars) -> `PERMISSION_DENIED`.
8. Client-forged `createdAt` timestamp not equal to `request.time` -> `PERMISSION_DENIED`.
9. Updating immutable fields (`ownerId`, `createdAt`, `orgDomain`) on `DefectType` -> `PERMISSION_DENIED`.
10. Creating a `DefectLog` referencing a non-existent `supplierId` or `defectTypeId` -> `PERMISSION_DENIED`.
11. Updating a `DefectLog` that already has `status == "resolvido"` without admin privileges -> `PERMISSION_DENIED`.
12. Reading `/users/{otherUserId}/private/profile` as another authenticated user -> `PERMISSION_DENIED`.
