# Atlas Record — Firestore Security Specification

## 1. Data Invariants
- Every document lives strictly under `/users/{userId}/...` and is readable/writable/deletable **only** when `request.auth != null && request.auth.uid == userId`.
- Anonymous and Google Sign-In users are both isolated strictly by `request.auth.uid`.
- No cross-user reads or lists are ever allowed.
- Every `createdAt` equals `request.time` on create and is immutable on update.
- Every `updatedAt` equals `request.time` on create and update.
- All path IDs (`userId`, `projectId`, `mediaId`) must match `^[a-zA-Z0-9_\-]+$` and be `<= 128` chars.
- `ProEntitlement` rejects `isAdFree: true` unless `billingSource` is `'google_play'` or `'twa_digital_goods'` AND a non-empty `purchaseToken` is present.
- `CloudMediaRef` writes are master-gated by verifying the parent `/users/{userId}/projects/{projectId}` exists and belongs to `request.auth.uid`.
- Every `allow list` on `projects` and `media` enforces `resource.data.ownerId == request.auth.uid`.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return `PERMISSION_DENIED`)
1. Unauthenticated read of `/users/alice/projects/proj1`
2. Cross-user read: `bob` reading `/users/alice/profile/info`
3. Identity spoofing: `bob` creating `/users/bob/projects/p1` with `ownerId: "alice"`
4. Shadow field injection: creating `CloudProject` with extra field `isAdmin: true`
5. Fake PRO bypass: setting `isAdFree: true` with `billingSource: "none"`
6. Fake PRO bypass 2: setting `isAdFree: true` with `billingSource: "google_play"` and missing `purchaseToken`
7. Client timestamp tampering: creating `CloudProject` with `createdAt: 123456` instead of `request.time`
8. Immutable field tampering: updating `CloudProject.ownerId` or `CloudProject.createdAt`
9. ID poisoning: creating `/users/alice/projects/` with a 500-char or special-char ID
10. String exhaustion: creating `CloudProject` with `thumbnailDataUrl` > 120,000 bytes
11. Orphaned media ref: creating `/users/alice/projects/nonexistent/media/m1`
12. Cross-user list query: `bob` listing `/users/alice/projects`
