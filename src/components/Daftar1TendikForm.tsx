import { useMemo, useState } from 'react';
import { Check, Plus, RotateCcw, X } from 'lucide-react';
import type {
  AsnNonAsnCount,
  Daftar1Item,
  GenderCount,
  ProfilSekolahItem,
  SchoolItem,
} from '../types/finance';
import {
  computeDaftar1RowSubtotals,
  getDefaultBulanTahun,
} from '../utils/daftar1Template';
import { getTodayIso } from '../utils/formatters';
import { buildUnifiedSchoolOptions, normalizeSchoolKey } from '../utils/schoolMasterSync';
import { SISWA_BULAN_OPTIONS } from './Daftar1SiswaPanel';
import { useDirectionalSlide } from '../hooks/useDirectionalSlide';
import { useSlidingPill } from '../hooks/useSlidingPill';
import { SlidingPillBackdrop } from './SlidingPill';

type FormSectionTab = 'status' | 'agama' | 'jenis-ptk' | 'pendidikan';

export const STATUS_ASN_ROWS: {
  key: keyof Daftar1Item['statusAsn'];
  label: string;
}[] = [
  { key: 'paruhWaktu', label: 'Paruh Waktu' },
  { key: 'gol1', label: 'GOL I' },
  { key: 'gol2', label: 'GOL II' },
  { key: 'gol3', label: 'GOL III' },
  { key: 'gol4', label: 'GOL IV' },
];

export const STATUS_NON_ASN_ROWS: {
  key: keyof Daftar1Item['statusNonAsn'];
  label: string;
}[] = [
  { key: 'tkk', label: 'TKK' },
  { key: 'pty', label: 'PTY' },
  { key: 'pttHonorer', label: 'PTT/HONORER' },
];

export const AGAMA_ROWS: {
  key: keyof Daftar1Item['agama'];
  label: string;
}[] = [
  { key: 'islam', label: 'ISLAM' },
  { key: 'kristen', label: 'KRISTEN' },
  { key: 'katolik', label: 'KATOLIK' },
  { key: 'hindu', label: 'HINDU' },
  { key: 'budha', label: 'BUDHA' },
  { key: 'konghucu', label: 'KONGHUCU' },
  { key: 'lainnya', label: 'LAINNYA' },
];

export const JENIS_PTK_ROWS: {
  key: keyof Daftar1Item['jenisPtk'];
  label: string;
}[] = [
  { key: 'tenagaAdministrasi', label: 'TENAGA ADMINISTRASI' },
  { key: 'penjaga', label: 'PENJAGA' },
  { key: 'pustakawan', label: 'PUSTAKAWAN' },
  { key: 'operator', label: 'OPERATOR *' },
];

export const PENDIDIKAN_ROWS: {
  key: keyof Daftar1Item['pendidikan'];
  label: string;
}[] = [
  { key: 'sd', label: 'SD SEDERAJAT' },
  { key: 'smp', label: 'SMP SEDERAJAT' },
  { key: 'sma', label: 'SMA SEDERAJAT' },
  { key: 'd2', label: 'D II' },
  { key: 'd3', label: 'D III' },
  { key: 'd4s1', label: 'D IV/S1' },
  { key: 's2', label: 'S2' },
  { key: 's3', label: 'S3' },
];

interface GenderInputRowProps {
  label: string;
  value: GenderCount;
  onChange: (next: GenderCount) => void;
}

function GenderInputRow({ label, value, onChange }: GenderInputRowProps) {
  const handleNum = (field: 'l' | 'p', raw: string) => {
    const parsed = raw === '' ? 0 : Math.max(0, Math.floor(Number(raw) || 0));
    onChange({ ...value, [field]: parsed });
  };

  return (
    <div className="glass-inset rounded-xl p-3 flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-black dark:text-white">{label}</span>
        <span className="text-[11px] font-mono font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
          Total: {value.l + value.p}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <label className="block rounded-lg bg-sky-50/85 dark:bg-sky-950/35 border border-sky-200/80 dark:border-sky-500/30 p-1.5">
          <span className="block text-[10px] font-bold text-sky-700 dark:text-sky-300 mb-0.5">
            L (Laki-laki)
          </span>
          <input
            type="number"
            min={0}
            step={1}
            value={value.l}
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => handleNum('l', e.target.value)}
            className="w-full min-h-[32px] px-2 py-1 text-xs font-mono font-bold tabular-nums bg-white/90 dark:bg-[#1A232D]/70 border border-sky-200 dark:border-sky-500/30 rounded-md text-sky-800 dark:text-sky-200 focus:outline-none focus:ring-2 focus:ring-sky-500/35"
          />
        </label>
        <label className="block rounded-lg bg-rose-50/85 dark:bg-rose-950/35 border border-rose-200/80 dark:border-rose-500/30 p-1.5">
          <span className="block text-[10px] font-bold text-rose-700 dark:text-rose-300 mb-0.5">
            P (Perempuan)
          </span>
          <input
            type="number"
            min={0}
            step={1}
            value={value.p}
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => handleNum('p', e.target.value)}
            className="w-full min-h-[32px] px-2 py-1 text-xs font-mono font-bold tabular-nums bg-white/90 dark:bg-[#1A232D]/70 border border-rose-200 dark:border-rose-500/30 rounded-md text-rose-800 dark:text-rose-200 focus:outline-none focus:ring-2 focus:ring-rose-500/35"
          />
        </label>
      </div>
    </div>
  );
}

interface AsnNonAsnInputRowProps {
  label: string;
  value: AsnNonAsnCount;
  onChange: (next: AsnNonAsnCount) => void;
}

function AsnNonAsnInputRow({ label, value, onChange }: AsnNonAsnInputRowProps) {
  const handleNum = (group: 'asn' | 'nonAsn', field: 'l' | 'p', raw: string) => {
    const parsed = raw === '' ? 0 : Math.max(0, Math.floor(Number(raw) || 0));
    onChange({
      ...value,
      [group]: { ...value[group], [field]: parsed },
    });
  };

  return (
    <div className="glass-inset rounded-xl p-3 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-black dark:text-white">{label}</span>
        <span className="text-[11px] font-mono font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
          ASN {value.asn.l + value.asn.p} · Non ASN {value.nonAsn.l + value.nonAsn.p}
        </span>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <label className="block rounded-lg bg-sky-50/85 dark:bg-sky-950/35 border border-sky-200/80 dark:border-sky-500/30 p-1.5">
          <span className="block text-[10px] font-bold text-sky-700 dark:text-sky-300 mb-0.5">
            ASN (L)
          </span>
          <input
            type="number"
            min={0}
            step={1}
            value={value.asn.l}
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => handleNum('asn', 'l', e.target.value)}
            className="w-full min-h-[32px] px-2 py-1 text-xs font-mono font-bold tabular-nums bg-white/90 dark:bg-[#1A232D]/70 border border-sky-200 dark:border-sky-500/30 rounded-md text-sky-800 dark:text-sky-200 focus:outline-none focus:ring-2 focus:ring-sky-500/35"
          />
        </label>
        <label className="block rounded-lg bg-rose-50/85 dark:bg-rose-950/35 border border-rose-200/80 dark:border-rose-500/30 p-1.5">
          <span className="block text-[10px] font-bold text-rose-700 dark:text-rose-300 mb-0.5">
            ASN (P)
          </span>
          <input
            type="number"
            min={0}
            step={1}
            value={value.asn.p}
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => handleNum('asn', 'p', e.target.value)}
            className="w-full min-h-[32px] px-2 py-1 text-xs font-mono font-bold tabular-nums bg-white/90 dark:bg-[#1A232D]/70 border border-rose-200 dark:border-rose-500/30 rounded-md text-rose-800 dark:text-rose-200 focus:outline-none focus:ring-2 focus:ring-rose-500/35"
          />
        </label>
        <label className="block rounded-lg bg-sky-50/85 dark:bg-sky-950/35 border border-sky-200/80 dark:border-sky-500/30 p-1.5">
          <span className="block text-[10px] font-bold text-sky-700 dark:text-sky-300 mb-0.5">
            NON ASN (L)
          </span>
          <input
            type="number"
            min={0}
            step={1}
            value={value.nonAsn.l}
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => handleNum('nonAsn', 'l', e.target.value)}
            className="w-full min-h-[32px] px-2 py-1 text-xs font-mono font-bold tabular-nums bg-white/90 dark:bg-[#1A232D]/70 border border-sky-200 dark:border-sky-500/30 rounded-md text-sky-800 dark:text-sky-200 focus:outline-none focus:ring-2 focus:ring-sky-500/35"
          />
        </label>
        <label className="block rounded-lg bg-rose-50/85 dark:bg-rose-950/35 border border-rose-200/80 dark:border-rose-500/30 p-1.5">
          <span className="block text-[10px] font-bold text-rose-700 dark:text-rose-300 mb-0.5">
            NON ASN (P)
          </span>
          <input
            type="number"
            min={0}
            step={1}
            value={value.nonAsn.p}
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => handleNum('nonAsn', 'p', e.target.value)}
            className="w-full min-h-[32px] px-2 py-1 text-xs font-mono font-bold tabular-nums bg-white/90 dark:bg-[#1A232D]/70 border border-rose-200 dark:border-rose-500/30 rounded-md text-rose-800 dark:text-rose-200 focus:outline-none focus:ring-2 focus:ring-rose-500/35"
          />
        </label>
      </div>
    </div>
  );
}

interface Daftar1TendikFormProps {
  assignedSchool?: string | null;
  schools: SchoolItem[];
  profilSekolahList?: ProfilSekolahItem[];
  editingId: string | null;
  formData: Omit<Daftar1Item, 'id'>;
  onChangeFormData: React.Dispatch<React.SetStateAction<Omit<Daftar1Item, 'id'>>>;
  onResetForm: () => void;
  onSave: (payload: Omit<Daftar1Item, 'id'>, editId?: string) => void;
  onNotify: (message: string, variant?: 'success' | 'error') => void;
  idPrefix?: string;
}

export function Daftar1TendikForm({
  assignedSchool = null,
  schools,
  profilSekolahList = [],
  editingId,
  formData,
  onChangeFormData,
  onResetForm,
  onSave,
  onNotify,
  idPrefix = 'd1',
}: Daftar1TendikFormProps) {
  const [formTab, setFormTab] = useState<FormSectionTab>('status');
  const formTabSlideClass = useDirectionalSlide(
    formTab,
    ['status', 'agama', 'jenis-ptk', 'pendidikan'] as const,
    'subtab'
  );
  const statusSekolahPill = useSlidingPill<'N' | 'S'>(formData.statusSekolah);

  const schoolOptions = useMemo(() => {
    const all = buildUnifiedSchoolOptions(profilSekolahList, schools, [
      {
        namaSekolah: formData.namaSekolah,
        statusSekolah: formData.statusSekolah,
        npsn: formData.npsn,
      },
    ]);
    if (!assignedSchool) return all;
    const key = normalizeSchoolKey(assignedSchool);
    const filtered = all.filter((opt) => normalizeSchoolKey(opt.namaSekolah) === key);
    if (filtered.length > 0) return filtered;
    return [
      {
        namaSekolah: assignedSchool.trim(),
        statusSekolah: formData.statusSekolah ?? 'N',
        npsn: formData.npsn ?? '',
        thPendirian: '',
      },
    ];
  }, [
    assignedSchool,
    profilSekolahList,
    schools,
    formData.namaSekolah,
    formData.statusSekolah,
    formData.npsn,
  ]);

  const currentSubtotals = useMemo(() => computeDaftar1RowSubtotals(formData), [formData]);
  const formTabPill = useSlidingPill<FormSectionTab>(formTab, [
    currentSubtotals.asnJml.l,
    currentSubtotals.asnJml.p,
    currentSubtotals.nonAsnJml.l,
    currentSubtotals.nonAsnJml.p,
    currentSubtotals.agamaJml.l,
    currentSubtotals.agamaJml.p,
    currentSubtotals.jenisPtkJml.asn.l,
    currentSubtotals.jenisPtkJml.nonAsn.l,
    currentSubtotals.pendidikanJml.asn.l,
    currentSubtotals.pendidikanJml.nonAsn.l,
  ]);

  const handleSelectSchoolPreset = (selectedName: string) => {
    if (assignedSchool) return;
    if (!selectedName) {
      onChangeFormData((prev) => ({ ...prev, namaSekolah: '', npsn: '' }));
      return;
    }
    const targetKey = normalizeSchoolKey(selectedName);
    const found = schoolOptions.find(
      (opt) => normalizeSchoolKey(opt.namaSekolah) === targetKey
    );
    if (found) {
      onChangeFormData((prev) => ({
        ...prev,
        namaSekolah: found.namaSekolah,
        statusSekolah: found.statusSekolah,
        npsn: found.npsn || prev.npsn,
      }));
    } else {
      onChangeFormData((prev) => ({ ...prev, namaSekolah: selectedName }));
    }
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleanedName = (assignedSchool ?? formData.namaSekolah).trim();
    if (!cleanedName) {
      onNotify('Nama sekolah pada Format Daftar 1 wajib diisi.', 'error');
      return;
    }
    const defaultPeriode = getDefaultBulanTahun();
    onSave(
      {
        ...formData,
        namaSekolah: cleanedName,
        npsn: formData.npsn.trim(),
        bulan: formData.bulan?.trim() || defaultPeriode.bulan,
        tahun: formData.tahun?.trim() || defaultPeriode.tahun,
        tanggalInput: formData.tanggalInput?.trim() || getTodayIso(),
      },
      editingId ?? undefined
    );
    onResetForm();
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {/* Baris Identitas Sekolah */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
        <div className="lg:col-span-8">
          <label
            htmlFor={`${idPrefix}-preset-select`}
            className="block text-xs font-semibold text-black dark:text-white mb-1"
          >
            Pilihan Sekolah (Format Daftar 1)
          </label>
          <select
            id={`${idPrefix}-preset-select`}
            required
            disabled={Boolean(assignedSchool)}
            value={
              assignedSchool
                ? schoolOptions[0]?.namaSekolah ?? assignedSchool
                : schoolOptions.find(
                    (opt) =>
                      normalizeSchoolKey(opt.namaSekolah) ===
                      normalizeSchoolKey(formData.namaSekolah)
                  )?.namaSekolah ?? ''
            }
            onChange={(e) => handleSelectSchoolPreset(e.target.value)}
            className="w-full min-h-[40px] px-3 py-2 text-sm glass-input rounded-xl text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0A7B8A]/35 disabled:opacity-80"
          >
            {!assignedSchool && <option value="">-- Pilih dari 29 Sekolah --</option>}
            {schoolOptions.map((opt) => (
              <option key={opt.namaSekolah} value={opt.namaSekolah}>
                {opt.namaSekolah} ({opt.statusSekolah})
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-2">
          <span className="block text-xs font-semibold text-black dark:text-white mb-1">
            STATUS (N / S) <span className="text-[10px] font-normal text-slate-500 dark:text-slate-400">(Tersinkron)</span>
          </span>
          <div
            ref={statusSekolahPill.containerRef}
            title="Tersinkron otomatis dari Data Profil Sekolah"
            className="relative grid grid-cols-2 gap-1 p-1 glass-inset rounded-xl min-h-[40px] opacity-80 cursor-not-allowed bg-slate-100/70 dark:bg-slate-800/50"
          >
            <SlidingPillBackdrop
              pillStyle={statusSekolahPill.pillStyle}
              roundedClass="rounded-lg"
            />
            <button
              ref={statusSekolahPill.setItemRef('N')}
              type="button"
              disabled
              aria-disabled="true"
              className={`relative z-10 rounded-lg text-xs font-semibold transition-all duration-250 cursor-not-allowed ${
                formData.statusSekolah === 'N'
                  ? `${statusSekolahPill.pillStyle.visible ? '' : 'glass-tab-active'} text-[#111418] dark:text-[#0B0F13]`
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              N
            </button>
            <button
              ref={statusSekolahPill.setItemRef('S')}
              type="button"
              disabled
              aria-disabled="true"
              className={`relative z-10 rounded-lg text-xs font-semibold transition-all duration-250 cursor-not-allowed ${
                formData.statusSekolah === 'S'
                  ? `${statusSekolahPill.pillStyle.visible ? '' : 'glass-tab-active'} text-[#111418] dark:text-[#0B0F13]`
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              S
            </button>
          </div>
        </div>

        <div className="lg:col-span-2">
          <label
            htmlFor={`${idPrefix}-npsn`}
            className="block text-xs font-semibold text-black dark:text-white mb-1"
          >
            NPSN <span className="text-[10px] font-normal text-slate-500 dark:text-slate-400">(Tersinkron)</span>
          </label>
          <input
            id={`${idPrefix}-npsn`}
            type="text"
            maxLength={20}
            readOnly
            tabIndex={-1}
            title="Tersinkron otomatis dari Data Profil Sekolah"
            placeholder="20226702"
            value={formData.npsn}
            className="w-full min-h-[40px] px-3 py-2 text-sm font-mono tabular-nums glass-input rounded-xl text-slate-700 dark:text-slate-300 bg-slate-100/80 dark:bg-slate-800/50 cursor-not-allowed opacity-85 focus:outline-none"
          />
        </div>

        <div className="lg:col-span-4">
          <label
            htmlFor={`${idPrefix}-bulan`}
            className="block text-xs font-semibold text-black dark:text-white mb-1"
          >
            BULAN DATA
          </label>
          <select
            id={`${idPrefix}-bulan`}
            value={formData.bulan || getDefaultBulanTahun().bulan}
            onChange={(e) =>
              onChangeFormData((prev) => ({ ...prev, bulan: e.target.value }))
            }
            className="w-full min-h-[40px] px-3 py-2 text-sm glass-input rounded-xl text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0A7B8A]/35"
          >
            {SISWA_BULAN_OPTIONS.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-4">
          <label
            htmlFor={`${idPrefix}-tahun`}
            className="block text-xs font-semibold text-black dark:text-white mb-1"
          >
            TAHUN
          </label>
          <input
            id={`${idPrefix}-tahun`}
            type="number"
            min={2020}
            max={2100}
            value={formData.tahun || getDefaultBulanTahun().tahun}
            onChange={(e) =>
              onChangeFormData((prev) => ({ ...prev, tahun: e.target.value }))
            }
            className="w-full min-h-[40px] px-3 py-2 text-sm font-mono tabular-nums glass-input rounded-xl text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0A7B8A]/35"
          />
        </div>

        <div className="lg:col-span-4">
          <label
            htmlFor={`${idPrefix}-tanggal-input`}
            className="block text-xs font-semibold text-black dark:text-white mb-1"
          >
            TANGGAL INPUT
          </label>
          <input
            id={`${idPrefix}-tanggal-input`}
            type="date"
            value={formData.tanggalInput || getTodayIso()}
            onChange={(e) =>
              onChangeFormData((prev) => ({ ...prev, tanggalInput: e.target.value }))
            }
            className="w-full min-h-[40px] px-3 py-2 text-sm font-mono tabular-nums glass-input rounded-xl text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0A7B8A]/35"
          />
        </div>
      </div>

      {/* Pilihan Kategori Isian Tendik (4 Bagian Format Daftar 1) */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div
            ref={formTabPill.containerRef}
            role="tablist"
            aria-label="Bagian Isian Daftar 1"
            className="relative inline-flex flex-wrap items-center gap-1 p-1 glass-inset rounded-xl"
          >
            <SlidingPillBackdrop pillStyle={formTabPill.pillStyle} roundedClass="rounded-lg" />
            {(
              [
                {
                  id: 'status',
                  label: `1. Status (ASN ${currentSubtotals.asnJml.l + currentSubtotals.asnJml.p} · Non ASN ${currentSubtotals.nonAsnJml.l + currentSubtotals.nonAsnJml.p})`,
                },
                {
                  id: 'agama',
                  label: `2. Agama (${currentSubtotals.agamaJml.l + currentSubtotals.agamaJml.p})`,
                },
                {
                  id: 'jenis-ptk',
                  label: `3. Jenis PTK (${currentSubtotals.jenisPtkJml.asn.l + currentSubtotals.jenisPtkJml.asn.p + currentSubtotals.jenisPtkJml.nonAsn.l + currentSubtotals.jenisPtkJml.nonAsn.p})`,
                },
                {
                  id: 'pendidikan',
                  label: `4. Pendidikan Terakhir (${currentSubtotals.pendidikanJml.asn.l + currentSubtotals.pendidikanJml.asn.p + currentSubtotals.pendidikanJml.nonAsn.l + currentSubtotals.pendidikanJml.nonAsn.p})`,
                },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                ref={formTabPill.setItemRef(tab.id)}
                type="button"
                role="tab"
                aria-selected={formTab === tab.id}
                onClick={() => setFormTab(tab.id)}
                className={`relative z-10 min-h-[34px] px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-250 ease-[cubic-bezier(0.32,0.72,0,1)] active:scale-[0.96] ${
                  formTab === tab.id
                    ? `${formTabPill.pillStyle.visible ? '' : 'glass-tab-active'} text-[#111418] dark:text-[#0B0F13] font-bold`
                    : 'text-slate-700 dark:text-slate-300 hover:text-black dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="text-xs font-medium text-slate-600 dark:text-slate-300 tabular-nums">
            Total Tendik Sekolah Ini:{' '}
            <span className="font-mono font-bold text-[#075A66] dark:text-[#4BE3F2]">
              {currentSubtotals.totalTendik}
            </span>
          </div>
        </div>

        <div key={formTab} className={formTabSlideClass}>
        {formTab === 'status' && (
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold uppercase tracking-wide text-[#075A66] dark:text-[#4BE3F2]">
                  STATUS — ASN
                </h4>
                <span className="text-xs font-mono font-semibold text-black dark:text-white tabular-nums">
                  JML ASN: L {currentSubtotals.asnJml.l} · P {currentSubtotals.asnJml.p}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {STATUS_ASN_ROWS.map((field) => (
                  <GenderInputRow
                    key={field.key}
                    label={field.label}
                    value={formData.statusAsn[field.key]}
                    onChange={(next) =>
                      onChangeFormData((prev) => ({
                        ...prev,
                        statusAsn: { ...prev.statusAsn, [field.key]: next },
                      }))
                    }
                  />
                ))}
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold uppercase tracking-wide text-[#075A66] dark:text-[#4BE3F2]">
                  STATUS — NON ASN
                </h4>
                <span className="text-xs font-mono font-semibold text-black dark:text-white tabular-nums">
                  JML NON ASN: L {currentSubtotals.nonAsnJml.l} · P{' '}
                  {currentSubtotals.nonAsnJml.p}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {STATUS_NON_ASN_ROWS.map((field) => (
                  <GenderInputRow
                    key={field.key}
                    label={field.label}
                    value={formData.statusNonAsn[field.key]}
                    onChange={(next) =>
                      onChangeFormData((prev) => ({
                        ...prev,
                        statusNonAsn: { ...prev.statusNonAsn, [field.key]: next },
                      }))
                    }
                  />
                ))}
              </div>
            </div>
          </div>
        )}

        {formTab === 'agama' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wide text-[#075A66] dark:text-[#4BE3F2]">
                TENAGA KEPENDIDIKAN — AGAMA
              </h4>
              <span className="text-xs font-mono font-semibold text-black dark:text-white tabular-nums">
                JUMLAH AGAMA: L {currentSubtotals.agamaJml.l} · P{' '}
                {currentSubtotals.agamaJml.p}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {AGAMA_ROWS.map((field) => (
                <GenderInputRow
                  key={field.key}
                  label={field.label}
                  value={formData.agama[field.key]}
                  onChange={(next) =>
                    onChangeFormData((prev) => ({
                      ...prev,
                      agama: { ...prev.agama, [field.key]: next },
                    }))
                  }
                />
              ))}
            </div>
          </div>
        )}

        {formTab === 'jenis-ptk' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-bold uppercase tracking-wide text-[#075A66] dark:text-[#4BE3F2]">
                TENAGA KEPENDIDIKAN — JENIS PTK
              </h4>
              <span className="text-xs font-mono font-semibold text-black dark:text-white tabular-nums">
                JUMLAH: ASN (L {currentSubtotals.jenisPtkJml.asn.l} / P{' '}
                {currentSubtotals.jenisPtkJml.asn.p}) · NON ASN (L{' '}
                {currentSubtotals.jenisPtkJml.nonAsn.l} / P{' '}
                {currentSubtotals.jenisPtkJml.nonAsn.p})
              </span>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              {JENIS_PTK_ROWS.map((field) => (
                <AsnNonAsnInputRow
                  key={field.key}
                  label={field.label}
                  value={formData.jenisPtk[field.key]}
                  onChange={(next) =>
                    onChangeFormData((prev) => ({
                      ...prev,
                      jenisPtk: { ...prev.jenisPtk, [field.key]: next },
                    }))
                  }
                />
              ))}
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-400 italic">
              * Operator yang tidak merangkap dengan guru
            </p>
          </div>
        )}

        {formTab === 'pendidikan' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-bold uppercase tracking-wide text-[#075A66] dark:text-[#4BE3F2]">
                TENAGA KEPENDIDIKAN — PENDIDIKAN TERAKHIR
              </h4>
              <span className="text-xs font-mono font-semibold text-black dark:text-white tabular-nums">
                JUMLAH: ASN (L {currentSubtotals.pendidikanJml.asn.l} / P{' '}
                {currentSubtotals.pendidikanJml.asn.p}) · NON ASN (L{' '}
                {currentSubtotals.pendidikanJml.nonAsn.l} / P{' '}
                {currentSubtotals.pendidikanJml.nonAsn.p})
              </span>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              {PENDIDIKAN_ROWS.map((field) => (
                <AsnNonAsnInputRow
                  key={field.key}
                  label={field.label}
                  value={formData.pendidikan[field.key]}
                  onChange={(next) =>
                    onChangeFormData((prev) => ({
                      ...prev,
                      pendidikan: { ...prev.pendidikan, [field.key]: next },
                    }))
                  }
                />
              ))}
            </div>
          </div>
        )}
        </div>
      </div>

      <div className="pt-2 flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 dark:border-[#4B6073]">
        <button
          type="button"
          onClick={onResetForm}
          className="min-h-[40px] px-4 py-2 glass-btn-secondary text-black dark:text-white text-xs sm:text-sm font-medium rounded-xl inline-flex items-center gap-1.5"
        >
          {editingId ? (
            <>
              <X className="w-4 h-4" aria-hidden="true" />
              <span>Batalkan Edit</span>
            </>
          ) : (
            <>
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reset Isian</span>
            </>
          )}
        </button>
        <button
          type="submit"
          className="min-h-[40px] px-5 py-2 glass-btn-primary text-xs sm:text-sm font-semibold rounded-xl inline-flex items-center gap-1.5"
        >
          {editingId ? (
            <Check className="w-4 h-4" aria-hidden="true" />
          ) : (
            <Plus className="w-4 h-4" aria-hidden="true" />
          )}
          <span>{editingId ? 'Simpan Perubahan' : 'Simpan ke Daftar 1 Tendik'}</span>
        </button>
      </div>
    </form>
  );
}
