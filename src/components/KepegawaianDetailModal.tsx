import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Award, Pencil, X } from 'lucide-react';
import type {
  ProfilGuruItem,
  ProfilSekolahItem,
  ProfilTendikItem,
} from '../types/finance';
import {
  calculateAsnMetrics,
  formatDurationYM,
  formatDurationYMD,
  formatTanggalIndo,
  isKepalaSekolahAsn,
  suggestDefaultBup,
  type AsnCalculationResult,
} from '../utils/asnCalculations';

export type KepegawaianDetailTarget =
  | { type: 'sekolah'; item: ProfilSekolahItem }
  | { type: 'guru'; item: ProfilGuruItem }
  | { type: 'tendik'; item: ProfilTendikItem };

interface KepegawaianDetailModalProps {
  detail: KepegawaianDetailTarget | null;
  onClose: () => void;
  onEditSekolah: (item: ProfilSekolahItem) => void;
  onEditGuru: (item: ProfilGuruItem) => void;
  onEditTendik: (item: ProfilTendikItem) => void;
}

function InfoTile({
  label,
  value,
  mono = false,
  className = '',
}: {
  label: string;
  value: string;
  mono?: boolean;
  className?: string;
}) {
  return (
    <div
      className={`rounded-xl border border-slate-200/90 dark:border-white/10 bg-white dark:bg-slate-800/40 px-3.5 py-2.5 ${className}`}
    >
      <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 leading-tight">
        {label}
      </p>
      <p
        className={`text-xs sm:text-[13px] font-semibold text-slate-900 dark:text-white mt-1 break-words ${
          mono ? 'font-mono tabular-nums' : ''
        }`}
      >
        {value.trim() ? value : '—'}
      </p>
    </div>
  );
}

function AsnRetirementBreakdown({ calc }: { calc: AsnCalculationResult }) {
  return (
    <div>
      <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2.5">
        Perhitungan Masa Kerja &amp; Pensiun ASN
      </h4>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {calc.golongan && (
          <InfoTile label="Golongan / Pangkat Terakhir" value={calc.golongan} />
        )}
        <InfoTile
          label={`Tanggal Lahir (${
            calc.tanggalLahirSource === 'nip'
              ? 'dari NIP'
              : calc.tanggalLahirSource === 'ttl'
                ? 'dari TTL'
                : calc.tanggalLahirSource === 'manual'
                  ? 'Manual'
                  : 'Belum diisi'
          })`}
          value={
            calc.tanggalLahir
              ? `${formatTanggalIndo(calc.tanggalLahir, true)} · BUP ${calc.bup} Th`
              : '—'
          }
          mono
        />
        <InfoTile
          label="TMT Pensiun (BUP)"
          value={formatTanggalIndo(calc.tmtPensiun, true)}
          mono
        />
        <InfoTile
          label="Sisa Masa Kerja Menjelang Pensiun"
          value={
            calc.tmtPensiun
              ? calc.isSudahPensiun
                ? 'Sudah Memasuki BUP'
                : formatDurationYMD(calc.sisaMenjelangPensiun)
              : '—'
          }
          mono
        />
        <InfoTile
          label={
            calc.tmtCpnsResolved
              ? `Masa Kerja PNS (TMT ${formatTanggalIndo(calc.tmtCpnsResolved, true)})`
              : 'Masa Kerja PNS'
          }
          value={formatDurationYMD(calc.masaKerjaPns)}
          mono
        />
        <InfoTile
          label={
            calc.masaKerjaGolonganSource === 'sk-terakhir'
              ? 'Masa Kerja Golongan (Sesuai SK)'
              : 'Masa Kerja Golongan (Est. CPNS)'
          }
          value={formatDurationYMD(calc.masaKerjaGolongan)}
          mono
        />
        <InfoTile
          label={
            calc.tmtGolonganTerakhir
              ? `MK Kepangkatan Terakhir (TMT ${formatTanggalIndo(calc.tmtGolonganTerakhir, true)})`
              : 'Masa Kerja Kepangkatan Terakhir'
          }
          value={formatDurationYMD(calc.masaKerjaKepangkatanTerakhir)}
          mono
        />
        <InfoTile
          label="Masa Kerja Pensiun (Total sampai BUP)"
          value={formatDurationYM(calc.masaKerjaPensiun)}
          mono
        />
        <InfoTile
          label="Proyeksi MKG Saat Pensiun"
          value={formatDurationYM(calc.proyeksiMkgPensiun)}
          mono
        />
      </div>
    </div>
  );
}

export function KepegawaianDetailModal({
  detail,
  onClose,
  onEditSekolah,
  onEditGuru,
  onEditTendik,
}: KepegawaianDetailModalProps) {
  useEffect(() => {
    if (!detail) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [detail, onClose]);

  if (!detail || typeof document === 'undefined') return null;

  const isSekolah = detail.type === 'sekolah';
  const isGuru = detail.type === 'guru';

  const headerTitle = isSekolah
    ? 'Detail Sekolah'
    : isGuru
      ? 'Detail Guru'
      : 'Detail Tendik';

  const headerSubtitle = isSekolah
    ? 'Lihat detail informasi profil sekolah'
    : isGuru
      ? 'Lihat detail informasi profil guru'
      : 'Lihat detail informasi tenaga kependidikan';

  const handleEditClick = () => {
    onClose();
    if (detail.type === 'sekolah') {
      onEditSekolah(detail.item);
    } else if (detail.type === 'guru') {
      onEditGuru(detail.item);
    } else {
      onEditTendik(detail.item);
    }
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="kepegawaian-detail-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-sm p-3 sm:p-5 overflow-y-auto"
    >
      <div className="w-full max-w-3xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-white/10 shadow-2xl overflow-hidden my-auto">
        {/* Header */}
        <div className="px-5 sm:px-6 py-4 border-b border-slate-200/80 dark:border-white/10 flex items-start justify-between gap-4 bg-white dark:bg-slate-900">
          <div>
            <h3
              id="kepegawaian-detail-title"
              className="font-display font-bold text-base sm:text-lg text-slate-900 dark:text-white leading-snug"
            >
              {headerTitle}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {headerSubtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup detail informasi"
            className="p-1.5 rounded-lg text-slate-500 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Detail Body */}
        <div className="p-5 sm:p-6 bg-white dark:bg-slate-900 space-y-5 max-h-[72vh] overflow-y-auto">
          {detail.type === 'sekolah' && (
            <>
              <div>
                <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2.5">
                  Data Sekolah
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <InfoTile label="Nama Sekolah" value={detail.item.namaSekolah} />
                  <InfoTile label="NPSN" value={detail.item.npsn} mono />
                  <InfoTile label="Status" value={detail.item.status} />
                  <InfoTile label="Kepala Sekolah" value={detail.item.namaKepalaSekolah} />
                  <InfoTile label="NIP Kepala Sekolah" value={detail.item.nipKepalaSekolah} mono />
                  <InfoTile
                    label="Status Kepala Sekolah"
                    value={detail.item.statusKepalaSekolah ?? ''}
                  />
                  <InfoTile label="Golongan / Jabatan" value={detail.item.golonganJabatan} />
                </div>
              </div>

              <div>
                <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2.5">
                  Wilayah &amp; Pembinaan
                </h4>
                <div className="space-y-2.5">
                  <InfoTile label="Alamat Lengkap" value={detail.item.alamat} />
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                    <InfoTile label="Gugus" value={detail.item.gugus} />
                    <InfoTile label="Nama Pengawas" value={detail.item.namaPengawas} />
                    <InfoTile label="NIP Pengawas" value={detail.item.nipPengawas} mono />
                    <InfoTile label="Kecamatan" value="Selaawi, Kab. Garut" />
                  </div>
                </div>
              </div>

              {isKepalaSekolahAsn(detail.item) && (
                <AsnRetirementBreakdown
                  calc={calculateAsnMetrics({
                    nip: detail.item.nipKepalaSekolah,
                    tanggalLahir: detail.item.kepsekTanggalLahir,
                    bup: detail.item.kepsekBup,
                    defaultBup: 60,
                    tmtCpns: detail.item.kepsekTmtCpns,
                    tmtPns: detail.item.kepsekTmtPns,
                    golongan: detail.item.golonganJabatan,
                    tmtGolonganTerakhir: detail.item.kepsekTmtGolongan,
                    mkgSkTahun: detail.item.kepsekMkgSkTahun,
                    mkgSkBulan: detail.item.kepsekMkgSkBulan,
                    pmkTahun: detail.item.kepsekPmkTahun,
                    pmkBulan: detail.item.kepsekPmkBulan,
                  })}
                />
              )}

              <div>
                <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2.5">
                  Keaktifan &amp; Status Sekolah
                </h4>
                <div className="rounded-xl border border-slate-200/90 dark:border-white/10 bg-white dark:bg-slate-800/40 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start sm:items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5 flex items-center justify-center shrink-0 text-slate-600 dark:text-slate-300">
                      <Award className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30">
                          Sekolah · {detail.item.status}
                        </span>
                        {detail.item.gugus && (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30">
                            {detail.item.gugus}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 truncate">
                        NPSN {detail.item.npsn || '—'} · Pengawas: {detail.item.namaPengawas || '—'}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleEditClick}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-white/5 hover:bg-slate-50 dark:hover:bg-white/10 text-xs font-semibold text-slate-800 dark:text-white shrink-0 transition-colors"
                  >
                    <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Edit Sekolah</span>
                  </button>
                </div>
              </div>
            </>
          )}

          {detail.type === 'guru' && (
            <>
              <div>
                <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2.5">
                  Data Pribadi
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <InfoTile label="Nama Lengkap" value={detail.item.nama} />
                  <InfoTile label="NIP / NUPTK" value={detail.item.nip} mono />
                  <InfoTile label="Tempat Tanggal Lahir" value={detail.item.tempatTanggalLahir} />
                  <InfoTile label="Status" value={detail.item.status} />
                  <InfoTile label="Agama" value={detail.item.agama} />
                  <InfoTile label="Pendidikan Terakhir" value={detail.item.pendidikanTerakhir} />
                </div>
              </div>

              <div>
                <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2.5">
                  Penugasan &amp; Sertifikasi
                </h4>
                <div className="space-y-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <InfoTile
                      label="Asal Sekolah / Unit Kerja"
                      value={detail.item.asalSekolah ?? ''}
                    />
                    <InfoTile label="Jenis PTK" value={detail.item.jenisPtk} />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <InfoTile
                      label="Tahun Sertifikasi"
                      value={detail.item.tahunSertifikasi || 'Belum Sertifikasi'}
                      mono={Boolean(detail.item.tahunSertifikasi)}
                    />
                    <InfoTile label="Unit Wilayah" value="Kec. Selaawi" />
                    <InfoTile label="Kabupaten" value="Kab. Garut" />
                  </div>
                </div>
              </div>

              {detail.item.status === 'ASN' && (
                <AsnRetirementBreakdown
                  calc={calculateAsnMetrics({
                    nip: detail.item.nip,
                    tempatTanggalLahir: detail.item.tempatTanggalLahir,
                    tanggalLahir: detail.item.tanggalLahir,
                    bup: detail.item.bup,
                    defaultBup: 60,
                    tmtCpns: detail.item.tmtCpns,
                    tmtPns: detail.item.tmtPns,
                    golongan: detail.item.golongan,
                    tmtGolonganTerakhir: detail.item.tmtGolonganTerakhir,
                    mkgSkTahun: detail.item.mkgSkTahun,
                    mkgSkBulan: detail.item.mkgSkBulan,
                    pmkTahun: detail.item.pmkTahun,
                    pmkBulan: detail.item.pmkBulan,
                  })}
                />
              )}

              <div>
                <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2.5">
                  Keaktifan &amp; Kepegawaian
                </h4>
                <div className="rounded-xl border border-slate-200/90 dark:border-white/10 bg-white dark:bg-slate-800/40 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start sm:items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5 flex items-center justify-center shrink-0 text-slate-600 dark:text-slate-300">
                      <Award className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30">
                          Guru · {detail.item.status}
                        </span>
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30">
                          {detail.item.jenisPtk}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 truncate">
                        {detail.item.pendidikanTerakhir} · Sertifikasi:{' '}
                        {detail.item.tahunSertifikasi || 'Belum'}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleEditClick}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-white/5 hover:bg-slate-50 dark:hover:bg-white/10 text-xs font-semibold text-slate-800 dark:text-white shrink-0 transition-colors"
                  >
                    <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Edit Guru</span>
                  </button>
                </div>
              </div>
            </>
          )}

          {detail.type === 'tendik' && (
            <>
              <div>
                <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2.5">
                  Data Pribadi
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <InfoTile label="Nama Lengkap" value={detail.item.nama} />
                  <InfoTile label="NIP / NUPTK" value={detail.item.nip} mono />
                  <InfoTile label="Tempat Tanggal Lahir" value={detail.item.tempatTanggalLahir} />
                  <InfoTile label="Status" value={detail.item.status} />
                  <InfoTile label="Agama" value={detail.item.agama} />
                  <InfoTile label="Pendidikan Terakhir" value={detail.item.pendidikanTerakhir} />
                </div>
              </div>

              <div>
                <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2.5">
                  Penugasan &amp; Wilayah
                </h4>
                <div className="space-y-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <InfoTile
                      label="Asal Sekolah / Unit Kerja"
                      value={detail.item.asalSekolah ?? ''}
                    />
                    <InfoTile label="Jenis PTK" value={detail.item.jenisPtk} />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <InfoTile label="Provinsi" value="Jawa Barat" />
                    <InfoTile label="Kabupaten" value="Kab. Garut" />
                    <InfoTile label="Kecamatan" value="Selaawi" />
                  </div>
                </div>
              </div>

              {detail.item.status === 'ASN' && (
                <AsnRetirementBreakdown
                  calc={calculateAsnMetrics({
                    nip: detail.item.nip,
                    tempatTanggalLahir: detail.item.tempatTanggalLahir,
                    tanggalLahir: detail.item.tanggalLahir,
                    bup: detail.item.bup,
                    defaultBup: suggestDefaultBup(detail.item.jenisPtk),
                    tmtCpns: detail.item.tmtCpns,
                    tmtPns: detail.item.tmtPns,
                    golongan: detail.item.golongan,
                    tmtGolonganTerakhir: detail.item.tmtGolonganTerakhir,
                    mkgSkTahun: detail.item.mkgSkTahun,
                    mkgSkBulan: detail.item.mkgSkBulan,
                    pmkTahun: detail.item.pmkTahun,
                    pmkBulan: detail.item.pmkBulan,
                  })}
                />
              )}

              <div>
                <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2.5">
                  Keaktifan &amp; Kepegawaian
                </h4>
                <div className="rounded-xl border border-slate-200/90 dark:border-white/10 bg-white dark:bg-slate-800/40 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start sm:items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5 flex items-center justify-center shrink-0 text-slate-600 dark:text-slate-300">
                      <Award className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30">
                          Tendik · {detail.item.status}
                        </span>
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30">
                          {detail.item.jenisPtk}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 truncate">
                        Pendidikan: {detail.item.pendidikanTerakhir} · Agama: {detail.item.agama}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleEditClick}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-white/5 hover:bg-slate-50 dark:hover:bg-white/10 text-xs font-semibold text-slate-800 dark:text-white shrink-0 transition-colors"
                  >
                    <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Edit Tendik</span>
                  </button>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 sm:px-6 py-3.5 border-t border-slate-200/80 dark:border-white/10 bg-white dark:bg-slate-900 flex items-center justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[38px] px-5 py-2 rounded-lg bg-[#67081d] hover:bg-[#510617] text-white text-xs sm:text-sm font-semibold shadow-sm transition-colors"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
