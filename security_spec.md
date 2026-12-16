# Security Specification — Sistem Management Dinas Pendidikan Kecamatan Selaawi

## 1. Data Invariants
1. **Master Gate & Workspace Access**: Seluruh data operasional (Keuangan, Rekap Koran, Surat, Daftar 1, Kepegawaian, Agenda, Catatan, Riwayat Aktivitas, dan Pengaturan) berada di bawah `/workspaces/{workspaceId}`. Akses hanya diberikan kepada pengguna yang login dengan email terverifikasi (`email_verified == true`) dan berstatus **Admin Utama** (`ropidinnugraha@gmail.com` atau terdaftar di `/admins/{uid}`) maupun **Anggota Resmi** di `/workspaces/{workspaceId}/members/{memberId}`.
2. **PII Isolation**: Data profil pribadi pengguna (`/users/{userId}/private/profile` yang menyimpan email, nomor HP, NIP, alamat) hanya dapat dibaca dan diubah oleh pemilik (`request.auth.uid == userId`) atau Admin. Tidak ada pembacaan terbuka (`isSignedIn()` blanket read) pada dokumen profil PII.
3. **Strict Document Schemas & Size Guards**: Setiap koleksi wajib melewati fungsi validasi `isValid[Entity](data)` pada `create` dan `update`, memverifikasi `keys().hasAll(...)`, `keys().hasOnly(...)`, batas panjang seluruh string (`<= 500` s.d. `<= 5000`), tipe data eksplisit, serta `isValidId(docId)` (`^[a-zA-Z0-9_\-]+$`, max 128 karakter).
4. **Immutable Ownership & Temporal Integrity**: `ownerId` / `createdBy` harus sama dengan `request.auth.uid` saat `create` dan tidak boleh diubah pada `update`; `createdAt` wajib `== request.time` saat `create` dan tetap identik pada `update`; `updatedAt` wajib `== request.time` pada `create` dan `update`.
5. **Privilege Escalation Guard**: Pengguna non-admin tidak boleh menulis ke `/admins/{uid}` atau `/workspaces/{workspaceId}/members/{memberId}`, dan tidak boleh menaikkan `role` pada `/users/{userId}` selain `'member'`.
6. **Admin-Only Immutable Backup Snapshots**: Snapshot backup (`/workspaces/{workspaceId}/backups/{backupId}` dan `/chunks/{chunkId}`) hanya dapat dibuat, dibaca, dan dihapus oleh Admin terverifikasi, bersifat immutable (`allow update: if false`), dan setiap chunk terikat secara atomik pada manifest induknya (`exists` / `existsAfter`).

## 2. "Dirty Dozen" Adversarial Test Payloads (Wajib `PERMISSION_DENIED`)
1. **Unauthenticated Read/Write**: Membaca/menulis `/workspaces/selaawi_main/transactions/tx1` tanpa token auth (`request.auth == null`).
2. **Unverified Email Spoofing**: Token dengan `email: "ropidinnugraha@gmail.com"` tetapi `email_verified: false`.
3. **Unauthorized Outsider Access**: Pengguna Gmail terverifikasi yang bukan Admin dan belum ditambahkan di `/workspaces/selaawi_main/members/{memberId}` mencoba `list` atau `get` transaksi.
4. **Shadow Field Injection (Ghost Field)**: Menambahkan field ilegal `isVerified: true` atau `isAdmin: true` pada dokumen `transactions`, `surat`, atau `backups`.
5. **Self-Assigned Admin Escalation**: Pengguna non-admin mencoba membuat dokumen `/admins/{uid}` atau mengubah `role: "admin"` pada `/users/{uid}`.
6. **Member Invite Escalation**: Operator non-admin mencoba menambahkan dirinya atau email lain ke `/workspaces/selaawi_main/members/{memberId}`.
7. **PII Cross-User Snooping**: Operator A mencoba membaca `/users/{operatorB}/private/profile`.
8. **ID Poisoning**: Mencoba menulis ke `/workspaces/selaawi_main/surat/` atau `backups/` dengan ID lebih dari 128 karakter atau mengandung karakter ilegal (`../admin`).
9. **Resource Exhaustion / Denial of Wallet**: Mengirim string `perihal` atau `detail` sepanjang > 10.000 karakter atau `chunkCount > 500` pada dokumen.
10. **Owner Hijacking on Update**: Mengubah `createdBy` / `ownerId` saat `update` menjadi UID pengguna lain.
11. **Backdated / Forged Server Timestamp**: Mengirim `createdAt` atau `updatedAt` menggunakan timestamp manual alih-alih `serverTimestamp()` (`request.time`).
12. **Blanket List Scraping & Orphaned Backup Chunk**: Melakukan query `list` pada `/users` atau `/backups` oleh non-admin, atau membuat `chunks/{chunkId}` tanpa manifest `backups/{backupId}` yang sah.
