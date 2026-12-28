import { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  Maximize2,
  Minimize2,
  Pencil,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Trash2,
  Users,
} from 'lucide-react';
import { useDirectionalSlide } from '../hooks/useDirectionalSlide';
import { useSlidingPill } from '../hooks/useSlidingPill';
import { SlidingPillBackdrop } from './SlidingPill';
import type {
  KepegawaianStatus,
  KepegawaianTab,
  ProfilGuruItem,
  ProfilSekolahItem,
  ProfilTendikItem,
  SchoolItem,
} from '../types/finance';
import {
  calculateAsnMetrics,
  formatDurationYM,
  formatTanggalIndo,
} from '../utils/asnCalculations';
import {
  AGAMA_OPTIONS,
  JENIS_PTK_GURU_OPTIONS,
  JENIS_PTK_TENDIK_OPTIONS,
  PENDIDIKAN_GURU_OPTIONS,
  PENDIDIKAN_TENDIK_OPTIONS,
  downloadKepegawaianExcel,
  downloadKepegawaianPdf,
} from '../utils/kepegawaianHelpers';
import { DAFTAR1_SCHOOL_PRESETS } from '../utils/daftar1Template';
import { downloadExcelTemplateForTarget } from '../utils/excelImport';
import { getTodayIso } from '../utils/formatters';
import {
  canonicalizeSchoolName,
  getSchoolCanonicalRank,
  normalizeSchoolKey,
  sortByCanonicalSchool,
} from '../utils/schoolMasterSync';
import type { SchoolChangeRequestRow } from '../utils/supabaseMultiSchool';
import {
  KepegawaianDetailModal,
  type KepegawaianDetailTarget,
} from './KepegawaianDetailModal';
import { KepegawaianGuruModal } from './KepegawaianGuruModal';
import { KepegawaianSekolahModal } from './KepegawaianSekolahModal';
import { KepegawaianTendikModal } from './KepegawaianTendikModal';
import { MasaKerjaPensiunPanel } from './MasaKerjaPensiunPanel';
import { KEPEGAWAIAN_SUBMENUS } from './navItems';
import { SchoolApprovalQueuePanel } from './SchoolApprovalQueuePanel';
import {
  SchoolProfilGuruSummaryHeader,
  SchoolProfilSekolahCardPanel,
  SchoolProfilTendikSummaryHeader,
} from './SchoolKepegawaianSummaryPanel';
import { TopScrollArea } from './TopScrollArea';



interface KepegawaianViewProps {
  activeTab: KepegawaianTab;
  onTabChange?: (tab: KepegawaianTab) => void;
  assignedSchool?: string | null;
  schools: SchoolItem[];
  profilSekolahList: ProfilSekolahItem[];
  profilGuruList: ProfilGuruItem[];
  profilTendikList: ProfilTendikItem[];
  onSaveProfilSekolah: (
    payload: Omit<ProfilSekolahItem, 'id'>,
    editId?: string,
    extra?: { nominalKoran?: number }
  ) => void;
  onDeleteProfilSekolah: (id: string) => void;
  onLoadPresetSekolah?: () => void;
  onSaveProfilGuru: (payload: Omit<ProfilGuruItem, 'id'>, editId?: string) => void;
  onDeleteProfilGuru: (id: string) => void;
  onSaveProfilTendik: (payload: Omit<ProfilTendikItem, 'id'>, editId?: string) => void;
  onDeleteProfilTendik: (id: string) => void;
  isCloudAdmin?: boolean;
  isCloudSchoolOperator?: boolean;
  cloudApprovalRequests?: SchoolChangeRequestRow[];
  cloudApprovalLoading?: boolean;
  cloudSyncing?: boolean;
  cloudSchemaMissing?: boolean;
  onRefreshCloudApprovals?: () => void;
  onApproveSchoolChangeRequest?: (req: SchoolChangeRequestRow, note: string) => Promise<void>;
  onRejectSchoolChangeRequest?: (req: SchoolChangeRequestRow, note: string) => Promise<void>;
  onBulkReviewSchoolChangeRequests?: (
    reqs: SchoolChangeRequestRow[],
    decision: 'approved' | 'rejected',
    note: string
  ) => Promise<void>;
  onCancelSchoolChangeRequest?: (req: SchoolChangeRequestRow) => Promise<void>;
  onPublishAllToCloud?: () => Promise<void>;
  onOpenDaftar1?: (category?: 'siswa' | 'guru' | 'tendik') => void;
  onNotify: (message: string, variant?: 'success' | 'error') => void;
}



export function KepegawaianView({
  activeTab,
  onTabChange,
  assignedSchool = null,
  schools,
  profilSekolahList,
  profilGuruList,
  profilTendikList,
  onSaveProfilSekolah,
  onDeleteProfilSekolah,
  onSaveProfilGuru,
  onDeleteProfilGuru,
  onSaveProfilTendik,
  onDeleteProfilTendik,
  isCloudAdmin = false,
  isCloudSchoolOperator = false,
  cloudApprovalRequests = [],
  cloudApprovalLoading = false,
  cloudSyncing = false,
  cloudSchemaMissing = false,
  onRefreshCloudApprovals,
  onApproveSchoolChangeRequest,
  onRejectSchoolChangeRequest,
  onBulkReviewSchoolChangeRequests,
  onCancelSchoolChangeRequest,
  onPublishAllToCloud,
  onOpenDaftar1,
  onNotify,
}: KepegawaianViewProps) {
  const [isSekolahTableExpanded, setIsSekolahTableExpanded] = useState(false);
  const showApprovalTab = isCloudAdmin || isCloudSchoolOperator;
  const pendingApprovalCount = useMemo(
    () => cloudApprovalRequests.filter((r) => r.status === 'pending').length,
    [cloudApprovalRequests]
  );
  const visibleSubmenus = useMemo(
    () =>
      KEPEGAWAIAN_SUBMENUS.filter(
        (item) => showApprovalTab || item.id !== 'persetujuan-data'
      ).map((item) =>
        item.id === 'persetujuan-data' && isCloudSchoolOperator
          ? { ...item, label: 'Status Pengajuan' }
          : item
      ),
    [showApprovalTab, isCloudSchoolOperator]
  );
  // --- Detail Modal State ---
  const [detailTarget, setDetailTarget] = useState<KepegawaianDetailTarget | null>(null);

  // --- State Profil Sekolah ---
  const [sekolahModalOpen, setSekolahModalOpen] = useState(false);
  const [editingSekolahItem, setEditingSekolahItem] = useState<ProfilSekolahItem | null>(null);
  const [skSearch, setSkSearch] = useState('');
  const [skStatusFilter, setSkStatusFilter] = useState<'semua' | 'Negeri' | 'Swasta'>('semua');
  const [skGolonganFilter, setSkGolonganFilter] = useState<string>('semua');
  const [skGugusFilter, setSkGugusFilter] = useState<string>('semua');
  const [skPengawasFilter, setSkPengawasFilter] = useState<string>('semua');

  // --- State Profil Guru ---
  const [guruModalOpen, setGuruModalOpen] = useState(false);
  const [editingGuruItem, setEditingGuruItem] = useState<ProfilGuruItem | null>(null);
  const [grSearch, setGrSearch] = useState('');
  const [grSekolahFilter, setGrSekolahFilter] = useState<string>('semua');
  const [grStatusFilter, setGrStatusFilter] = useState<'semua' | KepegawaianStatus>('semua');
  const [grAgamaFilter, setGrAgamaFilter] = useState<string>('semua');
  const [grJenisPtkFilter, setGrJenisPtkFilter] = useState<string>('semua');
  const [grPendidikanFilter, setGrPendidikanFilter] = useState<string>('semua');
  const [grSertifikasiFilter, setGrSertifikasiFilter] = useState<string>('semua');

  // --- State Profil Tendik ---
  const [tendikModalOpen, setTendikModalOpen] = useState(false);
  const [editingTendikItem, setEditingTendikItem] = useState<ProfilTendikItem | null>(null);
  const [tdSearch, setTdSearch] = useState('');
  const [tdSekolahFilter, setTdSekolahFilter] = useState<string>('semua');
  const [tdStatusFilter, setTdStatusFilter] = useState<'semua' | KepegawaianStatus>('semua');
  const [tdAgamaFilter, setTdAgamaFilter] = useState<string>('semua');
  const [tdJenisPtkFilter, setTdJenisPtkFilter] = useState<string>('semua');
  const [tdPendidikanFilter, setTdPendidikanFilter] = useState<string>('semua');

  const schoolSuggestions = useMemo(() => {
    if (assignedSchool?.trim()) {
      return [canonicalizeSchoolName(assignedSchool)];
    }
    const byKey = new Map<string, string>();
    const register = (raw: string) => {
      const cleaned = canonicalizeSchoolName(raw);
      if (!cleaned) return;
      const key = normalizeSchoolKey(cleaned);
      if (!byKey.has(key)) byKey.set(key, cleaned);
    };
    for (const preset of DAFTAR1_SCHOOL_PRESETS) register(preset.namaSekolah);
    for (const ps of profilSekolahList) register(ps.namaSekolah);
    for (const s of schools) register(s.nama);
    return sortByCanonicalSchool(Array.from(byKey.values()), (nama) => nama);
  }, [assignedSchool, schools, profilSekolahList]);

  // --- Sekolah Handlers ---
  const openAddSekolahModal = () => {
    setEditingSekolahItem(null);
    setSekolahModalOpen(true);
  };

  const closeSekolahModal = () => {
    setSekolahModalOpen(false);
    setEditingSekolahItem(null);
  };

  const handleEditSekolah = (item: ProfilSekolahItem) => {
    setEditingSekolahItem(item);
    setSekolahModalOpen(true);
  };

  const availableSekolahGolongan = useMemo(() => {
    const vals = new Set<string>();
    for (const item of profilSekolahList) {
      if (item.golonganJabatan.trim()) vals.add(item.golonganJabatan.trim());
    }
    return Array.from(vals).sort((a, b) => a.localeCompare(b));
  }, [profilSekolahList]);

  const availableSekolahGugus = useMemo(() => {
    const vals = new Set<string>();
    for (const item of profilSekolahList) {
      if (item.gugus.trim()) vals.add(item.gugus.trim());
    }
    return Array.from(vals).sort((a, b) => a.localeCompare(b));
  }, [profilSekolahList]);

  const availableSekolahPengawas = useMemo(() => {
    const vals = new Set<string>();
    for (const item of profilSekolahList) {
      if (item.namaPengawas.trim()) vals.add(item.namaPengawas.trim());
    }
    return Array.from(vals).sort((a, b) => a.localeCompare(b));
  }, [profilSekolahList]);

  const skHasActiveFilter =
    skSearch.trim() !== '' ||
    skStatusFilter !== 'semua' ||
    skGolonganFilter !== 'semua' ||
    skGugusFilter !== 'semua' ||
    skPengawasFilter !== 'semua';

  const resetSekolahFilters = () => {
    setSkSearch('');
    setSkStatusFilter('semua');
    setSkGolonganFilter('semua');
    setSkGugusFilter('semua');
    setSkPengawasFilter('semua');
  };

  const filteredSekolah = useMemo(() => {
    const q = skSearch.trim().toLowerCase();
    return sortByCanonicalSchool(
      profilSekolahList.filter((item) => {
        if (skStatusFilter !== 'semua' && item.status !== skStatusFilter) return false;
        if (skGolonganFilter !== 'semua' && item.golonganJabatan.trim() !== skGolonganFilter) {
          return false;
        }
        if (skGugusFilter !== 'semua' && item.gugus.trim() !== skGugusFilter) return false;
        if (skPengawasFilter !== 'semua' && item.namaPengawas.trim() !== skPengawasFilter) {
          return false;
        }
        if (!q) return true;
        return `${item.namaSekolah} ${item.npsn} ${item.status} ${item.namaKepalaSekolah} ${item.nipKepalaSekolah} ${item.statusKepalaSekolah ?? ''} ${item.golonganJabatan} ${item.gugus} ${item.namaPengawas} ${item.nipPengawas} ${item.alamat}`
          .toLowerCase()
          .includes(q);
      }),
      (item) => item.namaSekolah
    );
  }, [
    profilSekolahList,
    skSearch,
    skStatusFilter,
    skGolonganFilter,
    skGugusFilter,
    skPengawasFilter,
  ]);

  // --- Guru Handlers ---
  const openAddGuruModal = () => {
    setEditingGuruItem(null);
    setGuruModalOpen(true);
  };

  const closeGuruModal = () => {
    setGuruModalOpen(false);
    setEditingGuruItem(null);
  };

  const handleEditGuru = (item: ProfilGuruItem) => {
    setEditingGuruItem(item);
    setGuruModalOpen(true);
  };

  const availableSertifikasiYears = useMemo(() => {
    const years = new Set<string>();
    for (const g of profilGuruList) {
      if (g.tahunSertifikasi.trim()) years.add(g.tahunSertifikasi.trim());
    }
    return Array.from(years).sort((a, b) => b.localeCompare(a));
  }, [profilGuruList]);

  const availableGuruSekolah = useMemo(() => {
    const byKey = new Map<string, string>();
    for (const g of profilGuruList) {
      const cleaned = canonicalizeSchoolName(g.asalSekolah ?? '');
      if (cleaned) {
        const key = normalizeSchoolKey(cleaned);
        if (!byKey.has(key)) byKey.set(key, cleaned);
      }
    }
    return Array.from(byKey.values()).sort((a, b) => {
      const ra = getSchoolCanonicalRank(a);
      const rb = getSchoolCanonicalRank(b);
      return ra !== rb ? ra - rb : a.localeCompare(b);
    });
  }, [profilGuruList]);

  const availableGuruAgama = useMemo(() => {
    const vals = new Set<string>(AGAMA_OPTIONS);
    for (const g of profilGuruList) {
      if (g.agama.trim()) vals.add(g.agama.trim());
    }
    return Array.from(vals);
  }, [profilGuruList]);

  const availableGuruJenisPtk = useMemo(() => {
    const vals = new Set<string>(JENIS_PTK_GURU_OPTIONS);
    for (const g of profilGuruList) {
      if (g.jenisPtk.trim()) vals.add(g.jenisPtk.trim());
    }
    return Array.from(vals);
  }, [profilGuruList]);

  const availableGuruPendidikan = useMemo(() => {
    const vals = new Set<string>(PENDIDIKAN_GURU_OPTIONS);
    for (const g of profilGuruList) {
      if (g.pendidikanTerakhir.trim()) vals.add(g.pendidikanTerakhir.trim());
    }
    return Array.from(vals);
  }, [profilGuruList]);

  const grHasActiveFilter =
    grSearch.trim() !== '' ||
    grSekolahFilter !== 'semua' ||
    grStatusFilter !== 'semua' ||
    grAgamaFilter !== 'semua' ||
    grJenisPtkFilter !== 'semua' ||
    grPendidikanFilter !== 'semua' ||
    grSertifikasiFilter !== 'semua';

  const resetGuruFilters = () => {
    setGrSearch('');
    setGrSekolahFilter('semua');
    setGrStatusFilter('semua');
    setGrAgamaFilter('semua');
    setGrJenisPtkFilter('semua');
    setGrPendidikanFilter('semua');
    setGrSertifikasiFilter('semua');
  };

  const filteredGuru = useMemo(() => {
    const q = grSearch.trim().toLowerCase();
    return profilGuruList.filter((item) => {
      if (grSekolahFilter !== 'semua') {
        if (grSekolahFilter === '__kosong__') {
          if (item.asalSekolah?.trim()) return false;
        } else if (
          normalizeSchoolKey(item.asalSekolah ?? '') !== normalizeSchoolKey(grSekolahFilter)
        ) {
          return false;
        }
      }
      if (grStatusFilter !== 'semua' && item.status !== grStatusFilter) return false;
      if (grAgamaFilter !== 'semua' && item.agama.trim() !== grAgamaFilter) return false;
      if (grJenisPtkFilter !== 'semua' && item.jenisPtk.trim() !== grJenisPtkFilter) return false;
      if (
        grPendidikanFilter !== 'semua' &&
        item.pendidikanTerakhir.trim() !== grPendidikanFilter
      ) {
        return false;
      }
      if (grSertifikasiFilter !== 'semua') {
        if (grSertifikasiFilter === 'sudah' && !item.tahunSertifikasi.trim()) return false;
        if (grSertifikasiFilter === 'belum' && item.tahunSertifikasi.trim()) return false;
        if (
          grSertifikasiFilter !== 'sudah' &&
          grSertifikasiFilter !== 'belum' &&
          item.tahunSertifikasi.trim() !== grSertifikasiFilter
        ) {
          return false;
        }
      }
      if (!q) return true;
      return `${item.nama} ${item.nip} ${item.asalSekolah ?? ''} ${item.tempatTanggalLahir} ${item.status} ${item.agama} ${item.jenisPtk} ${item.pendidikanTerakhir} ${item.tahunSertifikasi}`
        .toLowerCase()
        .includes(q);
    });
  }, [
    profilGuruList,
    grSearch,
    grSekolahFilter,
    grStatusFilter,
    grAgamaFilter,
    grJenisPtkFilter,
    grPendidikanFilter,
    grSertifikasiFilter,
  ]);

  // --- Tendik Handlers ---
  const openAddTendikModal = () => {
    setEditingTendikItem(null);
    setTendikModalOpen(true);
  };

  const closeTendikModal = () => {
    setTendikModalOpen(false);
    setEditingTendikItem(null);
  };

  const handleEditTendik = (item: ProfilTendikItem) => {
    setEditingTendikItem(item);
    setTendikModalOpen(true);
  };

  useEffect(() => {
    if (!isSekolahTableExpanded) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (isSekolahTableExpanded && !sekolahModalOpen) setIsSekolahTableExpanded(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [sekolahModalOpen, isSekolahTableExpanded]);

  const availableTendikSekolah = useMemo(() => {
    const byKey = new Map<string, string>();
    for (const t of profilTendikList) {
      const cleaned = canonicalizeSchoolName(t.asalSekolah ?? '');
      if (cleaned) {
        const key = normalizeSchoolKey(cleaned);
        if (!byKey.has(key)) byKey.set(key, cleaned);
      }
    }
    return Array.from(byKey.values()).sort((a, b) => {
      const ra = getSchoolCanonicalRank(a);
      const rb = getSchoolCanonicalRank(b);
      return ra !== rb ? ra - rb : a.localeCompare(b);
    });
  }, [profilTendikList]);

  const availableTendikAgama = useMemo(() => {
    const vals = new Set<string>(AGAMA_OPTIONS);
    for (const t of profilTendikList) {
      if (t.agama.trim()) vals.add(t.agama.trim());
    }
    return Array.from(vals);
  }, [profilTendikList]);

  const availableTendikJenisPtk = useMemo(() => {
    const vals = new Set<string>(JENIS_PTK_TENDIK_OPTIONS);
    for (const t of profilTendikList) {
      if (t.jenisPtk.trim()) vals.add(t.jenisPtk.trim());
    }
    return Array.from(vals);
  }, [profilTendikList]);

  const availableTendikPendidikan = useMemo(() => {
    const vals = new Set<string>(PENDIDIKAN_TENDIK_OPTIONS);
    for (const t of profilTendikList) {
      if (t.pendidikanTerakhir.trim()) vals.add(t.pendidikanTerakhir.trim());
    }
    return Array.from(vals);
  }, [profilTendikList]);

  const tdHasActiveFilter =
    tdSearch.trim() !== '' ||
    tdSekolahFilter !== 'semua' ||
    tdStatusFilter !== 'semua' ||
    tdAgamaFilter !== 'semua' ||
    tdJenisPtkFilter !== 'semua' ||
    tdPendidikanFilter !== 'semua';

  const resetTendikFilters = () => {
    setTdSearch('');
    setTdSekolahFilter('semua');
    setTdStatusFilter('semua');
    setTdAgamaFilter('semua');
    setTdJenisPtkFilter('semua');
    setTdPendidikanFilter('semua');
  };

  const filteredTendik = useMemo(() => {
    const q = tdSearch.trim().toLowerCase();
    return profilTendikList.filter((item) => {
      if (tdSekolahFilter !== 'semua') {
        if (tdSekolahFilter === '__kosong__') {
          if (item.asalSekolah?.trim()) return false;
        } else if (
          normalizeSchoolKey(item.asalSekolah ?? '') !== normalizeSchoolKey(tdSekolahFilter)
        ) {
          return false;
        }
      }
      if (tdStatusFilter !== 'semua' && item.status !== tdStatusFilter) return false;
      if (tdAgamaFilter !== 'semua' && item.agama.trim() !== tdAgamaFilter) return false;
      if (tdJenisPtkFilter !== 'semua' && item.jenisPtk.trim() !== tdJenisPtkFilter) return false;
      if (
        tdPendidikanFilter !== 'semua' &&
        item.pendidikanTerakhir.trim() !== tdPendidikanFilter
      ) {
        return false;
      }
      if (!q) return true;
      return `${item.nama} ${item.nip} ${item.asalSekolah ?? ''} ${item.tempatTanggalLahir} ${item.status} ${item.agama} ${item.jenisPtk} ${item.pendidikanTerakhir}`
        .toLowerCase()
        .includes(q);
    });
  }, [
    profilTendikList,
    tdSearch,
    tdSekolahFilter,
    tdStatusFilter,
    tdAgamaFilter,
    tdJenisPtkFilter,
    tdPendidikanFilter,
  ]);

  const tabSlideClass = useDirectionalSlide(
    activeTab,
    ['profil-sekolah', 'profil-guru', 'profil-tendik', 'masa-pensiun', 'persetujuan-data'] as const,
    'subtab'
  );
  const kepegawaianTabPill = useSlidingPill<KepegawaianTab>(activeTab, [
    visibleSubmenus.length,
    pendingApprovalCount,
  ]);
  const skStatusPill = useSlidingPill<'semua' | 'Negeri' | 'Swasta'>(
    activeTab === 'profil-sekolah' ? skStatusFilter : null,
    [activeTab, isSekolahTableExpanded]
  );
  const grStatusPill = useSlidingPill<'semua' | KepegawaianStatus>(
    activeTab === 'profil-guru' ? grStatusFilter : null,
    [activeTab]
  );
  const tdStatusPill = useSlidingPill<'semua' | KepegawaianStatus>(
    activeTab === 'profil-tendik' ? tdStatusFilter : null,
    [activeTab]
  );

  return (
    <div className="space-y-6">
      {/* Header Kepegawaian */}
      <div className="glass-panel rounded-2xl p-4 sm:px-6 sm:py-4 flex flex-col xl:flex-row xl:items-center justify-between gap-3 no-print">
        <div className="min-w-0">
          <h2 className="font-display font-bold text-base sm:text-lg text-black dark:text-white">
            Kepegawaian
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
            Kelola data Profil Sekolah, Profil Guru, dan Profil Tendik Kecamatan Selaawi
          </p>
        </div>

        {onTabChange && (
          <div
            ref={kepegawaianTabPill.containerRef}
            className="relative inline-flex flex-wrap items-center gap-1 p-1 glass-inset rounded-xl shrink-0"
          >
            <SlidingPillBackdrop
              pillStyle={kepegawaianTabPill.pillStyle}
              roundedClass="rounded-lg"
            />
            {visibleSubmenus.map((item) => (
              <button
                key={item.id}
                ref={kepegawaianTabPill.setItemRef(item.id)}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`relative z-10 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all duration-250 ease-[cubic-bezier(0.32,0.72,0,1)] active:scale-[0.96] inline-flex items-center gap-1.5 whitespace-nowrap ${
                  activeTab === item.id
                    ? `${kepegawaianTabPill.pillStyle.visible ? '' : 'glass-tab-active'} text-[#111418] dark:text-[#0B0F13]`
                    : 'text-slate-600 dark:text-slate-300 hover:text-black dark:hover:text-white'
                }`}
              >
                <span>{item.label}</span>
                {item.id === 'persetujuan-data' && pendingApprovalCount > 0 && (
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono font-bold tabular-nums transition-colors duration-200 ${
                      activeTab === item.id
                        ? 'bg-[#111418] text-[#4CE0EE] dark:bg-[#0B0F13] dark:text-[#4BE3F2]'
                        : 'bg-[#4CE0EE] text-[#111418] border border-[#111418] dark:bg-[#4BE3F2] dark:text-[#0B0F13]'
                    }`}
                  >
                    {pendingApprovalCount}
                  </span>
                )}
              </button>
            ))}
          </div>
        )}
      </div>

      {isCloudSchoolOperator && activeTab !== 'persetujuan-data' && (
        <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs no-print">
          <p className="text-amber-900 dark:text-amber-200 leading-relaxed">
            <strong>Portal {assignedSchool}</strong>: Anda hanya melihat data resmi{' '}
            {assignedSchool}. Setiap input, perubahan, atau penghapusan data akan dikirim
            ke <strong>Admin Utama</strong> untuk dikonfirmasi terlebih dahulu.
          </p>
          {onTabChange && (
            <button
              type="button"
              onClick={() => onTabChange('persetujuan-data')}
              className="min-h-[34px] px-3 py-1.5 glass-btn-secondary rounded-xl text-xs font-semibold text-black dark:text-white shrink-0 self-start sm:self-center whitespace-nowrap"
            >
              Status Pengajuan ({pendingApprovalCount} menunggu)
            </button>
          )}
        </div>
      )}

      {isCloudAdmin && pendingApprovalCount > 0 && activeTab !== 'persetujuan-data' && (
        <div className="rounded-2xl border border-[#0A7B8A]/40 bg-[#0A7B8A]/10 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs no-print">
          <p className="text-[#063E47] dark:text-[#5BE6F4] font-medium">
            Terdapat <strong>{pendingApprovalCount} pengajuan perubahan data</strong> dari
            sekolah yang menunggu konfirmasi Anda sebelum diterapkan ke data resmi.
          </p>
          {onTabChange && (
            <button
              type="button"
              onClick={() => onTabChange('persetujuan-data')}
              className="min-h-[34px] px-3.5 py-1.5 glass-btn-primary rounded-xl text-xs font-semibold shrink-0 self-start sm:self-center whitespace-nowrap"
            >
              Tinjau Persetujuan
            </button>
          )}
        </div>
      )}

      <div key={activeTab} className={tabSlideClass}>
      {activeTab === 'persetujuan-data' && showApprovalTab && (
        <SchoolApprovalQueuePanel
          isAdmin={isCloudAdmin}
          assignedSchool={assignedSchool}
          requests={cloudApprovalRequests}
          loading={cloudApprovalLoading}
          syncingCloud={cloudSyncing}
          schemaMissing={cloudSchemaMissing}
          onRefresh={() => onRefreshCloudApprovals?.()}
          onApprove={onApproveSchoolChangeRequest}
          onReject={onRejectSchoolChangeRequest}
          onBulkReview={onBulkReviewSchoolChangeRequests}
          onCancelPending={onCancelSchoolChangeRequest}
          onPublishAllToCloud={onPublishAllToCloud}
        />
      )}

      {/* TAB 1: PROFIL SEKOLAH */}
      {activeTab === 'profil-sekolah' && assignedSchool && (
        <SchoolProfilSekolahCardPanel
          assignedSchool={assignedSchool}
          profil={profilSekolahList[0] ?? null}
          guruList={profilGuruList}
          tendikList={profilTendikList}
          onAdd={openAddSekolahModal}
          onViewDetail={(item) => setDetailTarget({ type: 'sekolah', item })}
          onEdit={handleEditSekolah}
          onDelete={onDeleteProfilSekolah}
          onDownloadTemplate={() => {
            downloadExcelTemplateForTarget('profil-sekolah');
            onNotify('Template Excel Profil Sekolah berhasil diunduh.');
          }}
          onExportExcel={() => {
            if (profilSekolahList.length === 0) return;
            downloadKepegawaianExcel(
              `profil-sekolah-${getTodayIso()}.xlsx`,
              'PROFIL SEKOLAH',
              `PROFIL SEKOLAH — ${assignedSchool}`,
              [
                'No',
                'Nama Sekolah',
                'NPSN',
                'Status',
                'Nama Kepala Sekolah',
                'NIP Kepala Sekolah',
                'Status Kepala Sekolah',
                'Golongan/Jabatan',
                'Gugus',
                'Nama Pengawas',
                'NIP Pengawas',
                'Alamat',
              ],
              profilSekolahList.map((s, idx) => [
                String(idx + 1),
                s.namaSekolah,
                s.npsn,
                s.status,
                s.namaKepalaSekolah,
                s.nipKepalaSekolah,
                s.statusKepalaSekolah || '',
                s.golonganJabatan,
                s.gugus,
                s.namaPengawas,
                s.nipPengawas,
                s.alamat,
              ]),
              [5, 26, 12, 10, 26, 20, 18, 20, 10, 24, 20, 32]
            );
          }}
          onExportPdf={() => {
            if (profilSekolahList.length === 0) return;
            downloadKepegawaianPdf(
              `profil-sekolah-${getTodayIso()}.pdf`,
              'PROFIL SEKOLAH',
              `KORWIL BIDANG PENDIDIKAN KECAMATAN SELAAWI · ${assignedSchool}`,
              [
                'No',
                'Nama Sekolah',
                'NPSN',
                'Status',
                'Kepala Sekolah',
                'NIP Kepsek',
                'Status Kepsek',
                'Gol/Jabatan',
                'Gugus',
                'Pengawas',
                'NIP Pengawas',
                'Alamat',
              ],
              profilSekolahList.map((s, idx) => [
                String(idx + 1),
                s.namaSekolah,
                s.npsn || '-',
                s.status,
                s.namaKepalaSekolah || '-',
                s.nipKepalaSekolah || '-',
                s.statusKepalaSekolah || '-',
                s.golonganJabatan || '-',
                s.gugus || '-',
                s.namaPengawas || '-',
                s.nipPengawas || '-',
                s.alamat || '-',
              ]),
              [1, 4, 9, 11]
            );
          }}
          onPrint={() => window.print()}
        />
      )}

      {activeTab === 'profil-sekolah' && !assignedSchool && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2.5 no-print">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={openAddSekolahModal}
                className="min-h-[40px] px-4 py-2 glass-btn-primary rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2 shadow-sm"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Tambah Profil Sekolah</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  downloadExcelTemplateForTarget('profil-sekolah');
                  onNotify('Template Excel Profil Sekolah berhasil diunduh.');
                }}
                className="min-h-[40px] px-3.5 py-2 glass-btn-secondary rounded-xl text-xs font-semibold text-black dark:text-white inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5 text-[#0A7B8A] dark:text-[#4BE3F2]" aria-hidden="true" />
                <span>Template Excel</span>
              </button>
            </div>
          </div>

          <div
            className={
              isSekolahTableExpanded
                ? 'fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-sm p-3 sm:p-6 flex flex-col'
                : ''
            }
          >
          <section
            className={`glass-panel rounded-2xl overflow-hidden print-surface ${
              isSekolahTableExpanded ? 'flex-1 min-h-0 flex flex-col shadow-2xl' : ''
            }`}
          >
            <div className="px-3 sm:px-6 py-3 sm:py-4 border-b border-slate-200 dark:border-[#4B6073] space-y-2.5 sm:space-y-3 shrink-0">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div>
                  <h3 className="font-display font-bold text-base text-black dark:text-white">
                    Daftar Profil Sekolah
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 tabular-nums mt-0.5">
                    Menampilkan {filteredSekolah.length} dari {profilSekolahList.length} sekolah
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 no-print">
                  <div className="relative">
                    <Search
                      className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={skSearch}
                      onChange={(e) => setSkSearch(e.target.value)}
                      placeholder="Cari sekolah, NPSN, kepsek, alamat..."
                      className="min-h-[36px] pl-8 pr-3 py-1.5 text-xs glass-input rounded-xl text-black dark:text-white placeholder:text-slate-400"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      downloadKepegawaianExcel(
                        `profil-sekolah-selaawi-${getTodayIso()}.xlsx`,
                        'PROFIL SEKOLAH',
                        'DAFTAR PROFIL SEKOLAH — KECAMATAN SELAAWI',
                        [
                          'No',
                          'Nama Sekolah',
                          'NPSN',
                          'Status',
                          'Nama Kepala Sekolah',
                          'NIP Kepala Sekolah',
                          'Status Kepala Sekolah',
                          'Golongan/Jabatan',
                          'Gugus',
                          'Nama Pengawas',
                          'NIP Pengawas',
                          'Alamat',
                        ],
                        filteredSekolah.map((s, idx) => [
                          String(idx + 1),
                          s.namaSekolah,
                          s.npsn,
                          s.status,
                          s.namaKepalaSekolah,
                          s.nipKepalaSekolah,
                          s.statusKepalaSekolah || '',
                          s.golonganJabatan,
                          s.gugus,
                          s.namaPengawas,
                          s.nipPengawas,
                          s.alamat,
                        ]),
                        [5, 26, 12, 10, 26, 20, 18, 20, 10, 24, 20, 32]
                      )
                    }
                    disabled={filteredSekolah.length === 0}
                    className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 text-xs font-medium glass-btn-secondary text-black dark:text-white rounded-xl disabled:opacity-40 whitespace-nowrap"
                  >
                    <FileSpreadsheet
                      className="w-3.5 h-3.5 text-[#0A7B8A] dark:text-[#4BE3F2]"
                      aria-hidden="true"
                    />
                    <span>Excel</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadKepegawaianPdf(
                        `profil-sekolah-selaawi-${getTodayIso()}.pdf`,
                        'DAFTAR PROFIL SEKOLAH',
                        `KORWIL BIDANG PENDIDIKAN KECAMATAN SELAAWI · ${filteredSekolah.length} sekolah`,
                        [
                          'No',
                          'Nama Sekolah',
                          'NPSN',
                          'Status',
                          'Kepala Sekolah',
                          'NIP Kepsek',
                          'Status Kepsek',
                          'Gol/Jabatan',
                          'Gugus',
                          'Pengawas',
                          'NIP Pengawas',
                          'Alamat',
                        ],
                        filteredSekolah.map((s, idx) => [
                          String(idx + 1),
                          s.namaSekolah,
                          s.npsn || '-',
                          s.status,
                          s.namaKepalaSekolah || '-',
                          s.nipKepalaSekolah || '-',
                          s.statusKepalaSekolah || '-',
                          s.golonganJabatan || '-',
                          s.gugus || '-',
                          s.namaPengawas || '-',
                          s.nipPengawas || '-',
                          s.alamat || '-',
                        ]),
                        [1, 4, 9, 11]
                      )
                    }
                    disabled={filteredSekolah.length === 0}
                    className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 text-xs font-medium glass-btn-secondary text-black dark:text-white rounded-xl disabled:opacity-40 whitespace-nowrap"
                  >
                    <FileText
                      className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400"
                      aria-hidden="true"
                    />
                    <span>PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    disabled={filteredSekolah.length === 0}
                    className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 text-xs font-medium glass-btn-secondary text-black dark:text-white rounded-xl disabled:opacity-40 whitespace-nowrap"
                  >
                    <Printer
                      className="w-3.5 h-3.5 text-[#0A7B8A] dark:text-[#4BE3F2]"
                      aria-hidden="true"
                    />
                    <span>Cetak</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsSekolahTableExpanded((prev) => !prev)}
                    aria-label={isSekolahTableExpanded ? 'Keluar dari layar penuh tabel' : 'Perluas tabel ke layar penuh'}
                    className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 text-xs font-semibold glass-btn-secondary text-black dark:text-white rounded-xl whitespace-nowrap"
                  >
                    {isSekolahTableExpanded ? (
                      <>
                        <Minimize2 className="w-3.5 h-3.5 text-[#0A7B8A] dark:text-[#4BE3F2]" aria-hidden="true" />
                        <span>Tutup Penuh</span>
                      </>
                    ) : (
                      <>
                        <Maximize2 className="w-3.5 h-3.5 text-[#0A7B8A] dark:text-[#4BE3F2]" aria-hidden="true" />
                        <span>Layar Penuh</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1 no-print">
                <div
                  ref={skStatusPill.containerRef}
                  className="relative inline-flex items-center p-1 glass-inset rounded-xl"
                >
                  <SlidingPillBackdrop
                    pillStyle={skStatusPill.pillStyle}
                    roundedClass="rounded-lg"
                  />
                  {(['semua', 'Negeri', 'Swasta'] as const).map((st) => (
                    <button
                      key={st}
                      ref={skStatusPill.setItemRef(st)}
                      type="button"
                      onClick={() => setSkStatusFilter(st)}
                      className={`relative z-10 px-2.5 py-1 rounded-lg text-xs font-semibold transition-all duration-250 ease-[cubic-bezier(0.32,0.72,0,1)] active:scale-[0.96] whitespace-nowrap ${
                        skStatusFilter === st
                          ? `${skStatusPill.pillStyle.visible ? '' : 'glass-tab-active'} text-[#111418] dark:text-[#0B0F13]`
                          : 'text-slate-600 dark:text-slate-300 hover:text-black dark:hover:text-white'
                      }`}
                    >
                      {st === 'semua' ? 'Semua Status' : st}
                    </button>
                  ))}
                </div>

                <select
                  aria-label="Filter Golongan/Jabatan"
                  value={skGolonganFilter}
                  onChange={(e) => setSkGolonganFilter(e.target.value)}
                  className="min-h-[36px] px-3 py-1.5 text-xs glass-input rounded-xl text-black dark:text-white focus:outline-none"
                >
                  <option value="semua">Semua Golongan/Jabatan</option>
                  {availableSekolahGolongan.map((gol) => (
                    <option key={gol} value={gol}>
                      {gol}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filter Gugus"
                  value={skGugusFilter}
                  onChange={(e) => setSkGugusFilter(e.target.value)}
                  className="min-h-[36px] px-3 py-1.5 text-xs glass-input rounded-xl text-black dark:text-white focus:outline-none"
                >
                  <option value="semua">Semua Gugus</option>
                  {availableSekolahGugus.map((gug) => (
                    <option key={gug} value={gug}>
                      {gug}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filter Nama Pengawas"
                  value={skPengawasFilter}
                  onChange={(e) => setSkPengawasFilter(e.target.value)}
                  className="min-h-[36px] px-3 py-1.5 text-xs glass-input rounded-xl text-black dark:text-white focus:outline-none"
                >
                  <option value="semua">Semua Pengawas</option>
                  {availableSekolahPengawas.map((peng) => (
                    <option key={peng} value={peng}>
                      {peng}
                    </option>
                  ))}
                </select>

                {skHasActiveFilter && (
                  <button
                    type="button"
                    onClick={resetSekolahFilters}
                    className="min-h-[36px] px-3 py-1.5 glass-btn-secondary rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Reset Filter</span>
                  </button>
                )}
              </div>
            </div>

            {filteredSekolah.length > 0 ? (
              <>
                <div className="md:hidden px-3 py-1.5 text-[10px] font-medium text-slate-600 dark:text-slate-300 bg-slate-100/70 dark:bg-white/5 border-b border-slate-200/70 dark:border-[#4B6073]">
                  Geser tabel ke samping untuk melihat seluruh kolom data sekolah →
                </div>
                <TopScrollArea
                  className={
                    isSekolahTableExpanded
                      ? 'flex-1 min-h-0 overflow-y-auto print:max-h-none print:overflow-visible'
                      : 'max-h-[65vh] overflow-y-auto print:max-h-none print:overflow-visible'
                  }
                  hasVerticalScroll
                >
                  <table className="w-full min-w-[960px] sm:min-w-[1100px] table-fixed text-left border-collapse text-[10px] sm:text-[11px]">
                    <thead className="sticky top-0 z-30 bg-[#F4F6F8]/96 dark:bg-[#1A232D]/96">
                      <tr className="border-b border-[#B6BDC4] dark:border-[#566E83] text-[9.5px] uppercase tracking-wider text-slate-700 dark:text-slate-200">
                        <th className="py-2 px-1.5 font-semibold text-center w-[30px] sticky top-0 md:left-0 bg-[#F4F6F8]/96 dark:bg-[#1A232D]/96 z-30 md:z-40">
                          No
                        </th>
                        <th className="py-2 px-1.5 font-semibold w-[134px] sticky top-0 left-0 md:left-[30px] bg-[#F4F6F8]/95 dark:bg-[#1A232D]/95 md:bg-[#F4F6F8]/96 md:dark:bg-[#1A232D]/96 z-40 border-r border-[#B6BDC4] dark:border-[#566E83] shadow-[2px_0_6px_-2px_rgba(15,23,42,0.12)] md:border-r-0 md:shadow-none">
                          Nama Sekolah
                        </th>
                        <th className="py-2 px-1.5 font-semibold w-[68px] sticky top-0 md:left-[164px] bg-[#F4F6F8]/96 dark:bg-[#1A232D]/96 z-30 md:z-40">
                          NPSN
                        </th>
                        <th className="py-2 px-1.5 font-semibold w-[54px] sticky top-0 md:left-[232px] bg-[#F4F6F8]/96 dark:bg-[#1A232D]/96 z-30 md:z-40 md:border-r md:border-[#B6BDC4] md:dark:border-[#566E83] md:shadow-[inset_-1px_0_0_rgba(148,163,184,0.35),2px_0_6px_-2px_rgba(15,23,42,0.12)]">
                          Status
                        </th>
                      <th className="py-2 px-1.5 font-semibold w-[114px] sticky top-0 bg-[#F4F6F8]/96 dark:bg-[#1A232D]/96 z-30">
                        Nama Kepala Sekolah
                      </th>
                      <th className="py-2 px-1.5 font-semibold w-[112px] sticky top-0 bg-[#F4F6F8]/96 dark:bg-[#1A232D]/96 z-30">
                        NIP Kepala Sekolah
                      </th>
                      <th className="py-2 px-1.5 font-semibold w-[58px] sticky top-0 bg-[#F4F6F8]/96 dark:bg-[#1A232D]/96 z-30 leading-tight">
                        Status Kepsek
                      </th>
                      <th className="py-2 px-1.5 font-semibold w-[98px] sticky top-0 bg-[#F4F6F8]/96 dark:bg-[#1A232D]/96 z-30">
                        Golongan/Jabatan
                      </th>
                      <th className="py-2 px-1.5 font-semibold w-[48px] sticky top-0 bg-[#F4F6F8]/96 dark:bg-[#1A232D]/96 z-30">
                        Gugus
                      </th>
                      <th className="py-2 px-1.5 font-semibold w-[98px] sticky top-0 bg-[#F4F6F8]/96 dark:bg-[#1A232D]/96 z-30">
                        Nama Pengawas
                      </th>
                      <th className="py-2 px-1.5 font-semibold w-[112px] sticky top-0 bg-[#F4F6F8]/96 dark:bg-[#1A232D]/96 z-30">
                        NIP Pengawas
                      </th>
                      <th className="py-2 px-1.5 font-semibold min-w-[102px] sticky top-0 bg-[#F4F6F8]/96 dark:bg-[#1A232D]/96 z-30">
                        Alamat
                      </th>
                      <th className="py-2 px-1.5 font-semibold text-right w-[72px] sticky top-0 bg-[#F4F6F8]/96 dark:bg-[#1A232D]/96 z-30 no-print">
                        Aksi
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-[#566E83]">
                    {filteredSekolah.map((item, idx) => (
                      <tr
                        key={item.id}
                        className="group hover:bg-[#E3E5E7] dark:hover:bg-[#23303D] transition-colors"
                      >
                        <td className="py-2 px-1.5 text-center font-mono tabular-nums text-slate-500 dark:text-slate-400 w-[30px] md:sticky md:left-0 md:z-20 md:bg-[#FFFFFF]/96 md:dark:bg-[#141A20]/96 md: md:group-hover:bg-[#E3E5E7]/95 md:dark:group-hover:bg-[#23303D]/95">
                          {idx + 1}
                        </td>
                        <td className="py-2 px-1.5 font-semibold text-black dark:text-white leading-snug break-words w-[134px] sticky left-0 z-20 md:left-[30px] bg-[#FFFFFF]/95 dark:bg-[#141A20]/95 md:bg-[#FFFFFF]/96 md:dark:bg-[#141A20]/96 group-hover:bg-[#E3E5E7]/95 dark:group-hover:bg-[#23303D]/95 border-r border-[#B6BDC4] dark:border-[#566E83] shadow-[2px_0_6px_-2px_rgba(15,23,42,0.12)] md:border-r-0 md:shadow-none">
                          {item.namaSekolah}
                        </td>
                        <td className="py-2 px-1.5 font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap w-[68px] md:sticky md:left-[164px] md:z-20 md:bg-[#FFFFFF]/96 md:dark:bg-[#141A20]/96 md: md:group-hover:bg-[#E3E5E7]/95 md:dark:group-hover:bg-[#23303D]/95">
                          {item.npsn || '—'}
                        </td>
                        <td className="py-2 px-1.5 text-slate-700 dark:text-slate-300 whitespace-nowrap w-[54px] md:sticky md:left-[232px] md:z-20 md:bg-[#FFFFFF]/96 md:dark:bg-[#141A20]/96 md: md:group-hover:bg-[#E3E5E7]/95 md:dark:group-hover:bg-[#23303D]/95 md:border-r md:border-[#B6BDC4] md:dark:border-[#566E83] md:shadow-[inset_-1px_0_0_rgba(148,163,184,0.35),2px_0_6px_-2px_rgba(15,23,42,0.12)]">
                          {item.status}
                        </td>
                        <td className="py-2 px-1.5 text-black dark:text-white leading-snug break-words w-[114px]">
                          {item.namaKepalaSekolah || '—'}
                        </td>
                        <td className="py-2 px-1.5 font-mono text-[10px] tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap w-[112px]">
                          {item.nipKepalaSekolah || '—'}
                        </td>
                        <td className="py-2 px-1.5 text-slate-700 dark:text-slate-300 whitespace-nowrap w-[58px]">
                          {item.statusKepalaSekolah || '—'}
                        </td>
                        <td className="py-2 px-1.5 text-slate-700 dark:text-slate-300 leading-snug break-words w-[98px]">
                          {item.golonganJabatan || '—'}
                        </td>
                        <td className="py-2 px-1.5 text-slate-700 dark:text-slate-300 whitespace-nowrap w-[48px]">
                          {item.gugus || '—'}
                        </td>
                        <td className="py-2 px-1.5 text-slate-700 dark:text-slate-300 leading-snug break-words w-[98px]">
                          {item.namaPengawas || '—'}
                        </td>
                        <td className="py-2 px-1.5 font-mono text-[10px] tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap w-[112px]">
                          {item.nipPengawas || '—'}
                        </td>
                        <td className="py-2 px-1.5 text-slate-700 dark:text-slate-300 leading-snug break-words min-w-[102px]">
                          {item.alamat || '—'}
                        </td>
                        <td className="py-2 px-1.5 text-right whitespace-nowrap w-[72px] no-print">
                          <button
                            type="button"
                            onClick={() => setDetailTarget({ type: 'sekolah', item })}
                            aria-label={`Lihat detail profil sekolah ${item.namaSekolah}`}
                            title="Lihat Detail"
                            className="p-1 text-slate-600 dark:text-slate-300 hover:text-[#0A7B8A] dark:hover:text-[#4BE3F2] rounded-lg"
                          >
                            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleEditSekolah(item)}
                            aria-label={`Edit profil sekolah ${item.namaSekolah}`}
                            title="Edit"
                            className="p-1 text-slate-600 dark:text-slate-300 hover:text-[#0A7B8A] dark:hover:text-[#4BE3F2] rounded-lg ml-0.5"
                          >
                            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteProfilSekolah(item.id)}
                            aria-label={`Hapus profil sekolah ${item.namaSekolah}`}
                            title="Hapus"
                            className="p-1 text-slate-600 dark:text-slate-300 hover:text-rose-700 dark:hover:text-rose-400 rounded-lg ml-0.5"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </TopScrollArea>
              </>
            ) : profilSekolahList.length === 0 && isCloudSchoolOperator ? (
              <div className="py-10 px-6 text-center max-w-lg mx-auto space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-[#0A7B8A]/15 text-[#0A7B8A] dark:text-[#4BE3F2] flex items-center justify-center mx-auto">
                  <Building2 className="w-6 h-6" aria-hidden="true" />
                </div>
                <div className="space-y-1">
                  <h4 className="font-display font-bold text-sm text-black dark:text-white">
                    Profil {assignedSchool} Belum Tersedia di Cloud
                  </h4>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    Lengkapi data kepala sekolah, NPSN, gugus, pengawas, dan alamat sekolah Anda. Setelah dikirim, pengajuan akan diverifikasi oleh Admin Utama.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={openAddSekolahModal}
                    className="min-h-[38px] px-4 py-2 glass-btn-primary rounded-xl text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    <span>Ajukan Profil Sekolah</span>
                  </button>
                  {onOpenDaftar1 && (
                    <button
                      type="button"
                      onClick={() => onOpenDaftar1('tendik')}
                      className="min-h-[38px] px-4 py-2 glass-btn-secondary text-black dark:text-white rounded-xl text-xs font-semibold"
                    >
                      Buka Daftar 1 Sekolah
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="py-12 px-6 text-center text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                {profilSekolahList.length > 0
                  ? 'Tidak ada data profil sekolah yang sesuai dengan filter.'
                  : 'Belum ada data profil sekolah tersimpan. Silakan klik "Tambah Profil Sekolah" untuk menambahkan data.'}
              </div>
            )}
          </section>
          </div>
        </div>
      )}

      {/* TAB 2: PROFIL GURU */}
      {activeTab === 'profil-guru' && (
        <div className="space-y-4">
          {assignedSchool && (
            <SchoolProfilGuruSummaryHeader
              assignedSchool={assignedSchool}
              guruList={profilGuruList}
            />
          )}
          <div className="flex flex-wrap items-center justify-between gap-2.5 no-print">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={openAddGuruModal}
                className="min-h-[40px] px-4 py-2 glass-btn-primary rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2 shadow-sm"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Tambah Data Guru</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  downloadExcelTemplateForTarget('profil-guru');
                  onNotify('Template Excel Profil Guru berhasil diunduh.');
                }}
                className="min-h-[40px] px-3.5 py-2 glass-btn-secondary rounded-xl text-xs font-semibold text-black dark:text-white inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5 text-[#0A7B8A] dark:text-[#4BE3F2]" aria-hidden="true" />
                <span>Template Excel</span>
              </button>
            </div>
          </div>

          <section className="glass-panel rounded-2xl overflow-hidden print-surface">
            <div className="px-3 sm:px-6 py-3 sm:py-4 border-b border-slate-200 dark:border-[#4B6073] space-y-2.5 sm:space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="font-display font-bold text-base text-black dark:text-white">
                    Daftar Data Guru
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 tabular-nums mt-0.5">
                    Menampilkan {filteredGuru.length} dari {profilGuruList.length} guru
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 no-print">
                  <div className="relative">
                    <Search
                      className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={grSearch}
                      onChange={(e) => setGrSearch(e.target.value)}
                      placeholder="Cari nama, NIP, sekolah, TTL..."
                      className="min-h-[36px] pl-8 pr-3 py-1.5 text-xs glass-input rounded-xl text-black dark:text-white placeholder:text-slate-400"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      downloadKepegawaianExcel(
                        `profil-guru-selaawi-${getTodayIso()}.xlsx`,
                        'PROFIL GURU',
                        'DAFTAR PROFIL GURU — KECAMATAN SELAAWI',
                        [
                          'No',
                          'Nama',
                          'NIP',
                          'Asal Sekolah',
                          'Tempat Tanggal Lahir',
                          'Status',
                          'Agama',
                          'Jenis PTK',
                          'Pendidikan Terakhir',
                          'Tahun Sertifikasi',
                        ],
                        filteredGuru.map((g, idx) => [
                          String(idx + 1),
                          g.nama,
                          g.nip,
                          g.asalSekolah ?? '',
                          g.tempatTanggalLahir,
                          g.status,
                          g.agama,
                          g.jenisPtk,
                          g.pendidikanTerakhir,
                          g.tahunSertifikasi,
                        ]),
                        [5, 28, 22, 24, 24, 12, 12, 22, 18, 16]
                      )
                    }
                    disabled={filteredGuru.length === 0}
                    className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 text-xs font-medium glass-btn-secondary text-black dark:text-white rounded-xl disabled:opacity-40"
                  >
                    <FileSpreadsheet
                      className="w-3.5 h-3.5 text-[#0A7B8A] dark:text-[#4BE3F2]"
                      aria-hidden="true"
                    />
                    <span>Excel</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadKepegawaianPdf(
                        `profil-guru-selaawi-${getTodayIso()}.pdf`,
                        'DAFTAR PROFIL GURU',
                        `KORWIL BIDANG PENDIDIKAN KECAMATAN SELAAWI · ${filteredGuru.length} guru`,
                        [
                          'No',
                          'Nama',
                          'NIP',
                          'Asal Sekolah',
                          'Tempat Tanggal Lahir',
                          'Status',
                          'Agama',
                          'Jenis PTK',
                          'Pendidikan',
                          'Th. Sertifikasi',
                        ],
                        filteredGuru.map((g, idx) => [
                          String(idx + 1),
                          g.nama,
                          g.nip || '-',
                          g.asalSekolah || '-',
                          g.tempatTanggalLahir || '-',
                          g.status,
                          g.agama,
                          g.jenisPtk,
                          g.pendidikanTerakhir,
                          g.tahunSertifikasi || '-',
                        ]),
                        [1, 3, 4, 7]
                      )
                    }
                    disabled={filteredGuru.length === 0}
                    className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 text-xs font-medium glass-btn-secondary text-black dark:text-white rounded-xl disabled:opacity-40"
                  >
                    <FileText
                      className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400"
                      aria-hidden="true"
                    />
                    <span>PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    disabled={filteredGuru.length === 0}
                    className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 text-xs font-medium glass-btn-secondary text-black dark:text-white rounded-xl disabled:opacity-40"
                  >
                    <Printer
                      className="w-3.5 h-3.5 text-[#0A7B8A] dark:text-[#4BE3F2]"
                      aria-hidden="true"
                    />
                    <span>Cetak</span>
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1 no-print">
                <div
                  ref={grStatusPill.containerRef}
                  className="relative inline-flex items-center p-1 glass-inset rounded-xl"
                >
                  <SlidingPillBackdrop
                    pillStyle={grStatusPill.pillStyle}
                    roundedClass="rounded-lg"
                  />
                  {(['semua', 'ASN', 'Non ASN'] as const).map((st) => (
                    <button
                      key={st}
                      ref={grStatusPill.setItemRef(st)}
                      type="button"
                      onClick={() => setGrStatusFilter(st)}
                      className={`relative z-10 px-2.5 py-1 rounded-lg text-xs font-semibold transition-all duration-250 ease-[cubic-bezier(0.32,0.72,0,1)] active:scale-[0.96] ${
                        grStatusFilter === st
                          ? `${grStatusPill.pillStyle.visible ? '' : 'glass-tab-active'} text-[#111418] dark:text-[#0B0F13]`
                          : 'text-slate-600 dark:text-slate-300 hover:text-black dark:hover:text-white'
                      }`}
                    >
                      {st === 'semua' ? 'Semua Status' : st}
                    </button>
                  ))}
                </div>

                <select
                  aria-label="Filter Asal Sekolah Guru"
                  value={grSekolahFilter}
                  onChange={(e) => setGrSekolahFilter(e.target.value)}
                  className="min-h-[36px] px-3 py-1.5 text-xs glass-input rounded-xl text-black dark:text-white focus:outline-none max-w-[200px]"
                >
                  <option value="semua">Semua Sekolah</option>
                  {availableGuruSekolah.map((sek) => (
                    <option key={sek} value={sek}>
                      {sek}
                    </option>
                  ))}
                  {profilGuruList.some((g) => !g.asalSekolah?.trim()) && (
                    <option value="__kosong__">Belum Diisi Sekolah</option>
                  )}
                </select>

                <select
                  aria-label="Filter Agama Guru"
                  value={grAgamaFilter}
                  onChange={(e) => setGrAgamaFilter(e.target.value)}
                  className="min-h-[36px] px-3 py-1.5 text-xs glass-input rounded-xl text-black dark:text-white focus:outline-none"
                >
                  <option value="semua">Semua Agama</option>
                  {availableGuruAgama.map((ag) => (
                    <option key={ag} value={ag}>
                      {ag}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filter Jenis PTK"
                  value={grJenisPtkFilter}
                  onChange={(e) => setGrJenisPtkFilter(e.target.value)}
                  className="min-h-[36px] px-3 py-1.5 text-xs glass-input rounded-xl text-black dark:text-white focus:outline-none"
                >
                  <option value="semua">Semua Jenis PTK</option>
                  {availableGuruJenisPtk.map((ptk) => (
                    <option key={ptk} value={ptk}>
                      {ptk}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filter Pendidikan Terakhir"
                  value={grPendidikanFilter}
                  onChange={(e) => setGrPendidikanFilter(e.target.value)}
                  className="min-h-[36px] px-3 py-1.5 text-xs glass-input rounded-xl text-black dark:text-white focus:outline-none"
                >
                  <option value="semua">Semua Pendidikan</option>
                  {availableGuruPendidikan.map((pend) => (
                    <option key={pend} value={pend}>
                      {pend}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filter Tahun Sertifikasi"
                  value={grSertifikasiFilter}
                  onChange={(e) => setGrSertifikasiFilter(e.target.value)}
                  className="min-h-[36px] px-3 py-1.5 text-xs glass-input rounded-xl text-black dark:text-white focus:outline-none"
                >
                  <option value="semua">Semua Sertifikasi</option>
                  <option value="sudah">Sudah Sertifikasi</option>
                  <option value="belum">Belum Sertifikasi</option>
                  {availableSertifikasiYears.map((yr) => (
                    <option key={yr} value={yr}>
                      Tahun {yr}
                    </option>
                  ))}
                </select>

                {grHasActiveFilter && (
                  <button
                    type="button"
                    onClick={resetGuruFilters}
                    className="min-h-[36px] px-3 py-1.5 glass-btn-secondary rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Reset Filter</span>
                  </button>
                )}
              </div>
            </div>

            {filteredGuru.length > 0 ? (
              <TopScrollArea
                className="max-h-[65vh] overflow-y-auto print:max-h-none print:overflow-visible"
                hasVerticalScroll
              >
                <table className="w-full text-left border-collapse text-xs sm:text-sm">
                  <thead className="sticky top-0 z-20 bg-[#F4F6F8]/96 dark:bg-[#1A232D]/96">
                    <tr className="border-b border-slate-200 dark:border-[#4B6073] text-[11px] uppercase tracking-wider text-slate-600 dark:text-slate-300">
                      <th className="py-3 px-4 font-semibold w-12">No</th>
                      <th className="py-3 px-4 font-semibold">Nama</th>
                      <th className="py-3 px-4 font-semibold">NIP</th>
                      <th className="py-3 px-4 font-semibold">Asal Sekolah</th>
                      <th className="py-3 px-4 font-semibold">Tempat Tanggal Lahir</th>
                      <th className="py-3 px-4 font-semibold">Status</th>
                      <th className="py-3 px-4 font-semibold">Agama</th>
                      <th className="py-3 px-4 font-semibold">Jenis PTK</th>
                      <th className="py-3 px-4 font-semibold">Pendidikan Terakhir</th>
                      <th className="py-3 px-4 font-semibold">Th. Sertifikasi</th>
                      <th className="py-3 px-4 font-semibold text-right no-print">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-[#4B6073]">
                    {filteredGuru.map((item, idx) => (
                      <tr
                        key={item.id}
                        className="hover:bg-white/45 dark:hover:bg-white/[0.04] transition-colors"
                      >
                        <td className="py-3 px-4 font-mono tabular-nums text-slate-500 dark:text-slate-400">
                          {idx + 1}
                        </td>
                        <td className="py-3 px-4 font-medium text-black dark:text-white whitespace-nowrap">
                          {item.nama}
                        </td>
                        <td className="py-3 px-4 font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {item.nip || '—'}
                        </td>
                        <td className="py-3 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {item.asalSekolah || '—'}
                        </td>
                        <td className="py-3 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {item.tempatTanggalLahir || '—'}
                        </td>
                        <td className="py-3 px-4 text-black dark:text-white whitespace-nowrap">
                          {item.status}
                        </td>
                        <td className="py-3 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {item.agama}
                        </td>
                        <td className="py-3 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {item.jenisPtk}
                        </td>
                        <td className="py-3 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {item.pendidikanTerakhir}
                        </td>
                        <td className="py-3 px-4 font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {item.tahunSertifikasi || '—'}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap no-print">
                          <button
                            type="button"
                            onClick={() => setDetailTarget({ type: 'guru', item })}
                            aria-label={`Lihat detail data guru ${item.nama}`}
                            title="Lihat Detail"
                            className="p-1.5 text-slate-600 dark:text-slate-300 hover:text-[#0A7B8A] dark:hover:text-[#4BE3F2] rounded-lg"
                          >
                            <Eye className="w-4 h-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleEditGuru(item)}
                            aria-label={`Edit data guru ${item.nama}`}
                            title="Edit"
                            className="p-1.5 text-slate-600 dark:text-slate-300 hover:text-[#0A7B8A] dark:hover:text-[#4BE3F2] rounded-lg ml-1"
                          >
                            <Pencil className="w-4 h-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteProfilGuru(item.id)}
                            aria-label={`Hapus data guru ${item.nama}`}
                            title="Hapus"
                            className="p-1.5 text-slate-600 dark:text-slate-300 hover:text-rose-700 dark:hover:text-rose-400 rounded-lg ml-1"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </TopScrollArea>
            ) : profilGuruList.length === 0 && isCloudSchoolOperator ? (
              <div className="py-10 px-6 text-center max-w-lg mx-auto space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-[#0A7B8A]/15 text-[#0A7B8A] dark:text-[#4BE3F2] flex items-center justify-center mx-auto">
                  <Users className="w-6 h-6" aria-hidden="true" />
                </div>
                <div className="space-y-1">
                  <h4 className="font-display font-bold text-sm text-black dark:text-white">
                    Belum Ada Data Guru untuk {assignedSchool}
                  </h4>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    Tambahkan data guru ASN maupun Non-ASN sekolah Anda untuk diajukan ke data resmi Dinas Pendidikan.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={openAddGuruModal}
                    className="min-h-[38px] px-4 py-2 glass-btn-primary rounded-xl text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    <span>Ajukan Data Guru</span>
                  </button>
                  {onOpenDaftar1 && (
                    <button
                      type="button"
                      onClick={() => onOpenDaftar1('guru')}
                      className="min-h-[38px] px-4 py-2 glass-btn-secondary text-black dark:text-white rounded-xl text-xs font-semibold"
                    >
                      Buka Daftar 1 Guru
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="py-12 px-6 text-center text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                {profilGuruList.length > 0
                  ? 'Tidak ada data guru yang sesuai dengan filter.'
                  : 'Belum ada data guru yang tersimpan.'}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 3: PROFIL TENDIK */}
      {activeTab === 'profil-tendik' && (
        <div className="space-y-4">
          {assignedSchool && (
            <SchoolProfilTendikSummaryHeader
              assignedSchool={assignedSchool}
              tendikList={profilTendikList}
            />
          )}
          <div className="flex flex-wrap items-center justify-between gap-2.5 no-print">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={openAddTendikModal}
                className="min-h-[40px] px-4 py-2 glass-btn-primary rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2 shadow-sm"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Tambah Data Tendik</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  downloadExcelTemplateForTarget('profil-tendik');
                  onNotify('Template Excel Profil Tendik berhasil diunduh.');
                }}
                className="min-h-[40px] px-3.5 py-2 glass-btn-secondary rounded-xl text-xs font-semibold text-black dark:text-white inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5 text-[#0A7B8A] dark:text-[#4BE3F2]" aria-hidden="true" />
                <span>Template Excel</span>
              </button>
            </div>
          </div>

          <section className="glass-panel rounded-2xl overflow-hidden print-surface">
            <div className="px-3 sm:px-6 py-3 sm:py-4 border-b border-slate-200 dark:border-[#4B6073] space-y-2.5 sm:space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="font-display font-bold text-base text-black dark:text-white">
                    Daftar Tendik
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 tabular-nums mt-0.5">
                    Menampilkan {filteredTendik.length} dari {profilTendikList.length} tenaga kependidikan
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 no-print">
                  <div className="relative">
                    <Search
                      className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={tdSearch}
                      onChange={(e) => setTdSearch(e.target.value)}
                      placeholder="Cari nama, NIP, sekolah, PTK..."
                      className="min-h-[36px] pl-8 pr-3 py-1.5 text-xs glass-input rounded-xl text-black dark:text-white placeholder:text-slate-400"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      downloadKepegawaianExcel(
                        `profil-tendik-selaawi-${getTodayIso()}.xlsx`,
                        'PROFIL TENDIK',
                        'DAFTAR PROFIL TENAGA KEPENDIDIKAN — KECAMATAN SELAAWI',
                        [
                          'No',
                          'Nama',
                          'NIP',
                          'Asal Sekolah',
                          'Tempat Tanggal Lahir',
                          'Status',
                          'Agama',
                          'Jenis PTK',
                          'Pendidikan Terakhir',
                        ],
                        filteredTendik.map((t, idx) => [
                          String(idx + 1),
                          t.nama,
                          t.nip,
                          t.asalSekolah ?? '',
                          t.tempatTanggalLahir,
                          t.status,
                          t.agama,
                          t.jenisPtk,
                          t.pendidikanTerakhir,
                        ]),
                        [5, 28, 22, 24, 24, 12, 12, 24, 18]
                      )
                    }
                    disabled={filteredTendik.length === 0}
                    className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 text-xs font-medium glass-btn-secondary text-black dark:text-white rounded-xl disabled:opacity-40"
                  >
                    <FileSpreadsheet
                      className="w-3.5 h-3.5 text-[#0A7B8A] dark:text-[#4BE3F2]"
                      aria-hidden="true"
                    />
                    <span>Excel</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadKepegawaianPdf(
                        `profil-tendik-selaawi-${getTodayIso()}.pdf`,
                        'DAFTAR PROFIL TENAGA KEPENDIDIKAN',
                        `KORWIL BIDANG PENDIDIKAN KECAMATAN SELAAWI · ${filteredTendik.length} tendik`,
                        [
                          'No',
                          'Nama',
                          'NIP',
                          'Asal Sekolah',
                          'Tempat Tanggal Lahir',
                          'Status',
                          'Agama',
                          'Jenis PTK',
                          'Pendidikan Terakhir',
                        ],
                        filteredTendik.map((t, idx) => [
                          String(idx + 1),
                          t.nama,
                          t.nip || '-',
                          t.asalSekolah || '-',
                          t.tempatTanggalLahir || '-',
                          t.status,
                          t.agama,
                          t.jenisPtk,
                          t.pendidikanTerakhir,
                        ]),
                        [1, 3, 4, 7]
                      )
                    }
                    disabled={filteredTendik.length === 0}
                    className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 text-xs font-medium glass-btn-secondary text-black dark:text-white rounded-xl disabled:opacity-40"
                  >
                    <FileText
                      className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400"
                      aria-hidden="true"
                    />
                    <span>PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    disabled={filteredTendik.length === 0}
                    className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 text-xs font-medium glass-btn-secondary text-black dark:text-white rounded-xl disabled:opacity-40"
                  >
                    <Printer
                      className="w-3.5 h-3.5 text-[#0A7B8A] dark:text-[#4BE3F2]"
                      aria-hidden="true"
                    />
                    <span>Cetak</span>
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1 no-print">
                <div
                  ref={tdStatusPill.containerRef}
                  className="relative inline-flex items-center p-1 glass-inset rounded-xl"
                >
                  <SlidingPillBackdrop
                    pillStyle={tdStatusPill.pillStyle}
                    roundedClass="rounded-lg"
                  />
                  {(['semua', 'ASN', 'Non ASN'] as const).map((st) => (
                    <button
                      key={st}
                      ref={tdStatusPill.setItemRef(st)}
                      type="button"
                      onClick={() => setTdStatusFilter(st)}
                      className={`relative z-10 px-2.5 py-1 rounded-lg text-xs font-semibold transition-all duration-250 ease-[cubic-bezier(0.32,0.72,0,1)] active:scale-[0.96] ${
                        tdStatusFilter === st
                          ? `${tdStatusPill.pillStyle.visible ? '' : 'glass-tab-active'} text-[#111418] dark:text-[#0B0F13]`
                          : 'text-slate-600 dark:text-slate-300 hover:text-black dark:hover:text-white'
                      }`}
                    >
                      {st === 'semua' ? 'Semua Status' : st}
                    </button>
                  ))}
                </div>

                <select
                  aria-label="Filter Asal Sekolah Tendik"
                  value={tdSekolahFilter}
                  onChange={(e) => setTdSekolahFilter(e.target.value)}
                  className="min-h-[36px] px-3 py-1.5 text-xs glass-input rounded-xl text-black dark:text-white focus:outline-none max-w-[200px]"
                >
                  <option value="semua">Semua Sekolah</option>
                  {availableTendikSekolah.map((sek) => (
                    <option key={sek} value={sek}>
                      {sek}
                    </option>
                  ))}
                  {profilTendikList.some((t) => !t.asalSekolah?.trim()) && (
                    <option value="__kosong__">Belum Diisi Sekolah</option>
                  )}
                </select>

                <select
                  aria-label="Filter Agama Tendik"
                  value={tdAgamaFilter}
                  onChange={(e) => setTdAgamaFilter(e.target.value)}
                  className="min-h-[36px] px-3 py-1.5 text-xs glass-input rounded-xl text-black dark:text-white focus:outline-none"
                >
                  <option value="semua">Semua Agama</option>
                  {availableTendikAgama.map((ag) => (
                    <option key={ag} value={ag}>
                      {ag}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filter Jenis PTK Tendik"
                  value={tdJenisPtkFilter}
                  onChange={(e) => setTdJenisPtkFilter(e.target.value)}
                  className="min-h-[36px] px-3 py-1.5 text-xs glass-input rounded-xl text-black dark:text-white focus:outline-none"
                >
                  <option value="semua">Semua Jenis PTK</option>
                  {availableTendikJenisPtk.map((ptk) => (
                    <option key={ptk} value={ptk}>
                      {ptk}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filter Pendidikan Terakhir Tendik"
                  value={tdPendidikanFilter}
                  onChange={(e) => setTdPendidikanFilter(e.target.value)}
                  className="min-h-[36px] px-3 py-1.5 text-xs glass-input rounded-xl text-black dark:text-white focus:outline-none"
                >
                  <option value="semua">Semua Pendidikan</option>
                  {availableTendikPendidikan.map((pend) => (
                    <option key={pend} value={pend}>
                      {pend}
                    </option>
                  ))}
                </select>

                {tdHasActiveFilter && (
                  <button
                    type="button"
                    onClick={resetTendikFilters}
                    className="min-h-[36px] px-3 py-1.5 glass-btn-secondary rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Reset Filter</span>
                  </button>
                )}
              </div>
            </div>

            {filteredTendik.length > 0 ? (
              <TopScrollArea
                className="max-h-[65vh] overflow-y-auto print:max-h-none print:overflow-visible"
                hasVerticalScroll
              >
                <table className="w-full text-left border-collapse text-xs sm:text-sm">
                  <thead className="sticky top-0 z-20 bg-[#F4F6F8]/96 dark:bg-[#1A232D]/96">
                    <tr className="border-b border-slate-200 dark:border-[#4B6073] text-[11px] uppercase tracking-wider text-slate-600 dark:text-slate-300">
                      <th className="py-3 px-4 font-semibold w-12">No</th>
                      <th className="py-3 px-4 font-semibold">Nama</th>
                      <th className="py-3 px-4 font-semibold">NIP</th>
                      <th className="py-3 px-4 font-semibold">Asal Sekolah</th>
                      <th className="py-3 px-4 font-semibold">Tempat Tanggal Lahir</th>
                      <th className="py-3 px-4 font-semibold">Status</th>
                      <th className="py-3 px-4 font-semibold">Agama</th>
                      <th className="py-3 px-4 font-semibold">Jenis PTK</th>
                      <th className="py-3 px-4 font-semibold">Pendidikan Terakhir</th>
                      <th className="py-3 px-4 font-semibold text-right no-print">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-[#4B6073]">
                    {filteredTendik.map((item, idx) => (
                      <tr
                        key={item.id}
                        className="hover:bg-white/45 dark:hover:bg-white/[0.04] transition-colors"
                      >
                        <td className="py-3 px-4 font-mono tabular-nums text-slate-500 dark:text-slate-400">
                          {idx + 1}
                        </td>
                        <td className="py-3 px-4 font-medium text-black dark:text-white whitespace-nowrap">
                          {item.nama}
                        </td>
                        <td className="py-3 px-4 font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {item.nip || '—'}
                        </td>
                        <td className="py-3 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {item.asalSekolah || '—'}
                        </td>
                        <td className="py-3 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {item.tempatTanggalLahir || '—'}
                        </td>
                        <td className="py-3 px-4 text-black dark:text-white whitespace-nowrap">
                          {item.status}
                        </td>
                        <td className="py-3 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {item.agama}
                        </td>
                        <td className="py-3 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {item.jenisPtk}
                        </td>
                        <td className="py-3 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {item.pendidikanTerakhir}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap no-print">
                          <button
                            type="button"
                            onClick={() => setDetailTarget({ type: 'tendik', item })}
                            aria-label={`Lihat detail data tendik ${item.nama}`}
                            title="Lihat Detail"
                            className="p-1.5 text-slate-600 dark:text-slate-300 hover:text-[#0A7B8A] dark:hover:text-[#4BE3F2] rounded-lg"
                          >
                            <Eye className="w-4 h-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleEditTendik(item)}
                            aria-label={`Edit data tendik ${item.nama}`}
                            title="Edit"
                            className="p-1.5 text-slate-600 dark:text-slate-300 hover:text-[#0A7B8A] dark:hover:text-[#4BE3F2] rounded-lg ml-1"
                          >
                            <Pencil className="w-4 h-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteProfilTendik(item.id)}
                            aria-label={`Hapus data tendik ${item.nama}`}
                            title="Hapus"
                            className="p-1.5 text-slate-600 dark:text-slate-300 hover:text-rose-700 dark:hover:text-rose-400 rounded-lg ml-1"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </TopScrollArea>
            ) : profilTendikList.length === 0 && isCloudSchoolOperator ? (
              <div className="py-10 px-6 text-center max-w-lg mx-auto space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-[#0A7B8A]/15 text-[#0A7B8A] dark:text-[#4BE3F2] flex items-center justify-center mx-auto">
                  <Users className="w-6 h-6" aria-hidden="true" />
                </div>
                <div className="space-y-1">
                  <h4 className="font-display font-bold text-sm text-black dark:text-white">
                    Belum Ada Data Tendik untuk {assignedSchool}
                  </h4>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    Tambahkan data tenaga kependidikan (Operator, Penjaga, Pustakawan, atau Administrasi) untuk diverifikasi Admin Utama.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={openAddTendikModal}
                    className="min-h-[38px] px-4 py-2 glass-btn-primary rounded-xl text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    <span>Ajukan Data Tendik</span>
                  </button>
                  {onOpenDaftar1 && (
                    <button
                      type="button"
                      onClick={() => onOpenDaftar1('tendik')}
                      className="min-h-[38px] px-4 py-2 glass-btn-secondary text-black dark:text-white rounded-xl text-xs font-semibold"
                    >
                      Buka Daftar 1 Tendik
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="py-12 px-6 text-center text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                {profilTendikList.length > 0
                  ? 'Tidak ada data tendik yang sesuai dengan filter.'
                  : 'Belum ada data tendik yang tersimpan.'}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 4: MASA KERJA & PENSIUN ASN */}
      {activeTab === 'masa-pensiun' && (
        <MasaKerjaPensiunPanel
          profilSekolahList={profilSekolahList}
          profilGuruList={profilGuruList}
          profilTendikList={profilTendikList}
          onViewDetailSekolah={(item) => setDetailTarget({ type: 'sekolah', item })}
          onViewDetailGuru={(item) => setDetailTarget({ type: 'guru', item })}
          onViewDetailTendik={(item) => setDetailTarget({ type: 'tendik', item })}
          onEditSekolah={handleEditSekolah}
          onEditGuru={handleEditGuru}
          onEditTendik={handleEditTendik}
        />
      )}
      </div>

      {/* POP-UP MODAL: PROFIL SEKOLAH */}
      <KepegawaianSekolahModal
        open={sekolahModalOpen}
        editItem={editingSekolahItem}
        assignedSchool={assignedSchool}
        schools={schools}
        schoolSuggestions={schoolSuggestions}
        onClose={closeSekolahModal}
        onSave={onSaveProfilSekolah}
        onNotify={onNotify}
      />

      {/* POP-UP MODAL: PROFIL GURU */}
      <KepegawaianGuruModal
        open={guruModalOpen}
        editItem={editingGuruItem}
        assignedSchool={assignedSchool}
        onClose={closeGuruModal}
        onSave={onSaveProfilGuru}
        onNotify={onNotify}
      />

      {/* POP-UP MODAL: PROFIL TENDIK */}
      <KepegawaianTendikModal
        open={tendikModalOpen}
        editItem={editingTendikItem}
        assignedSchool={assignedSchool}
        onClose={closeTendikModal}
        onSave={onSaveProfilTendik}
        onNotify={onNotify}
      />
      {/* Datalist Sekolah Bersama untuk Profil Sekolah, Guru, & Tendik */}
      <datalist id="kepegawaian-school-presets">
        {schoolSuggestions.map((nama) => (
          <option key={nama} value={nama} />
        ))}
      </datalist>

      {/* POP-UP DETAIL INFORMASI (VIEW) */}
      <KepegawaianDetailModal
        detail={detailTarget}
        onClose={() => setDetailTarget(null)}
        onEditSekolah={handleEditSekolah}
        onEditGuru={handleEditGuru}
        onEditTendik={handleEditTendik}
      />
    </div>
  );
}
