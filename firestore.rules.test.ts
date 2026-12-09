/**
 * RENO INTERIOR Firestore Security Rules Adversarial Verification Suite
 * Covers the "Dirty Dozen" payloads from security_spec.md.
 * Run against Firebase Firestore Emulator when emulator tooling is attached.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  actor: 'guest' | 'user' | 'otherUser' | 'admin';
  expected: 'PERMISSION_DENIED';
  payload?: Record<string, unknown>;
}

export const DIRTY_DOZEN_PAYLOADS: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Self-Admin Registration in users/{uid}',
    collection: 'users/user_1',
    operation: 'create',
    actor: 'user',
    expected: 'PERMISSION_DENIED',
    payload: { uid: 'user_1', email: 'u@example.com', name: 'Test', phone: '01012345678', role: 'admin', privacyAgreed: true },
  },
  {
    id: 2,
    name: 'Admin Registry Poisoning',
    collection: 'admins/user_1',
    operation: 'create',
    actor: 'user',
    expected: 'PERMISSION_DENIED',
    payload: { uid: 'user_1', email: 'u@example.com' },
  },
  {
    id: 3,
    name: 'Cross-User Reservation Scraping',
    collection: 'reservations',
    operation: 'list',
    actor: 'otherUser',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Shadow Update Ghost Field Injection',
    collection: 'users/user_1',
    operation: 'update',
    actor: 'user',
    expected: 'PERMISSION_DENIED',
    payload: { name: 'Updated', isVip: true },
  },
  {
    id: 5,
    name: 'Direct Reservation Approval Bypass',
    collection: 'reservations/res_1',
    operation: 'create',
    actor: 'guest',
    expected: 'PERMISSION_DENIED',
    payload: { status: '예약 확정', userId: 'guest', isGuest: true, consentAgreed: true },
  },
  {
    id: 6,
    name: 'Orphan Reservation Without Slot Lock',
    collection: 'reservations/res_orphan',
    operation: 'create',
    actor: 'guest',
    expected: 'PERMISSION_DENIED',
    payload: { status: '예약 대기', slotId: '2026-12-20_1400' },
  },
  {
    id: 7,
    name: 'Double Booking Slot Hijack',
    collection: 'reservation_slots/2026-12-20_1400',
    operation: 'create',
    actor: 'guest',
    expected: 'PERMISSION_DENIED',
    payload: { date: '2026-12-20', time: '14:00', reservationId: 'res_2', status: '예약 대기' },
  },
  {
    id: 8,
    name: 'Guest Status Enumeration',
    collection: 'guest_status',
    operation: 'list',
    actor: 'guest',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Spoofed Client Timestamp',
    collection: 'reservations/res_spoof_time',
    operation: 'create',
    actor: 'user',
    expected: 'PERMISSION_DENIED',
    payload: { createdAt: '2020-01-01T00:00:00Z' },
  },
  {
    id: 10,
    name: 'Path Variable Poisoning',
    collection: 'projects/bad$id!with*chars',
    operation: 'create',
    actor: 'admin',
    expected: 'PERMISSION_DENIED',
    payload: { title: 'Poison' },
  },
  {
    id: 11,
    name: 'Non-Admin Portfolio Mutation',
    collection: 'projects/proj_1',
    operation: 'create',
    actor: 'user',
    expected: 'PERMISSION_DENIED',
    payload: { title: 'Unauthorized Project' },
  },
  {
    id: 12,
    name: 'Terminal State Reversal by User',
    collection: 'reservations/res_cancelled',
    operation: 'update',
    actor: 'user',
    expected: 'PERMISSION_DENIED',
    payload: { status: '예약 대기' },
  },
];
