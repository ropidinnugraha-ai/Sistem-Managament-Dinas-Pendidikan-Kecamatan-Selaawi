// Verification specification for Dirty Dozen payloads against firestore.rules
export interface SecurityTestCase {
  id: string;
  description: string;
  expectedOutcome: 'PERMISSION_DENIED';
  targetPath: string;
  payload?: Record<string, unknown>;
}

export const DIRTY_DOZEN_CASES: SecurityTestCase[] = [
  {
    id: 'DD-01',
    description: 'Unauthenticated read on workspace transactions',
    expectedOutcome: 'PERMISSION_DENIED',
    targetPath: 'workspaces/selaawi_main/transactions/tx1',
  },
  {
    id: 'DD-02',
    description: 'Admin email spoofing with email_verified = false',
    expectedOutcome: 'PERMISSION_DENIED',
    targetPath: 'workspaces/selaawi_main/transactions/tx1',
  },
  {
    id: 'DD-03',
    description: 'Verified outsider not listed in workspace members',
    expectedOutcome: 'PERMISSION_DENIED',
    targetPath: 'workspaces/selaawi_main/surat/s1',
  },
  {
    id: 'DD-04',
    description: 'Shadow ghost field injection (isVerified) on create/update',
    expectedOutcome: 'PERMISSION_DENIED',
    targetPath: 'workspaces/selaawi_main/transactions/tx1',
    payload: {
      id: 'tx1',
      tanggal: '2026-12-13',
      jenis: 'masuk',
      kategori: 'Iuran Koran',
      keterangan: 'Test',
      nominal: 100000,
      isVerified: true,
    },
  },
  {
    id: 'DD-05',
    description: 'Non-admin privilege escalation on /admins/{uid} or role=admin',
    expectedOutcome: 'PERMISSION_DENIED',
    targetPath: 'admins/attacker_uid',
    payload: { uid: 'attacker_uid', email: 'attacker@example.com' },
  },
  {
    id: 'DD-06',
    description: 'Non-admin operator attempting to add workspace members',
    expectedOutcome: 'PERMISSION_DENIED',
    targetPath: 'workspaces/selaawi_main/members/attacker_gmail_com',
    payload: { email: 'attacker@gmail.com', role: 'admin' },
  },
  {
    id: 'DD-07',
    description: 'Operator A snooping Operator B PII private profile',
    expectedOutcome: 'PERMISSION_DENIED',
    targetPath: 'users/operator_b/private/profile',
  },
  {
    id: 'DD-08',
    description: 'Document ID poisoning (>128 chars or invalid characters)',
    expectedOutcome: 'PERMISSION_DENIED',
    targetPath: `workspaces/selaawi_main/surat/${'a'.repeat(130)}`,
  },
  {
    id: 'DD-09',
    description: 'Oversized string payload > maxLength boundary',
    expectedOutcome: 'PERMISSION_DENIED',
    targetPath: 'workspaces/selaawi_main/notes/n1',
    payload: { id: 'n1', judul: 'Spam', isi: 'x'.repeat(5000), pinned: false },
  },
  {
    id: 'DD-10',
    description: 'Owner hijacking on update by mutating ownerId',
    expectedOutcome: 'PERMISSION_DENIED',
    targetPath: 'workspaces/selaawi_main/agenda/a1',
    payload: { ownerId: 'other_user_uid' },
  },
  {
    id: 'DD-11',
    description: 'Forged client timestamp bypassing request.time',
    expectedOutcome: 'PERMISSION_DENIED',
    targetPath: 'workspaces/selaawi_main/surat/s2',
    payload: { createdAt: '2020-01-01T00:00:00Z' },
  },
  {
    id: 'DD-12',
    description: 'Blanket list query on /users collection by non-admin',
    expectedOutcome: 'PERMISSION_DENIED',
    targetPath: 'users',
  },
  {
    id: 'DD-13',
    description: 'Non-admin operator attempting to read or list workspace backups',
    expectedOutcome: 'PERMISSION_DENIED',
    targetPath: 'workspaces/selaawi_main/backups',
  },
  {
    id: 'DD-14',
    description: 'Orphaned backup chunk write without existing parent backup manifest',
    expectedOutcome: 'PERMISSION_DENIED',
    targetPath: 'workspaces/selaawi_main/backups/missing_bkp/chunks/chunk_000',
    payload: {
      backupId: 'missing_bkp',
      chunkIndex: 0,
      sectionKey: 'transactions',
      payload: { items: [] },
      itemCount: 0,
    },
  },
];
