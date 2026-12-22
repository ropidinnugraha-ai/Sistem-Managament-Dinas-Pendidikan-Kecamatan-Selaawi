import type {
  Daftar1GuruItem,
  Daftar1Item,
  Daftar1SiswaItem,
  ProfilGuruItem,
  ProfilSekolahItem,
  ProfilTendikItem,
  RapatItem,
} from '../types/finance';
import {
  buildSchoolPaymentRecordsFromRekapState,
  createEmptyMonthlyAmounts,
  type RekapKoranState,
  type SchoolPaymentRecord,
} from './rekapKoranStorage';
import {
  canonicalizeSchoolName,
  normalizeSchoolKey,
  sortByCanonicalSchool,
} from './schoolMasterSync';
import { normalizeRapatItem } from './storage';
import { getSupabaseClient, isSupabaseConfigured } from './supabaseClient';
import {
  extractSupabaseErrorDetails,
  translateSupabaseAuthError,
} from './supabaseSync';
import {
  enqueueOfflineRequest,
  isLikelyNetworkError,
  isOfflineQueuedRequestId,
  listOfflineRequests,
  removeOfflineRequest,
  type QueuedSchoolRequest,
} from './offlineSyncQueue';

export type CloudAccessRole = 'admin' | 'operator' | 'unassigned';

export interface CloudAccountResolution {
  role: CloudAccessRole;
  email: string;
  assignedSchool: string;
  schoolKey: string;
  npsn: string;
  isActive: boolean;
  schemaMissing?: boolean;
}

export interface CloudSchoolAccountRow {
  email: string;
  userId: string | null;
  role: 'admin' | 'operator';
  schoolKey: string;
  assignedSchool: string;
  npsn: string;
  isActive: boolean;
  passwordInitializedAt: string | null;
  passwordUpdatedAt: string | null;
  passwordResetRequestedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export type ApprovalEntityType =
  | 'profil_sekolah'
  | 'profil_guru'
  | 'profil_tendik'
  | 'daftar1_siswa'
  | 'daftar1_guru'
  | 'daftar1_tendik';

export type ApprovalActionType = 'create' | 'update' | 'delete';
export type ApprovalStatus = 'pending' | 'approved' | 'rejected';

export interface SchoolChangeRequestRow {
  id: string;
  schoolKey: string;
  schoolName: string;
  entityType: ApprovalEntityType;
  action: ApprovalActionType;
  recordId: string;
  targetLabel: string;
  beforeData: Record<string, unknown> | null;
  afterData: Record<string, unknown> | null;
  status: ApprovalStatus;
  requestedByUserId: string | null;
  requestedByEmail: string;
  reviewedByUserId: string | null;
  reviewedByEmail: string;
  reviewNote: string;
  createdAt: string;
  reviewedAt: string | null;
}

const PRIMARY_ADMIN_BOOTSTRAP_EMAIL = 'ropidinnugraha@gmail.com';

function isSchemaFunctionOrTableMissing(err: unknown): boolean {
  const { rawMessage, code } = extractSupabaseErrorDetails(err);
  const lower = rawMessage.toLowerCase();
  return (
    code === 'PGRST202' ||
    code === 'PGRST205' ||
    code === '42P01' ||
    code === '42883' ||
    code === '42702' ||
    lower.includes('could not find the function') ||
    lower.includes('could not find the table') ||
    lower.includes('is ambiguous') ||
    (lower.includes('relation') && lower.includes('does not exist'))
  );
}

function mapCloudSchoolAccountRow(row: Record<string, unknown>): CloudSchoolAccountRow {
  return {
    email: String(row.email ?? '').trim().toLowerCase(),
    userId: typeof row.user_id === 'string' && row.user_id ? row.user_id : null,
    role: row.role === 'admin' ? 'admin' : 'operator',
    schoolKey: String(row.school_key ?? ''),
    assignedSchool: String(row.assigned_school ?? ''),
    npsn: String(row.npsn ?? ''),
    isActive: row.is_active !== false,
    passwordInitializedAt:
      typeof row.password_initialized_at === 'string'
        ? row.password_initialized_at
        : null,
    passwordUpdatedAt:
      typeof row.password_updated_at === 'string' ? row.password_updated_at : null,
    passwordResetRequestedAt:
      typeof row.password_reset_requested_at === 'string'
        ? row.password_reset_requested_at
        : null,
    createdAt: typeof row.created_at === 'string' ? row.created_at : '',
    updatedAt: typeof row.updated_at === 'string' ? row.updated_at : '',
  };
}

function mapChangeRequestRow(row: Record<string, unknown>): SchoolChangeRequestRow {
  const rawEntity = String(row.entity_type ?? '');
  const entityType: ApprovalEntityType =
    rawEntity === 'profil_guru' ||
    rawEntity === 'profil_tendik' ||
    rawEntity === 'daftar1_siswa' ||
    rawEntity === 'daftar1_guru' ||
    rawEntity === 'daftar1_tendik'
      ? rawEntity
      : 'profil_sekolah';
  const action =
    row.action === 'update' || row.action === 'delete' ? row.action : 'create';
  const status =
    row.status === 'approved' || row.status === 'rejected' ? row.status : 'pending';

  return {
    id: String(row.id ?? ''),
    schoolKey: String(row.school_key ?? ''),
    schoolName: String(row.school_name ?? ''),
    entityType,
    action,
    recordId: String(row.record_id ?? ''),
    targetLabel: String(row.target_label ?? ''),
    beforeData:
      row.before_data && typeof row.before_data === 'object'
        ? (row.before_data as Record<string, unknown>)
        : null,
    afterData:
      row.after_data && typeof row.after_data === 'object'
        ? (row.after_data as Record<string, unknown>)
        : null,
    status,
    requestedByUserId:
      typeof row.requested_by_user_id === 'string' ? row.requested_by_user_id : null,
    requestedByEmail: String(row.requested_by_email ?? ''),
    reviewedByUserId:
      typeof row.reviewed_by_user_id === 'string' ? row.reviewed_by_user_id : null,
    reviewedByEmail: String(row.reviewed_by_email ?? ''),
    reviewNote: String(row.review_note ?? ''),
    createdAt: typeof row.created_at === 'string' ? row.created_at : new Date().toISOString(),
    reviewedAt: typeof row.reviewed_at === 'string' ? row.reviewed_at : null,
  };
}

export async function resolveCloudAccountAccess(
  fallbackEmail?: string
): Promise<CloudAccountResolution> {
  const client = getSupabaseClient();
  const cleanFallback = (fallbackEmail ?? '').trim().toLowerCase();

  if (!client || !isSupabaseConfigured()) {
    return {
      role: 'unassigned',
      email: cleanFallback,
      assignedSchool: '',
      schoolKey: '',
      npsn: '',
      isActive: false,
    };
  }

  const { data: sessionData } = await client.auth.getSession();
  const activeEmail =
    sessionData.session?.user?.email?.trim().toLowerCase() || cleanFallback;

  const { data, error } = await client.rpc('claim_cloud_school_account');
  if (error) {
    if (isSchemaFunctionOrTableMissing(error)) {
      const isBootstrapAdmin = activeEmail === PRIMARY_ADMIN_BOOTSTRAP_EMAIL;
      return {
        role: isBootstrapAdmin ? 'admin' : 'unassigned',
        email: activeEmail,
        assignedSchool: isBootstrapAdmin ? 'Admin Utama Kecamatan' : '',
        schoolKey: '',
        npsn: '',
        isActive: isBootstrapAdmin,
        schemaMissing: true,
      };
    }
    throw new Error(translateSupabaseAuthError(error));
  }

  const firstRow = Array.isArray(data)
    ? (data[0] as Record<string, unknown> | undefined)
    : (data as Record<string, unknown> | null);

  if (!firstRow) {
    return {
      role: 'unassigned',
      email: activeEmail,
      assignedSchool: '',
      schoolKey: '',
      npsn: '',
      isActive: false,
    };
  }

  const rawRole = String(firstRow.role ?? 'unassigned');
  const role: CloudAccessRole =
    rawRole === 'admin'
      ? 'admin'
      : rawRole === 'operator'
        ? 'operator'
        : 'unassigned';

  return {
    role,
    email: String(firstRow.email ?? activeEmail).trim().toLowerCase(),
    assignedSchool: String(firstRow.assigned_school ?? ''),
    schoolKey: String(firstRow.school_key ?? ''),
    npsn: String(firstRow.npsn ?? ''),
    isActive: firstRow.is_active === true,
  };
}

export async function listCloudSchoolAccounts(): Promise<CloudSchoolAccountRow[]> {
  const client = getSupabaseClient();
  if (!client || !isSupabaseConfigured()) return [];

  const { data, error } = await client
    .from('cloud_school_accounts')
    .select(
      'email, user_id, role, school_key, assigned_school, npsn, is_active, password_initialized_at, password_updated_at, password_reset_requested_at, created_at, updated_at'
    )
    .order('role', { ascending: true })
    .order('assigned_school', { ascending: true });

  if (error) {
    throw new Error(translateSupabaseAuthError(error));
  }

  return (data ?? []).map((row) =>
    mapCloudSchoolAccountRow(row as Record<string, unknown>)
  );
}

export async function upsertCloudSchoolAccount(params: {
  email: string;
  assignedSchool: string;
  npsn?: string;
  isActive?: boolean;
  role?: 'admin' | 'operator';
}): Promise<CloudSchoolAccountRow> {
  const client = getSupabaseClient();
  if (!client || !isSupabaseConfigured()) {
    throw new Error('Konfigurasi Supabase belum tersedia.');
  }

  const cleanEmail = params.email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('Format alamat email sekolah tidak valid.');
  }

  const role = params.role ?? 'operator';
  const cleanSchool =
    role === 'admin'
      ? params.assignedSchool.trim() || 'Admin Utama Kecamatan'
      : canonicalizeSchoolName(params.assignedSchool);
  const schoolKey = role === 'admin' ? '' : normalizeSchoolKey(cleanSchool);

  if (role === 'operator' && !schoolKey) {
    throw new Error('Nama sekolah wajib dipilih untuk akun operator sekolah.');
  }

  const { data, error } = await client
    .from('cloud_school_accounts')
    .upsert(
      {
        email: cleanEmail,
        role,
        school_key: schoolKey,
        assigned_school: cleanSchool,
        npsn: (params.npsn ?? '').trim(),
        is_active: params.isActive !== false,
      },
      { onConflict: 'email' }
    )
    .select(
      'email, user_id, role, school_key, assigned_school, npsn, is_active, password_initialized_at, password_updated_at, password_reset_requested_at, created_at, updated_at'
    )
    .single();

  if (error || !data) {
    throw new Error(translateSupabaseAuthError(error));
  }

  return mapCloudSchoolAccountRow(data as Record<string, unknown>);
}

export async function recordCloudPasswordResetRequest(
  email: string
): Promise<CloudSchoolAccountRow | null> {
  const client = getSupabaseClient();
  if (!client || !isSupabaseConfigured()) return null;
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail) return null;

  const { data, error } = await client
    .from('cloud_school_accounts')
    .update({ password_reset_requested_at: new Date().toISOString() })
    .eq('email', cleanEmail)
    .select(
      'email, user_id, role, school_key, assigned_school, npsn, is_active, password_initialized_at, password_updated_at, password_reset_requested_at, created_at, updated_at'
    )
    .maybeSingle();

  if (error || !data) return null;
  return mapCloudSchoolAccountRow(data as Record<string, unknown>);
}

export async function markCloudPasswordUpdated(): Promise<void> {
  const client = getSupabaseClient();
  if (!client || !isSupabaseConfigured()) return;
  await client.rpc('mark_cloud_password_updated').then(() => undefined, () => undefined);
}

export async function deleteCloudSchoolAccount(email: string): Promise<void> {
  const client = getSupabaseClient();
  if (!client || !isSupabaseConfigured()) {
    throw new Error('Konfigurasi Supabase belum tersedia.');
  }
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail) return;

  const { error } = await client
    .from('cloud_school_accounts')
    .delete()
    .eq('email', cleanEmail);

  if (error) {
    throw new Error(translateSupabaseAuthError(error));
  }
}

export async function fetchCloudKepegawaianData(): Promise<{
  profilSekolahList: ProfilSekolahItem[];
  profilGuruList: ProfilGuruItem[];
  profilTendikList: ProfilTendikItem[];
}> {
  const client = getSupabaseClient();
  if (!client || !isSupabaseConfigured()) {
    return {
      profilSekolahList: [],
      profilGuruList: [],
      profilTendikList: [],
    };
  }

  const [skRes, grRes, tdRes] = await Promise.all([
    client.from('cloud_profil_sekolah').select('id, school_key, nama_sekolah, payload'),
    client.from('cloud_profil_guru').select('id, school_key, asal_sekolah, payload'),
    client.from('cloud_profil_tendik').select('id, school_key, asal_sekolah, payload'),
  ]);

  if (skRes.error) throw new Error(translateSupabaseAuthError(skRes.error));
  if (grRes.error) throw new Error(translateSupabaseAuthError(grRes.error));
  if (tdRes.error) throw new Error(translateSupabaseAuthError(tdRes.error));

  const profilSekolahList = sortByCanonicalSchool(
    (skRes.data ?? []).map((row) => {
      const payload = (row.payload ?? {}) as Partial<ProfilSekolahItem>;
      const nama = canonicalizeSchoolName(
        payload.namaSekolah || String(row.nama_sekolah ?? '')
      );
      return {
        ...payload,
        id: String(row.id),
        namaSekolah: nama,
      } as ProfilSekolahItem;
    }),
    (item) => item.namaSekolah
  );

  const profilGuruList = (grRes.data ?? []).map((row) => {
    const payload = (row.payload ?? {}) as Partial<ProfilGuruItem>;
    const asal = canonicalizeSchoolName(
      payload.asalSekolah || String(row.asal_sekolah ?? '')
    );
    return {
      ...payload,
      id: String(row.id),
      asalSekolah: asal || undefined,
    } as ProfilGuruItem;
  });

  const profilTendikList = (tdRes.data ?? []).map((row) => {
    const payload = (row.payload ?? {}) as Partial<ProfilTendikItem>;
    const asal = canonicalizeSchoolName(
      payload.asalSekolah || String(row.asal_sekolah ?? '')
    );
    return {
      ...payload,
      id: String(row.id),
      asalSekolah: asal || undefined,
    } as ProfilTendikItem;
  });

  return {
    profilSekolahList,
    profilGuruList,
    profilTendikList,
  };
}

type CloudMirrorTableName =
  | 'cloud_profil_sekolah'
  | 'cloud_profil_guru'
  | 'cloud_profil_tendik'
  | 'cloud_daftar1_siswa'
  | 'cloud_daftar1_guru'
  | 'cloud_daftar1_tendik'
  | 'cloud_rapat'
  | 'cloud_rekap_pembayaran_sekolah';

export async function fetchCloudDaftar1Data(): Promise<{
  daftar1Siswa: Daftar1SiswaItem[];
  daftar1Guru: Daftar1GuruItem[];
  daftar1Tendik: Daftar1Item[];
  schemaMissing?: boolean;
}> {
  const client = getSupabaseClient();
  if (!client || !isSupabaseConfigured()) {
    return {
      daftar1Siswa: [],
      daftar1Guru: [],
      daftar1Tendik: [],
    };
  }

  const [sRes, gRes, tRes] = await Promise.all([
    client.from('cloud_daftar1_siswa').select('id, school_key, nama_sekolah, payload'),
    client.from('cloud_daftar1_guru').select('id, school_key, nama_sekolah, payload'),
    client.from('cloud_daftar1_tendik').select('id, school_key, nama_sekolah, payload'),
  ]);

  const anyMissing =
    (sRes.error && isSchemaFunctionOrTableMissing(sRes.error)) ||
    (gRes.error && isSchemaFunctionOrTableMissing(gRes.error)) ||
    (tRes.error && isSchemaFunctionOrTableMissing(tRes.error));

  if (anyMissing) {
    return {
      daftar1Siswa: [],
      daftar1Guru: [],
      daftar1Tendik: [],
      schemaMissing: true,
    };
  }

  if (sRes.error) throw new Error(translateSupabaseAuthError(sRes.error));
  if (gRes.error) throw new Error(translateSupabaseAuthError(gRes.error));
  if (tRes.error) throw new Error(translateSupabaseAuthError(tRes.error));

  const daftar1Siswa = sortByCanonicalSchool(
    (sRes.data ?? []).map((row) => {
      const payload = (row.payload ?? {}) as Partial<Daftar1SiswaItem>;
      const nama = canonicalizeSchoolName(
        payload.namaSekolah || String(row.nama_sekolah ?? '')
      );
      return {
        ...payload,
        id: String(row.id),
        namaSekolah: nama,
      } as Daftar1SiswaItem;
    }),
    (item) => item.namaSekolah
  );

  const daftar1Guru = sortByCanonicalSchool(
    (gRes.data ?? []).map((row) => {
      const payload = (row.payload ?? {}) as Partial<Daftar1GuruItem>;
      const nama = canonicalizeSchoolName(
        payload.namaSekolah || String(row.nama_sekolah ?? '')
      );
      return {
        ...payload,
        id: String(row.id),
        namaSekolah: nama,
      } as Daftar1GuruItem;
    }),
    (item) => item.namaSekolah
  );

  const daftar1Tendik = sortByCanonicalSchool(
    (tRes.data ?? []).map((row) => {
      const payload = (row.payload ?? {}) as Partial<Daftar1Item>;
      const nama = canonicalizeSchoolName(
        payload.namaSekolah || String(row.nama_sekolah ?? '')
      );
      return {
        ...payload,
        id: String(row.id),
        namaSekolah: nama,
      } as Daftar1Item;
    }),
    (item) => item.namaSekolah
  );

  return {
    daftar1Siswa,
    daftar1Guru,
    daftar1Tendik,
  };
}

async function syncCloudTableMirror(
  table: CloudMirrorTableName,
  rows: Array<Record<string, unknown>>
): Promise<void> {
  const client = getSupabaseClient();
  if (!client || !isSupabaseConfigured()) return;

  const { data: existingRows, error: selectErr } = await client
    .from(table)
    .select('id');
  if (selectErr) {
    throw new Error(translateSupabaseAuthError(selectErr));
  }

  const keepIds = new Set(rows.map((r) => String(r.id)));
  const staleIds = (existingRows ?? [])
    .map((r) => String(r.id))
    .filter((id) => id && !keepIds.has(id));

  if (staleIds.length > 0) {
    const CHUNK = 150;
    for (let i = 0; i < staleIds.length; i += CHUNK) {
      const batch = staleIds.slice(i, i + CHUNK);
      const { error: delErr } = await client.from(table).delete().in('id', batch);
      if (delErr) {
        throw new Error(translateSupabaseAuthError(delErr));
      }
    }
  }

  if (rows.length > 0) {
    const CHUNK = 150;
    for (let i = 0; i < rows.length; i += CHUNK) {
      const batch = rows.slice(i, i + CHUNK);
      const { error: upsertErr } = await client
        .from(table)
        .upsert(batch, { onConflict: 'id' });
      if (upsertErr) {
        throw new Error(translateSupabaseAuthError(upsertErr));
      }
    }
  }
}

export async function syncAdminKepegawaianToCloud(params: {
  profilSekolahList: ProfilSekolahItem[];
  profilGuruList: ProfilGuruItem[];
  profilTendikList: ProfilTendikItem[];
}): Promise<{ sekolahCount: number; guruCount: number; tendikCount: number }> {
  const client = getSupabaseClient();
  if (!client || !isSupabaseConfigured()) {
    throw new Error('Konfigurasi Supabase belum tersedia.');
  }

  const { data: sessionData } = await client.auth.getSession();
  const uid = sessionData.session?.user?.id ?? null;
  if (!uid) {
    throw new Error('Sesi login Cloud Admin belum aktif.');
  }

  const skRows = params.profilSekolahList.map((item) => {
    const cleanName = canonicalizeSchoolName(item.namaSekolah);
    return {
      id: item.id,
      school_key: normalizeSchoolKey(cleanName),
      nama_sekolah: cleanName,
      payload: { ...item, namaSekolah: cleanName },
      updated_by: uid,
    };
  });

  const grRows = params.profilGuruList.map((item) => {
    const cleanAsal = canonicalizeSchoolName(item.asalSekolah ?? '');
    return {
      id: item.id,
      school_key: normalizeSchoolKey(cleanAsal),
      asal_sekolah: cleanAsal,
      payload: { ...item, asalSekolah: cleanAsal || undefined },
      updated_by: uid,
    };
  });

  const tdRows = params.profilTendikList.map((item) => {
    const cleanAsal = canonicalizeSchoolName(item.asalSekolah ?? '');
    return {
      id: item.id,
      school_key: normalizeSchoolKey(cleanAsal),
      asal_sekolah: cleanAsal,
      payload: { ...item, asalSekolah: cleanAsal || undefined },
      updated_by: uid,
    };
  });

  await Promise.all([
    syncCloudTableMirror('cloud_profil_sekolah', skRows),
    syncCloudTableMirror('cloud_profil_guru', grRows),
    syncCloudTableMirror('cloud_profil_tendik', tdRows),
  ]);

  return {
    sekolahCount: skRows.length,
    guruCount: grRows.length,
    tendikCount: tdRows.length,
  };
}

export async function syncAdminDaftar1ToCloud(params: {
  daftar1Siswa: Daftar1SiswaItem[];
  daftar1Guru: Daftar1GuruItem[];
  daftar1Tendik: Daftar1Item[];
}): Promise<{ siswaCount: number; guruCount: number; tendikCount: number }> {
  const client = getSupabaseClient();
  if (!client || !isSupabaseConfigured()) {
    throw new Error('Konfigurasi Supabase belum tersedia.');
  }

  const { data: sessionData } = await client.auth.getSession();
  const uid = sessionData.session?.user?.id ?? null;
  if (!uid) {
    throw new Error('Sesi login Cloud Admin belum aktif.');
  }

  const buildRows = <T extends { id: string; namaSekolah: string }>(items: T[]) =>
    items.map((item) => {
      const cleanName = canonicalizeSchoolName(item.namaSekolah);
      return {
        id: item.id,
        school_key: normalizeSchoolKey(cleanName),
        nama_sekolah: cleanName,
        payload: { ...item, namaSekolah: cleanName },
        updated_by: uid,
      };
    });

  const siswaRows = buildRows(params.daftar1Siswa);
  const guruRows = buildRows(params.daftar1Guru);
  const tendikRows = buildRows(params.daftar1Tendik);

  try {
    await Promise.all([
      syncCloudTableMirror('cloud_daftar1_siswa', siswaRows),
      syncCloudTableMirror('cloud_daftar1_guru', guruRows),
      syncCloudTableMirror('cloud_daftar1_tendik', tendikRows),
    ]);
  } catch (err) {
    if (isSchemaFunctionOrTableMissing(err)) {
      return {
        siswaCount: 0,
        guruCount: 0,
        tendikCount: 0,
      };
    }
    throw err;
  }

  return {
    siswaCount: siswaRows.length,
    guruCount: guruRows.length,
    tendikCount: tendikRows.length,
  };
}

export async function fetchCloudRapatData(): Promise<{
  rapatList: RapatItem[];
  schemaMissing?: boolean;
}> {
  const client = getSupabaseClient();
  if (!client || !isSupabaseConfigured()) {
    return { rapatList: [] };
  }

  const { data, error } = await client
    .from('cloud_rapat')
    .select('id, school_key, school_name, payload');

  if (error) {
    if (isSchemaFunctionOrTableMissing(error)) {
      return { rapatList: [], schemaMissing: true };
    }
    throw new Error(translateSupabaseAuthError(error));
  }

  const rapatList: RapatItem[] = [];
  for (const row of data ?? []) {
    const rawPayload =
      row.payload && typeof row.payload === 'object'
        ? (row.payload as Record<string, unknown>)
        : {};
    const normalized = normalizeRapatItem({
      ...rawPayload,
      id: String(row.id ?? rawPayload.id ?? ''),
      schoolName:
        typeof rawPayload.schoolName === 'string' && rawPayload.schoolName.trim()
          ? rawPayload.schoolName
          : typeof row.school_name === 'string' && row.school_name.trim()
            ? row.school_name
            : undefined,
    });
    if (normalized) {
      rapatList.push(normalized);
    }
  }

  rapatList.sort(
    (a, b) =>
      b.tanggal.localeCompare(a.tanggal) ||
      b.waktuMulai.localeCompare(a.waktuMulai)
  );

  return { rapatList };
}

export async function syncAdminRapatToCloud(
  rapatList: RapatItem[]
): Promise<{ rapatCount: number; schemaMissing?: boolean }> {
  const client = getSupabaseClient();
  if (!client || !isSupabaseConfigured()) {
    return { rapatCount: 0 };
  }

  const { data: sessionData } = await client.auth.getSession();
  const uid = sessionData.session?.user?.id ?? null;
  if (!uid) {
    return { rapatCount: 0 };
  }

  const rows = rapatList
    .filter((item) => Boolean(item && item.id?.trim()))
    .map((item) => {
      const cleanSchool = canonicalizeSchoolName(item.schoolName ?? '');
      return {
        id: item.id.trim(),
        school_key: cleanSchool ? normalizeSchoolKey(cleanSchool) : '',
        school_name: cleanSchool,
        payload: {
          ...item,
          ...(cleanSchool ? { schoolName: cleanSchool } : { schoolName: undefined }),
        },
        updated_by: uid,
      };
    });

  try {
    await syncCloudTableMirror('cloud_rapat', rows);
  } catch (err) {
    if (isSchemaFunctionOrTableMissing(err)) {
      return { rapatCount: 0, schemaMissing: true };
    }
    throw err;
  }

  return { rapatCount: rows.length };
}

export async function fetchCloudSchoolPaymentRecords(): Promise<{
  records: SchoolPaymentRecord[];
  schemaMissing?: boolean;
}> {
  const client = getSupabaseClient();
  if (!client || !isSupabaseConfigured()) {
    return { records: [] };
  }

  const { data, error } = await client
    .from('cloud_rekap_pembayaran_sekolah')
    .select('id, tahun, school_key, nama_sekolah, payload');

  if (error) {
    if (isSchemaFunctionOrTableMissing(error)) {
      return { records: [], schemaMissing: true };
    }
    throw new Error(translateSupabaseAuthError(error));
  }

  const records: SchoolPaymentRecord[] = [];
  for (const row of data ?? []) {
    const rawPayload =
      row.payload && typeof row.payload === 'object'
        ? (row.payload as Partial<SchoolPaymentRecord>)
        : {};
    const tahun = Number(rawPayload.tahun ?? row.tahun ?? 0);
    const namaSekolah = canonicalizeSchoolName(
      String(rawPayload.namaSekolah || row.nama_sekolah || '')
    );
    const schoolKey = normalizeSchoolKey(
      String(rawPayload.schoolKey || row.school_key || namaSekolah)
    );
    if (!Number.isFinite(tahun) || tahun <= 0 || !namaSekolah || !schoolKey) continue;

    records.push({
      tahun,
      schoolKey,
      namaSekolah,
      tarifBulanan: Math.max(0, Math.round(Number(rawPayload.tarifBulanan) || 0)),
      bulan: {
        ...createEmptyMonthlyAmounts(),
        ...(rawPayload.bulan && typeof rawPayload.bulan === 'object'
          ? rawPayload.bulan
          : {}),
      },
      keterangan: typeof rawPayload.keterangan === 'string' ? rawPayload.keterangan : '',
      transactions: Array.isArray(rawPayload.transactions) ? rawPayload.transactions : [],
    });
  }

  records.sort((a, b) => b.tahun - a.tahun || a.namaSekolah.localeCompare(b.namaSekolah));
  return { records };
}

export async function syncAdminSchoolPaymentsToCloud(
  states: RekapKoranState[]
): Promise<{ recordCount: number; schemaMissing?: boolean }> {
  const client = getSupabaseClient();
  if (!client || !isSupabaseConfigured()) {
    return { recordCount: 0 };
  }

  const { data: sessionData } = await client.auth.getSession();
  const uid = sessionData.session?.user?.id ?? null;
  if (!uid) {
    return { recordCount: 0 };
  }

  const rows: Array<Record<string, unknown>> = [];
  for (const state of states) {
    const recs = buildSchoolPaymentRecordsFromRekapState(state);
    for (const rec of recs) {
      rows.push({
        id: `${rec.tahun}::${rec.schoolKey}`,
        tahun: rec.tahun,
        school_key: rec.schoolKey,
        nama_sekolah: rec.namaSekolah,
        payload: rec,
        updated_by: uid,
      });
    }
  }

  try {
    await syncCloudTableMirror('cloud_rekap_pembayaran_sekolah', rows);
  } catch (err) {
    if (isSchemaFunctionOrTableMissing(err)) {
      return { recordCount: 0, schemaMissing: true };
    }
    throw err;
  }

  return { recordCount: rows.length };
}

function queuedRequestToRow(item: QueuedSchoolRequest): SchoolChangeRequestRow {
  return {
    id: item.queueId,
    schoolKey: item.schoolKey,
    schoolName: item.schoolName,
    entityType: item.entityType,
    action: item.action,
    recordId: item.recordId,
    targetLabel: item.targetLabel,
    beforeData: item.beforeData,
    afterData: item.afterData,
    status: 'pending',
    requestedByUserId: item.userId,
    requestedByEmail: item.email,
    reviewedByUserId: null,
    reviewedByEmail: '',
    reviewNote: 'Tersimpan offline — menunggu koneksi internet untuk dikirim.',
    createdAt: item.queuedAt,
    reviewedAt: null,
  };
}

export async function fetchSchoolChangeRequests(): Promise<SchoolChangeRequestRow[]> {
  const client = getSupabaseClient();
  if (!client || !isSupabaseConfigured()) return [];

  const { data: sessionData } = await client.auth.getSession();
  const userId = sessionData.session?.user?.id ?? null;
  const offlineRows = userId ? listOfflineRequests(userId).map(queuedRequestToRow) : [];

  const { data, error } = await client
    .from('school_change_requests')
    .select(
      'id, school_key, school_name, entity_type, action, record_id, target_label, before_data, after_data, status, requested_by_user_id, requested_by_email, reviewed_by_user_id, reviewed_by_email, review_note, created_at, reviewed_at'
    )
    .order('created_at', { ascending: false })
    .limit(500);

  if (error) {
    throw new Error(translateSupabaseAuthError(error));
  }

  const remoteRows = (data ?? []).map((row) =>
    mapChangeRequestRow(row as Record<string, unknown>)
  );

  return [...offlineRows, ...remoteRows];
}

export async function submitSchoolChangeRequest(params: {
  schoolName: string;
  entityType: ApprovalEntityType;
  action: ApprovalActionType;
  recordId: string;
  targetLabel: string;
  beforeData: Record<string, unknown> | null;
  afterData: Record<string, unknown> | null;
}): Promise<SchoolChangeRequestRow> {
  const client = getSupabaseClient();
  if (!client || !isSupabaseConfigured()) {
    throw new Error('Konfigurasi Supabase belum tersedia.');
  }

  const { data: sessionData } = await client.auth.getSession();
  const user = sessionData.session?.user;
  if (!user) {
    throw new Error('Sesi login Cloud telah berakhir. Silakan login kembali.');
  }

  const cleanSchoolName = canonicalizeSchoolName(params.schoolName);
  const schoolKey = normalizeSchoolKey(cleanSchoolName);
  if (!schoolKey) {
    throw new Error('Identitas sekolah tidak ditemukan pada akun Anda.');
  }

  const cleanTargetLabel = params.targetLabel.trim().slice(0, 180);
  const cleanEmail = (user.email ?? '').trim().toLowerCase();

  const enqueueAndReturn = (): SchoolChangeRequestRow => {
    const queued = enqueueOfflineRequest(user.id, {
      email: cleanEmail,
      schoolKey,
      schoolName: cleanSchoolName,
      entityType: params.entityType,
      action: params.action,
      recordId: params.recordId,
      targetLabel: cleanTargetLabel,
      beforeData: params.beforeData,
      afterData: params.afterData,
    });
    return queuedRequestToRow(queued);
  };

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return enqueueAndReturn();
  }

  try {
    const { data, error } = await client
      .from('school_change_requests')
      .insert({
        school_key: schoolKey,
        school_name: cleanSchoolName,
        entity_type: params.entityType,
        action: params.action,
        record_id: params.recordId,
        target_label: cleanTargetLabel,
        before_data: params.beforeData,
        after_data: params.afterData,
        status: 'pending',
        requested_by_user_id: user.id,
        requested_by_email: cleanEmail,
      })
      .select(
        'id, school_key, school_name, entity_type, action, record_id, target_label, before_data, after_data, status, requested_by_user_id, requested_by_email, reviewed_by_user_id, reviewed_by_email, review_note, created_at, reviewed_at'
      )
      .single();

    if (error || !data) {
      if (isLikelyNetworkError(error)) {
        return enqueueAndReturn();
      }
      throw new Error(translateSupabaseAuthError(error));
    }

    return mapChangeRequestRow(data as Record<string, unknown>);
  } catch (err) {
    if (isLikelyNetworkError(err)) {
      return enqueueAndReturn();
    }
    throw err;
  }
}

export async function flushOfflineSchoolRequests(userId: string): Promise<{
  synced: number;
  failed: number;
  syncedRows: SchoolChangeRequestRow[];
  lastError: string | null;
}> {
  const queued = listOfflineRequests(userId);
  if (queued.length === 0) {
    return { synced: 0, failed: 0, syncedRows: [], lastError: null };
  }

  const client = getSupabaseClient();
  if (!client || !isSupabaseConfigured()) {
    return {
      synced: 0,
      failed: queued.length,
      syncedRows: [],
      lastError: 'Konfigurasi server belum tersedia.',
    };
  }

  const { data: sessionData } = await client.auth.getSession();
  const user = sessionData.session?.user;
  if (!user) {
    return {
      synced: 0,
      failed: queued.length,
      syncedRows: [],
      lastError: 'Sesi login telah berakhir. Silakan login kembali.',
    };
  }

  // Send oldest first so edits remain ordered chronologically
  const fifo = [...queued].reverse();
  let synced = 0;
  let failed = 0;
  let lastError: string | null = null;
  const syncedRows: SchoolChangeRequestRow[] = [];

  for (const item of fifo) {
    try {
      const { data, error } = await client
        .from('school_change_requests')
        .insert({
          school_key: item.schoolKey,
          school_name: item.schoolName,
          entity_type: item.entityType,
          action: item.action,
          record_id: item.recordId,
          target_label: item.targetLabel,
          before_data: item.beforeData,
          after_data: item.afterData,
          status: 'pending',
          requested_by_user_id: user.id,
          requested_by_email: (user.email ?? item.email ?? '').trim().toLowerCase(),
        })
        .select(
          'id, school_key, school_name, entity_type, action, record_id, target_label, before_data, after_data, status, requested_by_user_id, requested_by_email, reviewed_by_user_id, reviewed_by_email, review_note, created_at, reviewed_at'
        )
        .single();

      if (error || !data) {
        failed++;
        lastError = translateSupabaseAuthError(error);
        if (isLikelyNetworkError(error)) {
          // Stop early if connection dropped again; keep remaining queued
          failed += fifo.length - (synced + failed);
          break;
        }
        continue;
      }

      removeOfflineRequest(userId, item.queueId);
      syncedRows.push(mapChangeRequestRow(data as Record<string, unknown>));
      synced++;
    } catch (err) {
      failed++;
      lastError =
        err instanceof Error ? err.message : 'Gagal mengirim pengajuan ke server.';
      if (isLikelyNetworkError(err)) {
        failed += fifo.length - (synced + failed);
        break;
      }
    }
  }

  return { synced, failed, syncedRows, lastError };
}

export async function cancelPendingSchoolChangeRequest(requestId: string): Promise<void> {
  const client = getSupabaseClient();
  if (isOfflineQueuedRequestId(requestId)) {
    const userId = client
      ? (await client.auth.getSession()).data.session?.user?.id ?? null
      : null;
    if (userId) {
      removeOfflineRequest(userId, requestId);
    }
    return;
  }
  if (!client || !isSupabaseConfigured()) {
    throw new Error('Konfigurasi Supabase belum tersedia.');
  }
  const { error } = await client
    .from('school_change_requests')
    .delete()
    .eq('id', requestId)
    .eq('status', 'pending');

  if (error) {
    throw new Error(translateSupabaseAuthError(error));
  }
}

export async function reviewSchoolChangeRequest(
  requestId: string,
  decision: 'approved' | 'rejected',
  reviewNote = ''
): Promise<SchoolChangeRequestRow> {
  const client = getSupabaseClient();
  if (!client || !isSupabaseConfigured()) {
    throw new Error('Konfigurasi Supabase belum tersedia.');
  }

  const { data, error } = await client.rpc('review_school_change_request', {
    p_request_id: requestId,
    p_decision: decision,
    p_review_note: reviewNote.trim(),
  });

  if (error || !data) {
    throw new Error(translateSupabaseAuthError(error));
  }

  const row = Array.isArray(data)
    ? (data[0] as Record<string, unknown> | undefined)
    : (data as Record<string, unknown>);

  if (!row) {
    throw new Error('Hasil peninjauan tidak ditemukan.');
  }

  return mapChangeRequestRow(row);
}

export async function reviewSchoolChangeRequestsBatch(
  requestIds: string[],
  decision: 'approved' | 'rejected',
  reviewNote = ''
): Promise<{
  updated: SchoolChangeRequestRow[];
  failures: Array<{ id: string; message: string }>;
}> {
  const uniqueIds = Array.from(new Set(requestIds.filter(Boolean)));
  const updated: SchoolChangeRequestRow[] = [];
  const failures: Array<{ id: string; message: string }> = [];

  for (const id of uniqueIds) {
    try {
      const row = await reviewSchoolChangeRequest(id, decision, reviewNote);
      updated.push(row);
    } catch (err) {
      failures.push({
        id,
        message:
          err instanceof Error ? err.message : 'Gagal memproses pengajuan.',
      });
    }
  }

  return { updated, failures };
}

export function subscribeCloudKepegawaianRealtime(
  channelSuffix: string,
  onChange: () => void
): () => void {
  const client = getSupabaseClient();
  if (!client || !isSupabaseConfigured()) return () => undefined;

  const channel = client
    .channel(`cloud-kepegawaian-${channelSuffix}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'cloud_profil_sekolah' },
      () => onChange()
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'cloud_profil_guru' },
      () => onChange()
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'cloud_profil_tendik' },
      () => onChange()
    )
    .subscribe();

  return () => {
    void client.removeChannel(channel);
  };
}

export function subscribeCloudDaftar1Realtime(
  channelSuffix: string,
  onChange: () => void
): () => void {
  const client = getSupabaseClient();
  if (!client || !isSupabaseConfigured()) return () => undefined;

  const channel = client
    .channel(`cloud-daftar1-${channelSuffix}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'cloud_daftar1_siswa' },
      () => onChange()
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'cloud_daftar1_guru' },
      () => onChange()
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'cloud_daftar1_tendik' },
      () => onChange()
    )
    .subscribe();

  return () => {
    void client.removeChannel(channel);
  };
}

export function subscribeCloudRapatRealtime(
  channelSuffix: string,
  onChange: () => void
): () => void {
  const client = getSupabaseClient();
  if (!client || !isSupabaseConfigured()) return () => undefined;

  const channel = client
    .channel(`cloud-rapat-${channelSuffix}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'cloud_rapat' },
      () => onChange()
    )
    .subscribe();

  return () => {
    void client.removeChannel(channel);
  };
}

export function subscribeCloudSchoolPaymentsRealtime(
  channelSuffix: string,
  onChange: () => void
): () => void {
  const client = getSupabaseClient();
  if (!client || !isSupabaseConfigured()) return () => undefined;

  const channel = client
    .channel(`cloud-rekap-pembayaran-${channelSuffix}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'cloud_rekap_pembayaran_sekolah' },
      () => onChange()
    )
    .subscribe();

  return () => {
    void client.removeChannel(channel);
  };
}

export function subscribeSchoolChangeRequestsRealtime(
  channelSuffix: string,
  onChange: () => void
): () => void {
  const client = getSupabaseClient();
  if (!client || !isSupabaseConfigured()) return () => undefined;

  const channel = client
    .channel(`school-requests-${channelSuffix}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'school_change_requests' },
      () => onChange()
    )
    .subscribe();

  return () => {
    void client.removeChannel(channel);
  };
}
