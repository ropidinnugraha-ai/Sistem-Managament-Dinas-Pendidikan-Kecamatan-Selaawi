import { useEffect, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { Check, Plus, X } from 'lucide-react';
import type { BupOption, ProfilSekolahItem, SchoolItem } from '../types/finance';
import { parseAsnNipInfo } from '../utils/asnCalculations';
import { DAFTAR1_SCHOOL_PRESETS } from '../utils/daftar1Template';
import { formatRibuan } from '../utils/formatters';
import {
  GOLONGAN_JABATAN_OPTIONS,
  STATUS_KEPALA_SEKOLAH_OPTIONS,
  parseOptInt,
  sanitizeNipInput,
  validateNipField,
} from '../utils/kepegawaianHelpers';
import { findMasterKoranNominal } from '../utils/masterKoranSekolah';
import { canonicalizeSchoolName, normalizeSchoolKey } from '../utils/schoolMasterSync';
import { AsnSkFormSection } from './KepegawaianAsnSkSection';

interface KepegawaianSekolahModalProps {
  open: boolean;
  editItem: ProfilSekolahItem | null;
  assignedSchool: string | null;
  schools: SchoolItem[];
  schoolSuggestions: string[];
  onClose: () => void;
  onSave: (
    payload: Omit<ProfilSekolahItem, 'id'>,
    editId?: string,
    extra?: { nominalKoran?: number }
  ) => void;
  onNotify: (message: string, variant?: 'success' | 'error') => void;
}

export function KepegawaianSekolahModal({
  open,
  editItem,
  assignedSchool,
  schools,
  schoolSuggestions,
  onClose,
  onSave,
  onNotify,
}: KepegawaianSekolahModalProps) {
  const [skNama, setSkNama] = useState('');
  const [skNpsn, setSkNpsn] = useState('');
  const [skStatus, setSkStatus] = useState<'Negeri' | 'Swasta'>('Negeri');
  const [skKepsek, setSkKepsek] = useState('');
  const [skNipKepsek, setSkNipKepsek] = useState('');
  const [skStatusKepsek, setSkStatusKepsek] = useState<string>(STATUS_KEPALA_SEKOLAH_OPTIONS[0]);
  const [skGolonganJabatan, setSkGolonganJabatan] = useState<string>(GOLONGAN_JABATAN_OPTIONS[0]);
  const [skGugus, setSkGugus] = useState('');
  const [skNamaPengawas, setSkNamaPengawas] = useState('');
  const [skNipPengawas, setSkNipPengawas] = useState('');
  const [skAlamat, setSkAlamat] = useState('');
  const [skNominalKoran, setSkNominalKoran] = useState('');
  const [skKepsekTglLahir, setSkKepsekTglLahir] = useState('');
  const [skKepsekBup, setSkKepsekBup] = useState<BupOption>(60);
  const [skKepsekTmtCpns, setSkKepsekTmtCpns] = useState('');
  const [skKepsekTmtPns, setSkKepsekTmtPns] = useState('');
  const [skKepsekTmtGol, setSkKepsekTmtGol] = useState('');
  const [skKepsekMkgTh, setSkKepsekMkgTh] = useState('');
  const [skKepsekMkgBln, setSkKepsekMkgBln] = useState('');
  const [skKepsekPmkTh, setSkKepsekPmkTh] = useState('');
  const [skKepsekPmkBln, setSkKepsekPmkBln] = useState('');

  useEffect(() => {
    if (!open) return;
    if (editItem) {
      setSkNama(assignedSchool ?? editItem.namaSekolah);
      setSkNpsn(editItem.npsn);
      setSkStatus(editItem.status);
      setSkKepsek(editItem.namaKepalaSekolah);
      setSkNipKepsek(editItem.nipKepalaSekolah);
      setSkStatusKepsek(editItem.statusKepalaSekolah?.trim() || STATUS_KEPALA_SEKOLAH_OPTIONS[0]);
      setSkGolonganJabatan(editItem.golonganJabatan.trim() || GOLONGAN_JABATAN_OPTIONS[0]);
      setSkGugus(editItem.gugus);
      setSkNamaPengawas(editItem.namaPengawas);
      setSkNipPengawas(editItem.nipPengawas);
      setSkAlamat(editItem.alamat);
      setSkKepsekTglLahir(editItem.kepsekTanggalLahir ?? '');
      setSkKepsekBup(editItem.kepsekBup ?? 60);
      setSkKepsekTmtCpns(editItem.kepsekTmtCpns ?? '');
      setSkKepsekTmtPns(editItem.kepsekTmtPns ?? '');
      setSkKepsekTmtGol(editItem.kepsekTmtGolongan ?? '');
      setSkKepsekMkgTh(
        editItem.kepsekMkgSkTahun !== undefined ? String(editItem.kepsekMkgSkTahun) : ''
      );
      setSkKepsekMkgBln(
        editItem.kepsekMkgSkBulan !== undefined ? String(editItem.kepsekMkgSkBulan) : ''
      );
      setSkKepsekPmkTh(
        editItem.kepsekPmkTahun !== undefined ? String(editItem.kepsekPmkTahun) : ''
      );
      setSkKepsekPmkBln(
        editItem.kepsekPmkBulan !== undefined ? String(editItem.kepsekPmkBulan) : ''
      );
      const norm = normalizeSchoolKey(editItem.namaSekolah);
      const matchedSchool = schools.find((s) => normalizeSchoolKey(s.nama) === norm);
      const nominal = matchedSchool?.nominal ?? findMasterKoranNominal(editItem.namaSekolah) ?? 0;
      setSkNominalKoran(nominal > 0 ? formatRibuan(nominal) : '');
      return;
    }

    const scopedName = assignedSchool?.trim() || '';
    const norm = normalizeSchoolKey(scopedName);
    const preset = scopedName
      ? DAFTAR1_SCHOOL_PRESETS.find((p) => normalizeSchoolKey(p.namaSekolah) === norm)
      : undefined;
    const matchedSchool = scopedName
      ? schools.find((s) => normalizeSchoolKey(s.nama) === norm)
      : undefined;
    const suggestedNominal =
      matchedSchool?.nominal ?? (scopedName ? findMasterKoranNominal(scopedName) : undefined);

    setSkNama(scopedName);
    setSkNpsn(preset?.npsn ?? '');
    setSkStatus(preset?.statusSekolah === 'S' ? 'Swasta' : 'Negeri');
    setSkKepsek('');
    setSkNipKepsek('');
    setSkStatusKepsek(STATUS_KEPALA_SEKOLAH_OPTIONS[0]);
    setSkGolonganJabatan(GOLONGAN_JABATAN_OPTIONS[0]);
    setSkGugus('');
    setSkNamaPengawas('');
    setSkNipPengawas('');
    setSkAlamat('');
    setSkNominalKoran(
      suggestedNominal && suggestedNominal > 0 ? formatRibuan(suggestedNominal) : ''
    );
    setSkKepsekTglLahir('');
    setSkKepsekBup(60);
    setSkKepsekTmtCpns('');
    setSkKepsekTmtPns('');
    setSkKepsekTmtGol('');
    setSkKepsekMkgTh('');
    setSkKepsekMkgBln('');
    setSkKepsekPmkTh('');
    setSkKepsekPmkBln('');
  }, [open, editItem, assignedSchool, schools]);

  if (!open || typeof document === 'undefined') return null;

  const handleSekolahNameChange = (value: string) => {
    setSkNama(value);
    const norm = normalizeSchoolKey(value);
    const preset = DAFTAR1_SCHOOL_PRESETS.find(
      (p) => normalizeSchoolKey(p.namaSekolah) === norm
    );
    if (preset && !editItem) {
      if (!skNpsn.trim()) setSkNpsn(preset.npsn);
      setSkStatus(preset.statusSekolah === 'S' ? 'Swasta' : 'Negeri');
    }
    if (!editItem && !skNominalKoran.trim()) {
      const matchedSchool = schools.find((s) => normalizeSchoolKey(s.nama) === norm);
      const suggestedNominal = matchedSchool?.nominal ?? findMasterKoranNominal(value);
      if (suggestedNominal && suggestedNominal > 0) {
        setSkNominalKoran(formatRibuan(suggestedNominal));
      }
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const namaSekolahFinal = canonicalizeSchoolName(assignedSchool ?? skNama);
    if (!namaSekolahFinal) {
      onNotify('Nama sekolah wajib diisi.', 'error');
      return;
    }
    if (!skNpsn.trim()) {
      onNotify('NPSN wajib diisi.', 'error');
      return;
    }
    if (!skKepsek.trim()) {
      onNotify('Nama Kepala Sekolah wajib diisi.', 'error');
      return;
    }
    const nipKepsekErr = validateNipField(skNipKepsek, 'NIP Kepala Sekolah');
    if (nipKepsekErr) {
      onNotify(nipKepsekErr, 'error');
      return;
    }
    if (!skStatusKepsek.trim()) {
      onNotify('Status Kepala Sekolah wajib dipilih.', 'error');
      return;
    }
    if (!skGolonganJabatan.trim()) {
      onNotify('Golongan/Jabatan wajib dipilih.', 'error');
      return;
    }
    if (!skGugus.trim()) {
      onNotify('Gugus wajib diisi.', 'error');
      return;
    }
    if (!skNamaPengawas.trim()) {
      onNotify('Nama Pengawas wajib diisi.', 'error');
      return;
    }
    const nipPengawasErr = validateNipField(skNipPengawas, 'NIP Pengawas');
    if (nipPengawasErr) {
      onNotify(nipPengawasErr, 'error');
      return;
    }
    if (!skAlamat.trim()) {
      onNotify('Alamat sekolah wajib diisi.', 'error');
      return;
    }
    if (!skNominalKoran.trim()) {
      onNotify('Besaran Koran / Bulan wajib diisi (isi 0 jika belum ada).', 'error');
      return;
    }
    const parsedNominal = Number(skNominalKoran.replace(/[^\d]/g, '')) || 0;
    onSave(
      {
        namaSekolah: namaSekolahFinal,
        npsn: skNpsn.trim(),
        status: skStatus,
        namaKepalaSekolah: skKepsek.trim(),
        nipKepalaSekolah: skNipKepsek.trim(),
        statusKepalaSekolah: skStatusKepsek.trim(),
        golonganJabatan: skGolonganJabatan.trim(),
        gugus: skGugus.trim(),
        namaPengawas: skNamaPengawas.trim(),
        nipPengawas: skNipPengawas.trim(),
        alamat: skAlamat.trim(),
        kepsekTanggalLahir: skKepsekTglLahir || undefined,
        kepsekBup: skKepsekBup,
        kepsekTmtCpns: skKepsekTmtCpns || undefined,
        kepsekTmtPns: skKepsekTmtPns || undefined,
        kepsekTmtGolongan: skKepsekTmtGol || undefined,
        kepsekMkgSkTahun: parseOptInt(skKepsekMkgTh, 50),
        kepsekMkgSkBulan: parseOptInt(skKepsekMkgBln, 11),
        kepsekPmkTahun: parseOptInt(skKepsekPmkTh, 40),
        kepsekPmkBulan: parseOptInt(skKepsekPmkBln, 11),
      },
      editItem?.id,
      parsedNominal > 0 ? { nominalKoran: parsedNominal } : undefined
    );
    onClose();
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-sekolah-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-sm p-4 overflow-y-auto"
    >
      <div className="w-full max-w-3xl glass-panel rounded-2xl p-6 my-auto shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3 mb-5 pb-3 border-b border-slate-200 dark:border-[#4B6073]">
          <div>
            <h3
              id="modal-sekolah-title"
              className="font-display font-bold text-base sm:text-lg text-black dark:text-white"
            >
              {editItem ? 'Edit Profil Sekolah' : 'Tambah Profil Sekolah'}
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
              Isian data identitas sekolah: Nama Sekolah, NPSN, Status, Kepala Sekolah, Status Kepala Sekolah, Golongan/Jabatan, Gugus, Nama Pengawas, NIP Pengawas, dan Alamat
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup formulir profil sekolah"
            className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-12 gap-3.5">
          <div className="md:col-span-5">
            <label
              htmlFor="sk-nama"
              className="block text-xs font-semibold text-black dark:text-white mb-1.5"
            >
              Nama Sekolah
            </label>
            <input
              id="sk-nama"
              type="text"
              list={assignedSchool ? undefined : 'kepegawaian-school-presets'}
              required
              readOnly={Boolean(assignedSchool)}
              autoFocus={!assignedSchool}
              value={assignedSchool ?? skNama}
              onChange={(e) => {
                if (!assignedSchool) handleSekolahNameChange(e.target.value);
              }}
              placeholder="Contoh: SDN 1 Selaawi"
              className={`w-full min-h-[40px] px-3 py-2 text-sm glass-input rounded-xl text-black dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0A7B8A]/35 ${
                assignedSchool ? 'opacity-80 cursor-not-allowed' : ''
              }`}
            />
            <datalist id="kepegawaian-school-presets">
              {schoolSuggestions.map((nama) => (
                <option key={nama} value={nama} />
              ))}
            </datalist>
          </div>

          <div className="md:col-span-3">
            <label
              htmlFor="sk-npsn"
              className="block text-xs font-semibold text-black dark:text-white mb-1.5"
            >
              NPSN <span className="text-rose-500">*</span>
            </label>
            <input
              id="sk-npsn"
              type="text"
              required
              value={skNpsn}
              onChange={(e) => setSkNpsn(e.target.value)}
              placeholder="Contoh: 20226702"
              className="w-full min-h-[40px] px-3 py-2 text-sm font-mono tabular-nums glass-input rounded-xl text-black dark:text-white placeholder:font-sans placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0A7B8A]/35"
            />
          </div>

          <div className="md:col-span-4">
            <label
              htmlFor="sk-status"
              className="block text-xs font-semibold text-black dark:text-white mb-1.5"
            >
              Status
            </label>
            <select
              id="sk-status"
              value={skStatus}
              onChange={(e) => setSkStatus(e.target.value as 'Negeri' | 'Swasta')}
              className="w-full min-h-[40px] px-3 py-2 text-sm glass-input rounded-xl text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0A7B8A]/35"
            >
              <option value="Negeri">Negeri</option>
              <option value="Swasta">Swasta</option>
            </select>
          </div>

          <div className="md:col-span-6">
            <label
              htmlFor="sk-kepsek"
              className="block text-xs font-semibold text-black dark:text-white mb-1.5"
            >
              Nama Kepala Sekolah <span className="text-rose-500">*</span>
            </label>
            <input
              id="sk-kepsek"
              type="text"
              required
              value={skKepsek}
              onChange={(e) => setSkKepsek(e.target.value)}
              placeholder="Nama lengkap & gelar"
              className="w-full min-h-[40px] px-3 py-2 text-sm glass-input rounded-xl text-black dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0A7B8A]/35"
            />
          </div>

          <div className="md:col-span-6">
            <label
              htmlFor="sk-nip-kepsek"
              className="block text-xs font-semibold text-black dark:text-white mb-1.5"
            >
              NIP Kepala Sekolah{' '}
              <span className="font-normal text-slate-500 dark:text-slate-400">
                (18 digit angka / kosong / -)
              </span>
            </label>
            <input
              id="sk-nip-kepsek"
              type="text"
              inputMode="numeric"
              maxLength={18}
              value={skNipKepsek}
              onChange={(e) => setSkNipKepsek(sanitizeNipInput(e.target.value))}
              placeholder="18 digit angka atau isi -"
              className="w-full min-h-[40px] px-3 py-2 text-sm font-mono tabular-nums glass-input rounded-xl text-black dark:text-white placeholder:font-sans placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0A7B8A]/35"
            />
          </div>

          <div className="md:col-span-3">
            <label
              htmlFor="sk-status-kepsek"
              className="block text-xs font-semibold text-black dark:text-white mb-1.5"
            >
              Status Kepala Sekolah
            </label>
            <select
              id="sk-status-kepsek"
              value={skStatusKepsek}
              onChange={(e) => setSkStatusKepsek(e.target.value)}
              className="w-full min-h-[40px] px-3 py-2 text-sm glass-input rounded-xl text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0A7B8A]/35"
            >
              {skStatusKepsek &&
                !STATUS_KEPALA_SEKOLAH_OPTIONS.includes(
                  skStatusKepsek as (typeof STATUS_KEPALA_SEKOLAH_OPTIONS)[number]
                ) && <option value={skStatusKepsek}>{skStatusKepsek}</option>}
              {STATUS_KEPALA_SEKOLAH_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-5">
            <label
              htmlFor="sk-golongan-jabatan"
              className="block text-xs font-semibold text-black dark:text-white mb-1.5"
            >
              Golongan/Jabatan
            </label>
            <select
              id="sk-golongan-jabatan"
              value={skGolonganJabatan}
              onChange={(e) => setSkGolonganJabatan(e.target.value)}
              className="w-full min-h-[40px] px-3 py-2 text-sm glass-input rounded-xl text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0A7B8A]/35"
            >
              {skGolonganJabatan &&
                !GOLONGAN_JABATAN_OPTIONS.includes(
                  skGolonganJabatan as (typeof GOLONGAN_JABATAN_OPTIONS)[number]
                ) && <option value={skGolonganJabatan}>{skGolonganJabatan}</option>}
              {GOLONGAN_JABATAN_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-4">
            <label
              htmlFor="sk-gugus"
              className="block text-xs font-semibold text-black dark:text-white mb-1.5"
            >
              Gugus <span className="text-rose-500">*</span>
            </label>
            <input
              id="sk-gugus"
              type="text"
              required
              value={skGugus}
              onChange={(e) => setSkGugus(e.target.value)}
              placeholder="Gugus I"
              className="w-full min-h-[40px] px-3 py-2 text-sm glass-input rounded-xl text-black dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0A7B8A]/35"
            />
          </div>

          <div className="md:col-span-4">
            <label
              htmlFor="sk-pengawas"
              className="block text-xs font-semibold text-black dark:text-white mb-1.5"
            >
              Nama Pengawas <span className="text-rose-500">*</span>
            </label>
            <input
              id="sk-pengawas"
              type="text"
              required
              value={skNamaPengawas}
              onChange={(e) => setSkNamaPengawas(e.target.value)}
              placeholder="Nama pengawas pembina"
              className="w-full min-h-[40px] px-3 py-2 text-sm glass-input rounded-xl text-black dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0A7B8A]/35"
            />
          </div>

          <div className="md:col-span-4">
            <label
              htmlFor="sk-nip-pengawas"
              className="block text-xs font-semibold text-black dark:text-white mb-1.5"
            >
              NIP Pengawas{' '}
              <span className="font-normal text-slate-500 dark:text-slate-400">
                (18 digit / -)
              </span>
            </label>
            <input
              id="sk-nip-pengawas"
              type="text"
              inputMode="numeric"
              maxLength={18}
              value={skNipPengawas}
              onChange={(e) => setSkNipPengawas(sanitizeNipInput(e.target.value))}
              placeholder="18 digit angka atau isi -"
              className="w-full min-h-[40px] px-3 py-2 text-sm font-mono tabular-nums glass-input rounded-xl text-black dark:text-white placeholder:font-sans placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0A7B8A]/35"
            />
          </div>

          <div className="md:col-span-4">
            <label
              htmlFor="sk-alamat"
              className="block text-xs font-semibold text-black dark:text-white mb-1.5"
            >
              Alamat <span className="text-rose-500">*</span>
            </label>
            <input
              id="sk-alamat"
              type="text"
              required
              value={skAlamat}
              onChange={(e) => setSkAlamat(e.target.value)}
              placeholder="Alamat lengkap sekolah"
              className="w-full min-h-[40px] px-3 py-2 text-sm glass-input rounded-xl text-black dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0A7B8A]/35"
            />
          </div>

          <div className="md:col-span-4">
            <label
              htmlFor="sk-nominal-koran"
              className="block text-xs font-semibold text-black dark:text-white mb-1.5"
            >
              Besaran Koran / Bulan (Rp) <span className="text-rose-500">*</span>
            </label>
            <input
              id="sk-nominal-koran"
              type="text"
              inputMode="numeric"
              required
              value={skNominalKoran}
              onChange={(e) => {
                const digits = e.target.value.replace(/[^\d]/g, '');
                setSkNominalKoran(digits ? formatRibuan(Number(digits)) : '');
              }}
              placeholder="Contoh: 185.000 (atau 0)"
              className="w-full min-h-[40px] px-3 py-2 text-sm font-mono tabular-nums glass-input rounded-xl text-black dark:text-white placeholder:font-sans placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0A7B8A]/35"
            />
          </div>

          <div className="md:col-span-8 flex items-end">
            <p className="text-[11px] text-slate-600 dark:text-slate-300 glass-inset rounded-xl px-3 py-2 w-full">
              <span className="font-semibold text-[#075A66] dark:text-[#4BE3F2]">
                Satu Data Induk:
              </span>{' '}
              Perubahan nama, status, NPSN, dan tarif koran otomatis tersinkron ke Daftar 1 &amp; Rekap Penerimaan SD.
            </p>
          </div>

          {skGolonganJabatan !== 'Non ASN' && (
            <AsnSkFormSection
              idPrefix="sk-kepsek"
              title="Data SK &amp; Masa Kerja ASN Kepala Sekolah"
              nipValue={skNipKepsek}
              showGolonganSelect={false}
              golonganValue={skGolonganJabatan}
              tanggalLahir={skKepsekTglLahir}
              onTanggalLahirChange={setSkKepsekTglLahir}
              bup={skKepsekBup}
              onBupChange={setSkKepsekBup}
              tmtCpns={skKepsekTmtCpns}
              onTmtCpnsChange={setSkKepsekTmtCpns}
              tmtPns={skKepsekTmtPns}
              onTmtPnsChange={setSkKepsekTmtPns}
              tmtGolongan={skKepsekTmtGol}
              onTmtGolonganChange={setSkKepsekTmtGol}
              mkgTh={skKepsekMkgTh}
              onMkgThChange={setSkKepsekMkgTh}
              mkgBln={skKepsekMkgBln}
              onMkgBlnChange={setSkKepsekMkgBln}
              pmkTh={skKepsekPmkTh}
              onPmkThChange={setSkKepsekPmkTh}
              pmkBln={skKepsekPmkBln}
              onPmkBlnChange={setSkKepsekPmkBln}
              onAutoFillFromNip={() => {
                const info = parseAsnNipInfo(skNipKepsek);
                if (info.tanggalLahir) setSkKepsekTglLahir(info.tanggalLahir);
                if (info.tmtPengangkatan) setSkKepsekTmtCpns(info.tmtPengangkatan);
              }}
            />
          )}

          <div className="md:col-span-12 flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-[#4B6073]">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[38px] px-4 py-2 glass-btn-secondary rounded-xl text-xs sm:text-sm font-medium text-black dark:text-white inline-flex items-center gap-1.5"
            >
              <X className="w-4 h-4" aria-hidden="true" />
              <span>Batal</span>
            </button>
            <button
              type="submit"
              className="min-h-[38px] px-4 py-2 glass-btn-primary rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5"
            >
              {editItem ? (
                <Check className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Plus className="w-4 h-4" aria-hidden="true" />
              )}
              <span>{editItem ? 'Simpan Perubahan' : 'Simpan Profil Sekolah'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
