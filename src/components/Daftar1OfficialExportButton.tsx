import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, FileSpreadsheet, Loader2, X } from 'lucide-react';
import type {
  Daftar1GuruItem,
  Daftar1Item,
  Daftar1SiswaItem,
  PengawasSigner,
  ProfilGuruItem,
  ProfilSekolahItem,
  ProfilTendikItem,
  SchoolItem,
} from '../types/finance';
import {
  downloadDaftar1OfficialWorkbook,
  findProfilSekolahByName,
} from '../utils/daftar1OfficialWorkbook';
import { matchesDaftar1Period } from '../utils/daftar1Template';
import {
  base64ToArrayBuffer,
  readActiveDaftar1Template,
} from '../utils/daftar1TemplateStorage';
import { canonicalizeSchoolName, normalizeSchoolKey } from '../utils/masterKoranSekolah';
import { matchesScopedSchool } from '../utils/schoolMasterSync';

interface Daftar1OfficialExportButtonProps {
  assignedSchool?: string | null;
  schools: SchoolItem[];
  profilSekolahList: ProfilSekolahItem[];
  profilGuruList: ProfilGuruItem[];
  profilTendikList: ProfilTendikItem[];
  daftar1SiswaList: Daftar1SiswaItem[];
  daftar1GuruList: Daftar1GuruItem[];
  daftar1TendikList: Daftar1Item[];
  bulan: string;
  tahun: string;
  signer?: PengawasSigner | null;
  activeTemplateName?: string | null;
  onNotify: (message: string, variant?: 'success' | 'error') => void;
}

export function Daftar1OfficialExportButton({
  assignedSchool = null,
  schools,
  profilSekolahList,
  profilGuruList,
  profilTendikList,
  daftar1SiswaList,
  daftar1GuruList,
  daftar1TendikList,
  bulan,
  tahun,
  signer = null,
  activeTemplateName = null,
  onNotify,
}: Daftar1OfficialExportButtonProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedSchool, setSelectedSchool] = useState('');
  const [isExporting, setIsExporting] = useState(false);

  const schoolOptions = useMemo(() => {
    const map = new Map<string, string>();
    const register = (raw: string | undefined | null) => {
      const cleaned = canonicalizeSchoolName(raw ?? '');
      if (!cleaned) return;
      const key = normalizeSchoolKey(cleaned);
      if (key && !map.has(key)) {
        map.set(key, cleaned);
      }
    };

    profilSekolahList.forEach((s) => register(s.namaSekolah));
    schools.forEach((s) => register(s.nama));
    daftar1SiswaList.forEach((s) => register(s.namaSekolah));
    daftar1GuruList.forEach((s) => register(s.namaSekolah));
    daftar1TendikList.forEach((s) => register(s.namaSekolah));

    return Array.from(map.values()).sort((a, b) => a.localeCompare(b, 'id'));
  }, [profilSekolahList, schools, daftar1SiswaList, daftar1GuruList, daftar1TendikList]);

  useEffect(() => {
    if (!isModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isExporting) {
        setIsModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isModalOpen, isExporting]);

  const activeSchool = selectedSchool || schoolOptions[0] || '';

  const preview = useMemo(() => {
    if (!activeSchool) {
      return {
        hasProfil: false,
        hasKepsek: false,
        hasSiswaExact: false,
        hasSiswaAny: false,
        guruCount: 0,
        tendikCount: 0,
      };
    }

    const profil = findProfilSekolahByName(profilSekolahList, activeSchool);
    const kepsekName = (profil?.namaKepalaSekolah ?? '').trim();
    const kepsekNipDigits = (profil?.nipKepalaSekolah ?? '').replace(/\D/g, '');

    const hasSiswaExact = daftar1SiswaList.some(
      (s) =>
        matchesScopedSchool(s.namaSekolah, activeSchool) &&
        matchesDaftar1Period(s.bulan, s.tahun, bulan, tahun)
    );
    const hasSiswaAny = daftar1SiswaList.some((s) =>
      matchesScopedSchool(s.namaSekolah, activeSchool)
    );

    const guruCount = profilGuruList
      .filter((g) => matchesScopedSchool(g.asalSekolah, activeSchool))
      .filter((g) => {
        if (!kepsekName && !kepsekNipDigits) return true;
        const gNipDigits = (g.nip ?? '').replace(/\D/g, '');
        if (kepsekNipDigits && gNipDigits && kepsekNipDigits === gNipDigits) return false;
        if (kepsekName && g.nama.trim().toLowerCase() === kepsekName.toLowerCase()) return false;
        return true;
      }).length;

    const tendikCount = profilTendikList.filter((t) =>
      matchesScopedSchool(t.asalSekolah, activeSchool)
    ).length;

    return {
      hasProfil: Boolean(profil),
      hasKepsek: Boolean(kepsekName),
      hasSiswaExact,
      hasSiswaAny,
      guruCount,
      tendikCount,
    };
  }, [activeSchool, profilSekolahList, profilGuruList, profilTendikList, daftar1SiswaList, bulan, tahun]);

  const runExport = async (schoolName: string) => {
    if (!schoolName.trim()) {
      onNotify('Pilih sekolah terlebih dahulu sebelum mengunduh Excel Daftar I.', 'error');
      return;
    }
    setIsExporting(true);
    try {
      const profilSekolah = findProfilSekolahByName(profilSekolahList, schoolName);
      const activeTemplate = await readActiveDaftar1Template();
      const templateBuffer = activeTemplate?.base64
        ? base64ToArrayBuffer(activeTemplate.base64)
        : null;
      const filename = await downloadDaftar1OfficialWorkbook({
        schoolName,
        bulan,
        tahun,
        profilSekolah,
        profilGuruList,
        profilTendikList,
        daftar1SiswaList,
        daftar1GuruList,
        daftar1TendikList,
        signer,
        templateBuffer,
      });
      onNotify(
        activeTemplate
          ? `File ${filename} berhasil diunduh mengikuti format "${activeTemplate.fileName}".`
          : `File ${filename} berhasil diunduh (DAFTAR I Hal 1 & Hal 2).`,
        'success'
      );
      setIsModalOpen(false);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gagal membuat file Excel Daftar I.';
      onNotify(message, 'error');
    } finally {
      setIsExporting(false);
    }
  };

  const handlePrimaryClick = () => {
    if (assignedSchool) {
      void runExport(assignedSchool);
      return;
    }
    if (!selectedSchool && schoolOptions.length > 0) {
      setSelectedSchool(schoolOptions[0]);
    }
    setIsModalOpen(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handlePrimaryClick}
        disabled={isExporting || (!assignedSchool && schoolOptions.length === 0)}
        className="min-h-[34px] px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition-all active:scale-[0.97] inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-60 disabled:cursor-not-allowed"
        title="Unduh file Excel resmi DAFTAR I (sheet DAFTAR I Hal 1 dan DAFTAR I Hal 2)"
      >
        {isExporting ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
        ) : (
          <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
        )}
        <span>Format DAFTAR I (Hal 1 &amp; 2)</span>
      </button>

      {isModalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="daftar1-official-export-title"
            onClick={() => {
              if (!isExporting) setIsModalOpen(false);
            }}
          >
            <div
              className="w-full max-w-md rounded-2xl bg-white dark:bg-[#161E27] border border-slate-200 dark:border-[#334659] shadow-2xl overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-200 dark:border-[#2C3B4B] bg-emerald-50/70 dark:bg-emerald-950/30">
                <div>
                  <h4
                    id="daftar1-official-export-title"
                    className="font-display font-bold text-sm text-slate-900 dark:text-white"
                  >
                    Unduh Format DAFTAR I (Hal 1 &amp; 2)
                  </h4>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
                    Periode aktif: <span className="font-semibold">{bulan} {tahun}</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  disabled={isExporting}
                  className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white hover:bg-white/70 dark:hover:bg-slate-800 transition-colors"
                  aria-label="Tutup popup"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 space-y-4">
                <div>
                  <label
                    htmlFor="daftar1-official-school-select"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
                  >
                    Pilih Sekolah
                  </label>
                  <select
                    id="daftar1-official-school-select"
                    value={activeSchool}
                    onChange={(e) => setSelectedSchool(e.target.value)}
                    disabled={isExporting}
                    className="w-full rounded-xl border border-slate-300 dark:border-[#3A4D61] bg-white dark:bg-[#0F1720] px-3 py-2 text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
                  >
                    {schoolOptions.map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-[#2C3B4B] bg-slate-50/80 dark:bg-[#0F1720]/70 p-3.5 space-y-2">
                  <p className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                    Ringkasan Data Terhubung
                  </p>
                  <div className="grid grid-cols-2 gap-2 text-[11px]">
                    <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                      <CheckCircle2
                        className={`w-3.5 h-3.5 shrink-0 ${
                          preview.hasSiswaExact || preview.hasSiswaAny
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-slate-300 dark:text-slate-600'
                        }`}
                      />
                      <span>
                        Siswa:{' '}
                        <strong className="text-slate-900 dark:text-white">
                          {preview.hasSiswaExact
                            ? 'Bulan ini'
                            : preview.hasSiswaAny
                              ? 'Data terbaru'
                              : 'Belum ada'}
                        </strong>
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                      <CheckCircle2
                        className={`w-3.5 h-3.5 shrink-0 ${
                          preview.hasKepsek
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-slate-300 dark:text-slate-600'
                        }`}
                      />
                      <span>
                        Kepsek:{' '}
                        <strong className="text-slate-900 dark:text-white">
                          {preview.hasKepsek ? 'Terhubung' : 'Belum ada'}
                        </strong>
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                      <CheckCircle2
                        className={`w-3.5 h-3.5 shrink-0 ${
                          preview.guruCount > 0
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-slate-300 dark:text-slate-600'
                        }`}
                      />
                      <span>
                        Guru:{' '}
                        <strong className="text-slate-900 dark:text-white">
                          {preview.guruCount} orang
                        </strong>
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                      <CheckCircle2
                        className={`w-3.5 h-3.5 shrink-0 ${
                          preview.tendikCount > 0
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-slate-300 dark:text-slate-600'
                        }`}
                      />
                      <span>
                        Tendik:{' '}
                        <strong className="text-slate-900 dark:text-white">
                          {preview.tendikCount} orang
                        </strong>
                      </span>
                    </div>
                  </div>
                  <p className="text-[10.5px] text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-200/70 dark:border-[#2C3B4B]">
                    {activeTemplateName ? (
                      <>
                        Acuan download: <strong>{activeTemplateName}</strong> (format asli
                        dipertahankan utuh sambil data aplikasi otomatis terisi).
                      </>
                    ) : (
                      <>
                        Excel berisi 2 sheet (<strong>DAFTAR I Hal 1</strong> &amp;{' '}
                        <strong>DAFTAR I Hal 2</strong>) dengan rumus otomatis antar-sheet. Kolom
                        yang belum ada di aplikasi (tanah, bangunan, perlengkapan, dana, absensi)
                        disiapkan kosong agar mudah diisi manual.
                      </>
                    )}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 px-5 py-3.5 border-t border-slate-200 dark:border-[#2C3B4B] bg-slate-50/50 dark:bg-[#111820]">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  disabled={isExporting}
                  className="min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={() => void runExport(activeSchool)}
                  disabled={isExporting || !activeSchool}
                  className="min-h-[36px] px-4 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm inline-flex items-center gap-1.5 transition-all active:scale-[0.97] disabled:opacity-60"
                >
                  {isExporting ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>Unduh Excel (.xlsx)</span>
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
