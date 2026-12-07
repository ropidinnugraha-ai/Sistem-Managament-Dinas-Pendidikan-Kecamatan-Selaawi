import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Calendar, Pencil, X } from 'lucide-react';
import type {
  AsnNonAsnCount,
  Daftar1GuruItem,
  Daftar1Item,
  Daftar1SiswaItem,
  GenderCount,
} from '../types/finance';
import {
  computeDaftar1GuruSubtotals,
  computeDaftar1RowSubtotals,
  computeDaftar1SiswaSubtotals,
} from '../utils/daftar1Template';

export type Daftar1DetailTarget =
  | { type: 'siswa'; item: Daftar1SiswaItem }
  | { type: 'guru'; item: Daftar1GuruItem }
  | { type: 'tendik'; item: Daftar1Item };

interface Daftar1DetailModalProps {
  detail: Daftar1DetailTarget | null;
  onClose: () => void;
  onEdit: (target: Daftar1DetailTarget) => void;
}

function LpMetricCard({ label, count }: { label: string; count: GenderCount }) {
  const total = count.l + count.p;
  return (
    <div className="rounded-xl border border-slate-200/80 dark:border-white/10 bg-slate-50/70 dark:bg-slate-800/40 p-2.5">
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <span className="text-[11px] font-semibold text-slate-800 dark:text-slate-200">
          {label}
        </span>
        <span className="text-[11px] font-mono font-bold text-slate-700 dark:text-slate-300 tabular-nums">
          Total {total}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-1.5 text-xs font-mono tabular-nums">
        <div className="rounded-lg bg-sky-50/90 dark:bg-sky-950/40 border border-sky-200/80 dark:border-sky-500/30 px-2 py-1 flex items-center justify-between">
          <span className="text-[10px] font-bold text-sky-700 dark:text-sky-300">L</span>
          <span className="font-bold text-sky-800 dark:text-sky-200">{count.l}</span>
        </div>
        <div className="rounded-lg bg-rose-50/90 dark:bg-rose-950/40 border border-rose-200/80 dark:border-rose-500/30 px-2 py-1 flex items-center justify-between">
          <span className="text-[10px] font-bold text-rose-700 dark:text-rose-300">P</span>
          <span className="font-bold text-rose-800 dark:text-rose-200">{count.p}</span>
        </div>
      </div>
    </div>
  );
}

function AsnNonAsnMetricCard({
  label,
  count,
}: {
  label: string;
  count: AsnNonAsnCount;
}) {
  return (
    <div className="rounded-xl border border-slate-200/80 dark:border-white/10 bg-slate-50/70 dark:bg-slate-800/40 p-2.5 space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold text-slate-800 dark:text-slate-200">
          {label}
        </span>
        <span className="text-[11px] font-mono font-bold text-slate-600 dark:text-slate-300 tabular-nums">
          ASN {count.asn.l + count.asn.p} · Non {count.nonAsn.l + count.nonAsn.p}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <span className="block text-[9px] font-bold uppercase text-blue-700 dark:text-blue-300 mb-0.5">
            ASN
          </span>
          <div className="grid grid-cols-2 gap-1 text-[11px] font-mono tabular-nums">
            <div className="rounded-md bg-sky-50/90 dark:bg-sky-950/40 border border-sky-200/80 dark:border-sky-500/30 px-1.5 py-0.5 flex items-center justify-between">
              <span className="font-bold text-sky-700 dark:text-sky-300">L</span>
              <span className="font-bold text-sky-900 dark:text-sky-100">{count.asn.l}</span>
            </div>
            <div className="rounded-md bg-rose-50/90 dark:bg-rose-950/40 border border-rose-200/80 dark:border-rose-500/30 px-1.5 py-0.5 flex items-center justify-between">
              <span className="font-bold text-rose-700 dark:text-rose-300">P</span>
              <span className="font-bold text-rose-900 dark:text-rose-100">{count.asn.p}</span>
            </div>
          </div>
        </div>
        <div>
          <span className="block text-[9px] font-bold uppercase text-emerald-700 dark:text-emerald-300 mb-0.5">
            Non ASN
          </span>
          <div className="grid grid-cols-2 gap-1 text-[11px] font-mono tabular-nums">
            <div className="rounded-md bg-sky-50/90 dark:bg-sky-950/40 border border-sky-200/80 dark:border-sky-500/30 px-1.5 py-0.5 flex items-center justify-between">
              <span className="font-bold text-sky-700 dark:text-sky-300">L</span>
              <span className="font-bold text-sky-900 dark:text-sky-100">{count.nonAsn.l}</span>
            </div>
            <div className="rounded-md bg-rose-50/90 dark:bg-rose-950/40 border border-rose-200/80 dark:border-rose-500/30 px-1.5 py-0.5 flex items-center justify-between">
              <span className="font-bold text-rose-700 dark:text-rose-300">P</span>
              <span className="font-bold text-rose-900 dark:text-rose-100">{count.nonAsn.p}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function Daftar1DetailModal({
  detail,
  onClose,
  onEdit,
}: Daftar1DetailModalProps) {
  useEffect(() => {
    if (!detail) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [detail, onClose]);

  if (!detail || typeof document === 'undefined') return null;

  const titleLabel =
    detail.type === 'siswa'
      ? 'Detail Daftar 1 — Siswa'
      : detail.type === 'guru'
        ? 'Detail Daftar 1 — Guru / Tenaga Pendidik'
        : 'Detail Daftar 1 — Non Guru / Tendik';

  const periodeText =
    detail.item.bulan && detail.item.tahun
      ? `${detail.item.bulan} ${detail.item.tahun}`
      : detail.item.bulan || detail.item.tahun || 'Belum diatur';

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="daftar1-detail-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-3 sm:p-5 overflow-y-auto"
    >
      <div className="w-full max-w-4xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-white/10 shadow-2xl overflow-hidden my-auto max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="px-5 sm:px-6 py-4 border-b border-slate-200/80 dark:border-white/10 flex items-start justify-between gap-4 shrink-0">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400">
              {titleLabel}
            </p>
            <h3
              id="daftar1-detail-title"
              className="font-display font-bold text-base sm:text-lg text-slate-900 dark:text-white mt-0.5"
            >
              {detail.item.namaSekolah}
            </h3>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-300 mt-1">
              <span>
                Status:{' '}
                <strong className="text-slate-900 dark:text-white">
                  {detail.item.statusSekolah === 'N' ? 'Negeri (N)' : 'Swasta (S)'}
                </strong>
              </span>
              <span className="font-mono">
                NPSN: <strong className="text-slate-900 dark:text-white">{detail.item.npsn || '—'}</strong>
              </span>
              <span className="inline-flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                Periode: <strong className="text-slate-900 dark:text-white">{periodeText}</strong>
              </span>
              {detail.type === 'siswa' && detail.item.thPendirian && (
                <span>
                  Th Pendirian:{' '}
                  <strong className="font-mono text-slate-900 dark:text-white">
                    {detail.item.thPendirian}
                  </strong>
                </span>
              )}
              {detail.type === 'siswa' && detail.item.noIzinOperasional && (
                <span>
                  Izin Ops:{' '}
                  <strong className="font-mono text-slate-900 dark:text-white">
                    {detail.item.noIzinOperasional}
                  </strong>
                </span>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup detail Daftar 1"
            className="min-w-[34px] min-h-[34px] inline-flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 transition-colors shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Legend L vs P */}
        <div className="px-5 sm:px-6 py-2 bg-slate-50/90 dark:bg-white/[0.03] border-b border-slate-200/70 dark:border-white/10 flex flex-wrap items-center gap-3 text-[11px] shrink-0">
          <span className="font-semibold text-slate-600 dark:text-slate-300">Keterangan Warna:</span>
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-sky-50 dark:bg-sky-950/50 border border-sky-200 dark:border-sky-500/30 text-sky-700 dark:text-sky-300 font-semibold">
            L = Laki-laki
          </span>
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 font-semibold">
            P = Perempuan
          </span>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-5 text-xs">
          {detail.type === 'siswa' && (() => {
            const sub = computeDaftar1SiswaSubtotals(detail.item);
            return (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div className="rounded-xl border border-blue-200 dark:border-blue-500/30 bg-blue-50/70 dark:bg-blue-950/30 p-3">
                    <p className="text-[10px] font-semibold text-blue-700 dark:text-blue-300">TOTAL SISWA</p>
                    <p className="text-lg font-mono font-bold text-blue-900 dark:text-white mt-0.5">
                      {sub.kelasTotal}
                    </p>
                  </div>
                  <div className="rounded-xl border border-sky-200 dark:border-sky-500/30 bg-sky-50/80 dark:bg-sky-950/30 p-3">
                    <p className="text-[10px] font-semibold text-sky-700 dark:text-sky-300">LAKI-LAKI (L)</p>
                    <p className="text-lg font-mono font-bold text-sky-900 dark:text-sky-100 mt-0.5">
                      {sub.kelasJml.l}
                    </p>
                  </div>
                  <div className="rounded-xl border border-rose-200 dark:border-rose-500/30 bg-rose-50/80 dark:bg-rose-950/30 p-3">
                    <p className="text-[10px] font-semibold text-rose-700 dark:text-rose-300">PEREMPUAN (P)</p>
                    <p className="text-lg font-mono font-bold text-rose-900 dark:text-rose-100 mt-0.5">
                      {sub.kelasJml.p}
                    </p>
                  </div>
                  <div className="rounded-xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/70 dark:bg-emerald-950/30 p-3">
                    <p className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">TOTAL ROMBEL</p>
                    <p className="text-lg font-mono font-bold text-emerald-900 dark:text-emerald-100 mt-0.5">
                      {sub.rombelJml}
                    </p>
                  </div>
                </div>

                <div>
                  <h4 className="font-bold text-xs uppercase tracking-wide text-slate-700 dark:text-slate-300 mb-2">
                    Kelas dan Jenis Kelamin
                  </h4>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    <LpMetricCard label="Kelas 1" count={detail.item.kelasJenisKelamin.k1} />
                    <LpMetricCard label="Kelas 2" count={detail.item.kelasJenisKelamin.k2} />
                    <LpMetricCard label="Kelas 3" count={detail.item.kelasJenisKelamin.k3} />
                    <LpMetricCard label="Kelas 4" count={detail.item.kelasJenisKelamin.k4} />
                    <LpMetricCard label="Kelas 5" count={detail.item.kelasJenisKelamin.k5} />
                    <LpMetricCard label="Kelas 6" count={detail.item.kelasJenisKelamin.k6} />
                  </div>
                </div>

                <div>
                  <h4 className="font-bold text-xs uppercase tracking-wide text-slate-700 dark:text-slate-300 mb-2">
                    Usia Siswa
                  </h4>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    <LpMetricCard label="< 7 Tahun" count={detail.item.usia.kurang7} />
                    <LpMetricCard label="8 Tahun" count={detail.item.usia.u8} />
                    <LpMetricCard label="9 Tahun" count={detail.item.usia.u9} />
                    <LpMetricCard label="10 Tahun" count={detail.item.usia.u10} />
                    <LpMetricCard label="11 Tahun" count={detail.item.usia.u11} />
                    <LpMetricCard label="> 12 Tahun" count={detail.item.usia.lebih12} />
                  </div>
                </div>

                <div>
                  <h4 className="font-bold text-xs uppercase tracking-wide text-slate-700 dark:text-slate-300 mb-2">
                    Agama
                  </h4>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <LpMetricCard label="Islam" count={detail.item.agama.islam} />
                    <LpMetricCard label="Kristen" count={detail.item.agama.kristen} />
                    <LpMetricCard label="Katolik" count={detail.item.agama.katolik} />
                    <LpMetricCard label="Hindu" count={detail.item.agama.hindu} />
                    <LpMetricCard label="Budha" count={detail.item.agama.budha} />
                    <LpMetricCard label="Konghucu" count={detail.item.agama.konghucu} />
                    <LpMetricCard label="Lainnya" count={detail.item.agama.lainnya} />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <h4 className="font-bold text-xs uppercase tracking-wide text-slate-700 dark:text-slate-300 mb-2">
                      Lulusan, Melanjutkan & Keluar
                    </h4>
                    <div className="grid grid-cols-2 gap-2">
                      <LpMetricCard label="Lulusan Th Lalu" count={detail.item.lulusanThSebelumnya} />
                      <LpMetricCard label="Melanjutkan" count={detail.item.melanjutkan} />
                      <LpMetricCard label="Mutasi" count={detail.item.keluar.mutasi} />
                      <LpMetricCard label="Putus Sekolah" count={detail.item.keluar.putusSekolah} />
                      <LpMetricCard label="Wafat" count={detail.item.keluar.wafat} />
                      <LpMetricCard label="Dikeluarkan" count={detail.item.keluar.dikeluarkan} />
                    </div>
                  </div>
                  <div className="space-y-4">
                    <div>
                      <h4 className="font-bold text-xs uppercase tracking-wide text-slate-700 dark:text-slate-300 mb-2">
                        Anak Berkebutuhan Khusus (ABK)
                      </h4>
                      <div className="grid grid-cols-3 gap-2">
                        <LpMetricCard label="< 7 Th" count={detail.item.abk.kurang7} />
                        <LpMetricCard label="7-12 Th" count={detail.item.abk.u7_12} />
                        <LpMetricCard label="> 12 Th" count={detail.item.abk.lebih12} />
                      </div>
                    </div>
                    <div>
                      <h4 className="font-bold text-xs uppercase tracking-wide text-slate-700 dark:text-slate-300 mb-2">
                        Rombongan Belajar (Rombel)
                      </h4>
                      <div className="grid grid-cols-6 gap-1.5 font-mono text-center">
                        {(
                          [
                            ['R1', detail.item.rombel.r1],
                            ['R2', detail.item.rombel.r2],
                            ['R3', detail.item.rombel.r3],
                            ['R4', detail.item.rombel.r4],
                            ['R5', detail.item.rombel.r5],
                            ['R6', detail.item.rombel.r6],
                          ] as const
                        ).map(([lbl, val]) => (
                          <div
                            key={lbl}
                            className="rounded-lg border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/70 dark:bg-emerald-950/30 py-2"
                          >
                            <span className="block text-[10px] text-emerald-700 dark:text-emerald-300 font-bold">
                              {lbl}
                            </span>
                            <span className="text-sm font-bold text-slate-900 dark:text-white">{val}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </>
            );
          })()}

          {detail.type === 'guru' && (() => {
            const sub = computeDaftar1GuruSubtotals(detail.item);
            return (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  <div className="rounded-xl border border-blue-200 dark:border-blue-500/30 bg-blue-50/70 dark:bg-blue-950/30 p-3">
                    <p className="text-[10px] font-semibold text-blue-700 dark:text-blue-300">TOTAL GURU</p>
                    <p className="text-lg font-mono font-bold text-blue-900 dark:text-white mt-0.5">
                      {sub.totalGuru}
                    </p>
                  </div>
                  <div className="rounded-xl border border-sky-200 dark:border-sky-500/30 bg-sky-50/80 dark:bg-sky-950/30 p-3">
                    <p className="text-[10px] font-semibold text-sky-700 dark:text-sky-300">LAKI-LAKI (L)</p>
                    <p className="text-lg font-mono font-bold text-sky-900 dark:text-sky-100 mt-0.5">
                      {sub.asnJml.l + sub.nonAsnJml.l}
                    </p>
                  </div>
                  <div className="rounded-xl border border-rose-200 dark:border-rose-500/30 bg-rose-50/80 dark:bg-rose-950/30 p-3">
                    <p className="text-[10px] font-semibold text-rose-700 dark:text-rose-300">PEREMPUAN (P)</p>
                    <p className="text-lg font-mono font-bold text-rose-900 dark:text-rose-100 mt-0.5">
                      {sub.asnJml.p + sub.nonAsnJml.p}
                    </p>
                  </div>
                </div>

                <div>
                  <h4 className="font-bold text-xs uppercase tracking-wide text-slate-700 dark:text-slate-300 mb-2">
                    Status Kepegawaian (ASN & Non ASN)
                  </h4>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <LpMetricCard label="Paruh Waktu" count={detail.item.statusAsn.paruhWaktu} />
                    <LpMetricCard label="IX" count={detail.item.statusAsn.ix} />
                    <LpMetricCard label="X" count={detail.item.statusAsn.x} />
                    <LpMetricCard label="Gol I" count={detail.item.statusAsn.gol1} />
                    <LpMetricCard label="Gol II" count={detail.item.statusAsn.gol2} />
                    <LpMetricCard label="Gol III" count={detail.item.statusAsn.gol3} />
                    <LpMetricCard label="Gol IV" count={detail.item.statusAsn.gol4} />
                    <LpMetricCard label="GBDT Prov" count={detail.item.statusNonAsn.gbdtProv} />
                    <LpMetricCard label="TKK" count={detail.item.statusNonAsn.tkk} />
                    <LpMetricCard label="GTY" count={detail.item.statusNonAsn.gty} />
                    <LpMetricCard label="GTT/Honorer" count={detail.item.statusNonAsn.gttHonorer} />
                  </div>
                </div>

                <div>
                  <h4 className="font-bold text-xs uppercase tracking-wide text-slate-700 dark:text-slate-300 mb-2">
                    Agama
                  </h4>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <LpMetricCard label="Islam" count={detail.item.agama.islam} />
                    <LpMetricCard label="Kristen" count={detail.item.agama.kristen} />
                    <LpMetricCard label="Katolik" count={detail.item.agama.katolik} />
                    <LpMetricCard label="Hindu" count={detail.item.agama.hindu} />
                    <LpMetricCard label="Budha" count={detail.item.agama.budha} />
                    <LpMetricCard label="Konghucu" count={detail.item.agama.konghucu} />
                    <LpMetricCard label="Lainnya" count={detail.item.agama.lainnya} />
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div>
                    <h4 className="font-bold text-xs uppercase tracking-wide text-slate-700 dark:text-slate-300 mb-2">
                      Jenis PTK
                    </h4>
                    <div className="space-y-2">
                      <AsnNonAsnMetricCard label="Guru Kelas" count={detail.item.jenisPtk.guruKelas} />
                      <AsnNonAsnMetricCard label="PAI" count={detail.item.jenisPtk.pai} />
                      <AsnNonAsnMetricCard label="PJOK" count={detail.item.jenisPtk.pjok} />
                      <AsnNonAsnMetricCard label="Bid. Studi Lainnya" count={detail.item.jenisPtk.bidStudiLainnya} />
                    </div>
                  </div>
                  <div>
                    <h4 className="font-bold text-xs uppercase tracking-wide text-slate-700 dark:text-slate-300 mb-2">
                      Sertifikasi
                    </h4>
                    <div className="space-y-2">
                      <AsnNonAsnMetricCard label="Guru Kelas" count={detail.item.sertifikasi.guruKelas} />
                      <AsnNonAsnMetricCard label="PAI" count={detail.item.sertifikasi.pai} />
                      <AsnNonAsnMetricCard label="PJOK" count={detail.item.sertifikasi.pjok} />
                      <AsnNonAsnMetricCard label="Bid. Studi Lainnya" count={detail.item.sertifikasi.bidStudiLainnya} />
                    </div>
                  </div>
                </div>

                <div>
                  <h4 className="font-bold text-xs uppercase tracking-wide text-slate-700 dark:text-slate-300 mb-2">
                    Pendidikan Terakhir
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                    <AsnNonAsnMetricCard label="SMA Sederajat" count={detail.item.pendidikan.sma} />
                    <AsnNonAsnMetricCard label="D II" count={detail.item.pendidikan.d2} />
                    <AsnNonAsnMetricCard label="D III" count={detail.item.pendidikan.d3} />
                    <AsnNonAsnMetricCard label="D IV / S1" count={detail.item.pendidikan.d4s1} />
                    <AsnNonAsnMetricCard label="S2" count={detail.item.pendidikan.s2} />
                    <AsnNonAsnMetricCard label="S3" count={detail.item.pendidikan.s3} />
                  </div>
                </div>
              </>
            );
          })()}

          {detail.type === 'tendik' && (() => {
            const sub = computeDaftar1RowSubtotals(detail.item);
            return (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  <div className="rounded-xl border border-blue-200 dark:border-blue-500/30 bg-blue-50/70 dark:bg-blue-950/30 p-3">
                    <p className="text-[10px] font-semibold text-blue-700 dark:text-blue-300">TOTAL TENDIK</p>
                    <p className="text-lg font-mono font-bold text-blue-900 dark:text-white mt-0.5">
                      {sub.totalTendik}
                    </p>
                  </div>
                  <div className="rounded-xl border border-sky-200 dark:border-sky-500/30 bg-sky-50/80 dark:bg-sky-950/30 p-3">
                    <p className="text-[10px] font-semibold text-sky-700 dark:text-sky-300">LAKI-LAKI (L)</p>
                    <p className="text-lg font-mono font-bold text-sky-900 dark:text-sky-100 mt-0.5">
                      {sub.asnJml.l + sub.nonAsnJml.l}
                    </p>
                  </div>
                  <div className="rounded-xl border border-rose-200 dark:border-rose-500/30 bg-rose-50/80 dark:bg-rose-950/30 p-3">
                    <p className="text-[10px] font-semibold text-rose-700 dark:text-rose-300">PEREMPUAN (P)</p>
                    <p className="text-lg font-mono font-bold text-rose-900 dark:text-rose-100 mt-0.5">
                      {sub.asnJml.p + sub.nonAsnJml.p}
                    </p>
                  </div>
                </div>

                <div>
                  <h4 className="font-bold text-xs uppercase tracking-wide text-slate-700 dark:text-slate-300 mb-2">
                    Status Kepegawaian (ASN & Non ASN)
                  </h4>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <LpMetricCard label="Paruh Waktu" count={detail.item.statusAsn.paruhWaktu} />
                    <LpMetricCard label="Gol I" count={detail.item.statusAsn.gol1} />
                    <LpMetricCard label="Gol II" count={detail.item.statusAsn.gol2} />
                    <LpMetricCard label="Gol III" count={detail.item.statusAsn.gol3} />
                    <LpMetricCard label="Gol IV" count={detail.item.statusAsn.gol4} />
                    <LpMetricCard label="TKK" count={detail.item.statusNonAsn.tkk} />
                    <LpMetricCard label="PTY" count={detail.item.statusNonAsn.pty} />
                    <LpMetricCard label="PTT/Honorer" count={detail.item.statusNonAsn.pttHonorer} />
                  </div>
                </div>

                <div>
                  <h4 className="font-bold text-xs uppercase tracking-wide text-slate-700 dark:text-slate-300 mb-2">
                    Agama
                  </h4>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <LpMetricCard label="Islam" count={detail.item.agama.islam} />
                    <LpMetricCard label="Kristen" count={detail.item.agama.kristen} />
                    <LpMetricCard label="Katolik" count={detail.item.agama.katolik} />
                    <LpMetricCard label="Hindu" count={detail.item.agama.hindu} />
                    <LpMetricCard label="Budha" count={detail.item.agama.budha} />
                    <LpMetricCard label="Konghucu" count={detail.item.agama.konghucu} />
                    <LpMetricCard label="Lainnya" count={detail.item.agama.lainnya} />
                  </div>
                </div>

                <div>
                  <h4 className="font-bold text-xs uppercase tracking-wide text-slate-700 dark:text-slate-300 mb-2">
                    Jenis PTK
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <AsnNonAsnMetricCard label="Tenaga Administrasi" count={detail.item.jenisPtk.tenagaAdministrasi} />
                    <AsnNonAsnMetricCard label="Penjaga" count={detail.item.jenisPtk.penjaga} />
                    <AsnNonAsnMetricCard label="Pustakawan" count={detail.item.jenisPtk.pustakawan} />
                    <AsnNonAsnMetricCard label="Operator *" count={detail.item.jenisPtk.operator} />
                  </div>
                </div>

                <div>
                  <h4 className="font-bold text-xs uppercase tracking-wide text-slate-700 dark:text-slate-300 mb-2">
                    Pendidikan Terakhir
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                    <AsnNonAsnMetricCard label="SD Sederajat" count={detail.item.pendidikan.sd} />
                    <AsnNonAsnMetricCard label="SMP Sederajat" count={detail.item.pendidikan.smp} />
                    <AsnNonAsnMetricCard label="SMA Sederajat" count={detail.item.pendidikan.sma} />
                    <AsnNonAsnMetricCard label="D II" count={detail.item.pendidikan.d2} />
                    <AsnNonAsnMetricCard label="D III" count={detail.item.pendidikan.d3} />
                    <AsnNonAsnMetricCard label="D IV / S1" count={detail.item.pendidikan.d4s1} />
                    <AsnNonAsnMetricCard label="S2" count={detail.item.pendidikan.s2} />
                    <AsnNonAsnMetricCard label="S3" count={detail.item.pendidikan.s3} />
                  </div>
                </div>
              </>
            );
          })()}
        </div>

        {/* Footer */}
        <div className="px-5 sm:px-6 py-3.5 border-t border-slate-200/80 dark:border-white/10 flex items-center justify-end gap-2 bg-slate-50/70 dark:bg-slate-900 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[38px] px-4 py-1.5 glass-btn-secondary text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-xl"
          >
            Tutup
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onEdit(detail);
            }}
            className="min-h-[38px] px-4 py-1.5 glass-btn-primary text-white text-xs font-semibold rounded-xl inline-flex items-center gap-1.5"
          >
            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Edit Data</span>
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
