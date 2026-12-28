import { Sparkles } from 'lucide-react';
import type { BupOption } from '../types/finance';
import {
  BUP_OPTIONS,
  GOLONGAN_ASN_OPTIONS,
  calculateAsnMetrics,
  formatDurationYM,
  formatTanggalIndo,
} from '../utils/asnCalculations';

export interface AsnSkFormSectionProps {
  idPrefix: string;
  title: string;
  nipValue: string;
  ttlText?: string;
  showGolonganSelect?: boolean;
  golonganValue: string;
  onGolonganChange?: (v: string) => void;
  tanggalLahir: string;
  onTanggalLahirChange: (v: string) => void;
  bup: BupOption;
  onBupChange: (v: BupOption) => void;
  tmtCpns: string;
  onTmtCpnsChange: (v: string) => void;
  tmtPns: string;
  onTmtPnsChange: (v: string) => void;
  tmtGolongan: string;
  onTmtGolonganChange: (v: string) => void;
  mkgTh: string;
  onMkgThChange: (v: string) => void;
  mkgBln: string;
  onMkgBlnChange: (v: string) => void;
  pmkTh: string;
  onPmkThChange: (v: string) => void;
  pmkBln: string;
  onPmkBlnChange: (v: string) => void;
  onAutoFillFromNip: () => void;
}

export function AsnSkFormSection({
  idPrefix,
  title,
  nipValue,
  ttlText,
  showGolonganSelect = false,
  golonganValue,
  onGolonganChange,
  tanggalLahir,
  onTanggalLahirChange,
  bup,
  onBupChange,
  tmtCpns,
  onTmtCpnsChange,
  tmtPns,
  onTmtPnsChange,
  tmtGolongan,
  onTmtGolonganChange,
  mkgTh,
  onMkgThChange,
  mkgBln,
  onMkgBlnChange,
  pmkTh,
  onPmkThChange,
  pmkBln,
  onPmkBlnChange,
  onAutoFillFromNip,
}: AsnSkFormSectionProps) {
  const preview = calculateAsnMetrics({
    nip: nipValue,
    tempatTanggalLahir: ttlText,
    tanggalLahir: tanggalLahir || undefined,
    bup,
    tmtCpns: tmtCpns || undefined,
    tmtPns: tmtPns || undefined,
    golongan: golonganValue,
    tmtGolonganTerakhir: tmtGolongan || undefined,
    mkgSkTahun: mkgTh !== '' ? Number(mkgTh) : undefined,
    mkgSkBulan: mkgBln !== '' ? Number(mkgBln) : undefined,
    pmkTahun: pmkTh !== '' ? Number(pmkTh) : undefined,
    pmkBulan: pmkBln !== '' ? Number(pmkBln) : undefined,
  });

  return (
    <div className="md:col-span-12 rounded-xl border border-slate-200 dark:border-[#566E83] bg-white/40 dark:bg-[#121A22] p-3.5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-bold text-black dark:text-white">{title}</p>
          <p className="text-[11px] text-slate-600 dark:text-slate-400">
            Kosongkan Tanggal Lahir/TMT CPNS jika ingin dibaca otomatis dari NIP 18 digit
          </p>
        </div>
        <button
          type="button"
          onClick={onAutoFillFromNip}
          disabled={nipValue.replace(/\D/g, '').length < 8}
          className="px-3 py-1.5 glass-btn-secondary rounded-lg text-[11px] font-semibold text-[#075A66] dark:text-[#4BE3F2] inline-flex items-center gap-1.5 disabled:opacity-40 whitespace-nowrap"
        >
          <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Isi Otomatis dari NIP</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
        {showGolonganSelect && onGolonganChange && (
          <div className="sm:col-span-4">
            <label
              htmlFor={`${idPrefix}-golongan`}
              className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1"
            >
              Golongan / Pangkat
            </label>
            <select
              id={`${idPrefix}-golongan`}
              value={golonganValue}
              onChange={(e) => onGolonganChange(e.target.value)}
              className="w-full min-h-[36px] px-2.5 py-1.5 text-xs glass-input rounded-lg text-black dark:text-white focus:outline-none"
            >
              <option value="">-- Pilih Golongan --</option>
              {golonganValue &&
                !GOLONGAN_ASN_OPTIONS.includes(
                  golonganValue as (typeof GOLONGAN_ASN_OPTIONS)[number]
                ) && <option value={golonganValue}>{golonganValue}</option>}
              {GOLONGAN_ASN_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="sm:col-span-4">
          <label
            htmlFor={`${idPrefix}-tgl-lahir`}
            className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1"
          >
            Tanggal Lahir (SK)
          </label>
          <input
            id={`${idPrefix}-tgl-lahir`}
            type="date"
            value={tanggalLahir}
            onChange={(e) => onTanggalLahirChange(e.target.value)}
            className="w-full min-h-[36px] px-2.5 py-1.5 text-xs font-mono tabular-nums glass-input rounded-lg text-black dark:text-white focus:outline-none"
          />
        </div>

        <div className={showGolonganSelect ? 'sm:col-span-4' : 'sm:col-span-8'}>
          <label
            htmlFor={`${idPrefix}-bup`}
            className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1"
          >
            Batas Usia Pensiun (BUP)
          </label>
          <select
            id={`${idPrefix}-bup`}
            value={bup}
            onChange={(e) => onBupChange(Number(e.target.value) as BupOption)}
            className="w-full min-h-[36px] px-2.5 py-1.5 text-xs glass-input rounded-lg text-black dark:text-white focus:outline-none"
          >
            {BUP_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-4">
          <label
            htmlFor={`${idPrefix}-tmt-cpns`}
            className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1"
          >
            TMT CPNS
          </label>
          <input
            id={`${idPrefix}-tmt-cpns`}
            type="date"
            value={tmtCpns}
            onChange={(e) => onTmtCpnsChange(e.target.value)}
            className="w-full min-h-[36px] px-2.5 py-1.5 text-xs font-mono tabular-nums glass-input rounded-lg text-black dark:text-white focus:outline-none"
          />
        </div>

        <div className="sm:col-span-4">
          <label
            htmlFor={`${idPrefix}-tmt-pns`}
            className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1"
          >
            TMT PNS (Opsional)
          </label>
          <input
            id={`${idPrefix}-tmt-pns`}
            type="date"
            value={tmtPns}
            onChange={(e) => onTmtPnsChange(e.target.value)}
            className="w-full min-h-[36px] px-2.5 py-1.5 text-xs font-mono tabular-nums glass-input rounded-lg text-black dark:text-white focus:outline-none"
          />
        </div>

        <div className="sm:col-span-4">
          <label
            htmlFor={`${idPrefix}-tmt-gol`}
            className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1"
          >
            TMT Kepangkatan Terakhir
          </label>
          <input
            id={`${idPrefix}-tmt-gol`}
            type="date"
            value={tmtGolongan}
            onChange={(e) => onTmtGolonganChange(e.target.value)}
            className="w-full min-h-[36px] px-2.5 py-1.5 text-xs font-mono tabular-nums glass-input rounded-lg text-black dark:text-white focus:outline-none"
          />
        </div>

        <div className="sm:col-span-3">
          <label
            htmlFor={`${idPrefix}-mkg-th`}
            className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1"
          >
            MKG SK (Th)
          </label>
          <input
            id={`${idPrefix}-mkg-th`}
            type="number"
            min={0}
            max={50}
            value={mkgTh}
            onChange={(e) => onMkgThChange(e.target.value)}
            placeholder="0"
            className="w-full min-h-[36px] px-2.5 py-1.5 text-xs font-mono tabular-nums glass-input rounded-lg text-black dark:text-white focus:outline-none"
          />
        </div>

        <div className="sm:col-span-3">
          <label
            htmlFor={`${idPrefix}-mkg-bln`}
            className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1"
          >
            MKG SK (Bln)
          </label>
          <input
            id={`${idPrefix}-mkg-bln`}
            type="number"
            min={0}
            max={11}
            value={mkgBln}
            onChange={(e) => onMkgBlnChange(e.target.value)}
            placeholder="0"
            className="w-full min-h-[36px] px-2.5 py-1.5 text-xs font-mono tabular-nums glass-input rounded-lg text-black dark:text-white focus:outline-none"
          />
        </div>

        <div className="sm:col-span-3">
          <label
            htmlFor={`${idPrefix}-pmk-th`}
            className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1"
          >
            PMK / Tambahan (Th)
          </label>
          <input
            id={`${idPrefix}-pmk-th`}
            type="number"
            min={0}
            max={40}
            value={pmkTh}
            onChange={(e) => onPmkThChange(e.target.value)}
            placeholder="0"
            className="w-full min-h-[36px] px-2.5 py-1.5 text-xs font-mono tabular-nums glass-input rounded-lg text-black dark:text-white focus:outline-none"
          />
        </div>

        <div className="sm:col-span-3">
          <label
            htmlFor={`${idPrefix}-pmk-bln`}
            className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1"
          >
            PMK / Tambahan (Bln)
          </label>
          <input
            id={`${idPrefix}-pmk-bln`}
            type="number"
            min={0}
            max={11}
            value={pmkBln}
            onChange={(e) => onPmkBlnChange(e.target.value)}
            placeholder="0"
            className="w-full min-h-[36px] px-2.5 py-1.5 text-xs font-mono tabular-nums glass-input rounded-lg text-black dark:text-white focus:outline-none"
          />
        </div>
      </div>

      {/* Live Preview */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-2 border-t border-slate-200 dark:border-[#4B6073] text-[11px]">
        <div>
          <span className="text-slate-500 dark:text-slate-400 block">TMT Pensiun</span>
          <span className="font-mono tabular-nums font-bold text-black dark:text-white">
            {formatTanggalIndo(preview.tmtPensiun, true)}
          </span>
        </div>
        <div>
          <span className="text-slate-500 dark:text-slate-400 block">MK PNS</span>
          <span className="font-mono tabular-nums font-bold text-black dark:text-white">
            {formatDurationYM(preview.masaKerjaPns)}
          </span>
        </div>
        <div>
          <span className="text-slate-500 dark:text-slate-400 block">MK Golongan</span>
          <span className="font-mono tabular-nums font-bold text-black dark:text-white">
            {formatDurationYM(preview.masaKerjaGolongan)}
          </span>
        </div>
        <div>
          <span className="text-slate-500 dark:text-slate-400 block">MK Pangkat Terakhir</span>
          <span className="font-mono tabular-nums font-bold text-black dark:text-white">
            {formatDurationYM(preview.masaKerjaKepangkatanTerakhir)}
          </span>
        </div>
        <div>
          <span className="text-slate-500 dark:text-slate-400 block">MK Pensiun</span>
          <span className="font-mono tabular-nums font-bold text-[#075A66] dark:text-[#4BE3F2]">
            {formatDurationYM(preview.masaKerjaPensiun)}
          </span>
        </div>
      </div>
    </div>
  );
}
