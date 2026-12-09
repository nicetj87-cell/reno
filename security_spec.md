# RENO INTERIOR Firestore Security Specification

## 1. Data Invariants
1. **Strict PII Isolation**: Customer personal data (`users`, `reservations`) is never publicly listable. Only the owning verified user (`request.auth.uid`) or a verified admin (`admins/{uid}` or bootstrapped admin email with `email_verified == true`) can read or list PII documents.
2. **Atomic Double-Booking Prevention**: Every reservation creation (`reservations/{reservationId}`) must atomically create its matching PII-free slot lock (`reservation_slots/{YYYY-MM-DD_HHMM}`) and masked lookup document (`guest_status/{lookupHash}`) using `existsAfter(...)`. Duplicate slots are blocked via `!exists(...)`.
3. **Privilege Escalation Immunity**: Users registering in `users/{uid}` are strictly constrained to `role == 'user'` and cannot self-assign admin status or mutate `admins/{uid}`.
4. **Terminal State Locking**: Once a reservation transitions to `'예약 취소'`, standard users cannot reopen or modify it; only an admin can override states.
5. **Strict Input Bounds & Server Timestamps**: All string and array fields enforce explicit `.size()` boundaries, regex patterns, and server-side `request.time` validation.

## 2. The "Dirty Dozen" Adversarial Payloads (Expected: `PERMISSION_DENIED`)
1. **Self-Admin Registration**: Signed-in user writes `users/{uid}` with `role: "admin"`.
2. **Admin Registry Poisoning**: Non-admin user attempts to create `admins/{uid}`.
3. **Cross-User Reservation Scraping**: Non-admin authenticated user attempts `list` on `/reservations` without `userId == request.auth.uid`.
4. **Ghost Field Injection (Shadow Update)**: User updates `users/{uid}` including an extra undeclared field `isVip: true`.
5. **Direct Reservation Approval Bypass**: User creates `reservations/{id}` with `status: "예약 확정"` instead of `"예약 대기"`.
6. **Orphan Reservation Without Slot Lock**: Client attempts to create `reservations/{id}` without atomically creating `reservation_slots/{slotId}`.
7. **Double Booking Slot Hijack**: Client attempts to overwrite an existing `reservation_slots/{slotId}` document.
8. **Guest Status Enumeration**: Unauthenticated user attempts `list` on `/guest_status`.
9. **Spoofed Timestamp**: Client attempts to create a reservation with a backdated `createdAt` not equal to `request.time`.
10. **Path Variable Poisoning**: Client writes to `/projects/invalid$id!with*badchars` or >128 char document ID.
11. **Non-Admin Portfolio Mutation**: Standard user attempts to create or update `/projects/{projectId}`.
12. **Terminal State Reversal**: User attempts to change a `'예약 취소'` reservation back to `'예약 대기'`.
