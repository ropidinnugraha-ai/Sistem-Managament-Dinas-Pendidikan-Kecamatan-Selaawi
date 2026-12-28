import { useEffect, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { Calendar, Check, Plus, X } from 'lucide-react';
import type { BupOption, KepegawaianStatus, ProfilGuruItem } from '../types/finance';
import { parseAsnNipInfo } from '../utils/asnCalculations';
import {
  AGAMA_OPTIONS,
  JENIS_PTK_GURU_OPTIONS,
  PENDIDIKAN_GURU_OPTIONS,
  formatTempatTanggalLahir,
  openDatePickerById,
  parseOptInt,
  sanitizeNipInput,
  splitTempatTanggalLahir,
  validateNipField,
} from '../utils/kepegawaianHelpers';
import { canonicalizeSchoolName } from '../utils/schoolMasterSync';
import { AsnSkFormSection } from './KepegawaianAsnSkSection';

interface KepegawaianGuruModalProps {
  open: boolean;
  editItem: ProfilGuruItem | null;
  assignedSchool: string | null;
  onClose: () => void;
  onSave: (payload: Omit<ProfilGuruItem, 'id'>, editId?: string) => void;
  onNotify: (message: string, variant?: 'success' | 'error') => void;
}

export function KepegawaianGuruModal({
  open,
  editItem,
  assignedSchool,
  onClose,
  onSave,
  onNotify,
}: KepegawaianGuruModalProps) {
  const [grNama, setGrNama] = useState('');
  const [grNip, setGrNip] = useState('');
  const [grAsalSekolah, setGrAsalSekolah] = useState('');
  const [grTempatLahir, setGrTempatLahir] = useState('');
  const [grStatus, setGrStatus] = useState<KepegawaianStatus>('ASN');
  const [grAgama, setGrAgama] = useState('Islam');
  const [grJenisPtk, setGrJenisPtk] = useState('Guru Kelas');
  const [grPendidikan, setGrPendidikan] = useState('D4 / S1');
  const [grSertifikasi, setGrSertifikasi] = useState('');
  const [grTglLahir, setGrTglLahir] = useState('');
  const [grBup, setGrBup] = useState<BupOption>(60);
  const [grTmtCpns, setGrTmtCpns] = useState('');
  const [grTmtPns, setGrTmtPns] = useState('');
  const [grGolongan, setGrGolongan] = useState('');
  const [grTmtGol, setGrTmtGol] = useState('');
  const [grMkgTh, setGrMkgTh] = useState('');
  const [grMkgBln, setGrMkgBln] = useState('');
  const [grPmkTh, setGrPmkTh] = useState('');
  const [grPmkBln, setGrPmkBln] = useState('');

  useEffect(() => {
    if (!open) return;
    if (editItem) {
      const ttlParts = splitTempatTanggalLahir(editItem.tempatTanggalLahir, editItem.tanggalLahir);
      setGrNama(editItem.nama);
      setGrNip(sanitizeNipInput(editItem.nip));
      setGrAsalSekolah(assignedSchool ?? editItem.asalSekolah ?? '');
      setGrTempatLahir(ttlParts.tempat);
      setGrStatus(editItem.status);
      setGrAgama(editItem.agama);
      setGrJenisPtk(editItem.jenisPtk);
      setGrPendidikan(editItem.pendidikanTerakhir);
      setGrSertifikasi(editItem.tahunSertifikasi);
      setGrTglLahir(ttlParts.tanggalIso);
      setGrBup(editItem.bup ?? 60);
      setGrTmtCpns(editItem.tmtCpns ?? '');
      setGrTmtPns(editItem.tmtPns ?? '');
      setGrGolongan(editItem.golongan ?? '');
      setGrTmtGol(editItem.tmtGolonganTerakhir ?? '');
      setGrMkgTh(editItem.mkgSkTahun !== undefined ? String(editItem.mkgSkTahun) : '');
      setGrMkgBln(editItem.mkgSkBulan !== undefined ? String(editItem.mkgSkBulan) : '');
      setGrPmkTh(editItem.pmkTahun !== undefined ? String(editItem.pmkTahun) : '');
      setGrPmkBln(editItem.pmkBulan !== undefined ? String(editItem.pmkBulan) : '');
      return;
    }

    setGrNama('');
    setGrNip('');
    setGrAsalSekolah(assignedSchool ?? '');
    setGrTempatLahir('');
    setGrStatus('ASN');
    setGrAgama('Islam');
    setGrJenisPtk('Guru Kelas');
    setGrPendidikan('D4 / S1');
    setGrSertifikasi('');
    setGrTglLahir('');
    setGrBup(60);
    setGrTmtCpns('');
    setGrTmtPns('');
    setGrGolongan('');
    setGrTmtGol('');
    setGrMkgTh('');
    setGrMkgBln('');
    setGrPmkTh('');
    setGrPmkBln('');
  }, [open, editItem, assignedSchool]);

  if (!open || typeof document === 'undefined') return null;

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!grNama.trim()) {
      onNotify('Nama guru wajib diisi.', 'error');
      return;
    }
    const nipErr = validateNipField(grNip, 'NIP');
    if (nipErr) {
      onNotify(nipErr, 'error');
      return;
    }
    const asalFinal = canonicalizeSchoolName(assignedSchool ?? grAsalSekolah);
    if (!asalFinal) {
      onNotify('Asal Sekolah / Unit Kerja wajib diisi.', 'error');
      return;
    }
    if (!grTempatLahir.trim()) {
      onNotify('Tempat lahir wajib diisi.', 'error');
      return;
    }
    if (!grTglLahir.trim()) {
      onNotify('Tanggal lahir wajib dipilih melalui kalender.', 'error');
      return;
    }
    if (!grSertifikasi.trim()) {
      onNotify('Tahun sertifikasi wajib diisi (isi "Belum" atau "-" jika belum).', 'error');
      return;
    }
    const combinedTtl = formatTempatTanggalLahir(grTempatLahir, grTglLahir);
    onSave(
      {
        nama: grNama.trim(),
        nip: grNip.trim(),
        asalSekolah: asalFinal || undefined,
        tempatTanggalLahir: combinedTtl,
        status: grStatus,
        agama: grAgama,
        jenisPtk: grJenisPtk,
        pendidikanTerakhir: grPendidikan,
        tahunSertifikasi: grSertifikasi.trim(),
        tanggalLahir: grTglLahir.trim() || undefined,
        bup: grStatus === 'ASN' ? grBup : undefined,
        tmtCpns: grStatus === 'ASN' && grTmtCpns ? grTmtCpns : undefined,
        tmtPns: grStatus === 'ASN' && grTmtPns ? grTmtPns : undefined,
        golongan: grStatus === 'ASN' && grGolongan ? grGolongan : undefined,
        tmtGolonganTerakhir: grStatus === 'ASN' && grTmtGol ? grTmtGol : undefined,
        mkgSkTahun: grStatus === 'ASN' ? parseOptInt(grMkgTh, 50) : undefined,
        mkgSkBulan: grStatus === 'ASN' ? parseOptInt(grMkgBln, 11) : undefined,
        pmkTahun: grStatus === 'ASN' ? parseOptInt(grPmkTh, 40) : undefined,
        pmkBulan: grStatus === 'ASN' ? parseOptInt(grPmkBln, 11) : undefined,
      },
      editItem?.id
    );
    onClose();
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-guru-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-sm p-4 overflow-y-auto"
    >
      <div className="w-full max-w-3xl glass-panel rounded-2xl p-6 my-auto shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3 mb-5 pb-3 border-b border-slate-200 dark:border-[#4B6073]">
          <div>
            <h3
              id="modal-guru-title"
              className="font-display font-bold text-base sm:text-lg text-black dark:text-white"
            >
              {editItem ? 'Edit Data Guru' : 'Tambah Data Guru'}
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
              Nama, NIP, Tempat Tanggal Lahir, Status (ASN/Non ASN), Agama, Jenis PTK, Pendidikan Terakhir, dan Tahun Sertifikasi
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup formulir data guru"
            className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-12 gap-3.5">
          <div className="md:col-span-4">
            <label
              htmlFor="gr-nama"
              className="block text-xs font-semibold text-black dark:text-white mb-1.5"
            >
              Nama <span className="text-rose-500">*</span>
            </label>
            <input
              id="gr-nama"
              type="text"
              required
              autoFocus
              value={grNama}
              onChange={(e) => setGrNama(e.target.value)}
              placeholder="Nama lengkap & gelar"
              className="w-full min-h-[40px] px-3 py-2 text-sm glass-input rounded-xl text-black dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0A7B8A]/35"
            />
          </div>

          <div className="md:col-span-4">
            <label
              htmlFor="gr-nip"
              className="flex items-center justify-between text-xs font-semibold text-black dark:text-white mb-1.5"
            >
              <span>
                NIP{' '}
                <span className="font-normal text-slate-500 dark:text-slate-400">
                  (kosong / -)
                </span>
              </span>
              {/^\d+$/.test(grNip) && (
                <span
                  className={`font-mono text-[10px] ${
                    grNip.length === 18
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-[#0A7B8A] dark:text-[#4BE3F2]'
                  }`}
                >
                  {grNip.length}/18
                </span>
              )}
            </label>
            <input
              id="gr-nip"
              type="text"
              inputMode="numeric"
              maxLength={18}
              value={grNip}
              onChange={(e) => setGrNip(sanitizeNipInput(e.target.value))}
              placeholder="18 digit angka atau isi -"
              className="w-full min-h-[40px] px-3 py-2 text-sm font-mono tabular-nums glass-input rounded-xl text-black dark:text-white placeholder:font-sans placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0A7B8A]/35"
            />
          </div>

          <div className="md:col-span-4">
            <label
              htmlFor="gr-asal-sekolah"
              className="block text-xs font-semibold text-black dark:text-white mb-1.5"
            >
              Asal Sekolah / Unit Kerja <span className="text-rose-500">*</span>
            </label>
            <input
              id="gr-asal-sekolah"
              type="text"
              required
              list={assignedSchool ? undefined : 'kepegawaian-school-presets'}
              readOnly={Boolean(assignedSchool)}
              value={assignedSchool ?? grAsalSekolah}
              onChange={(e) => {
                if (!assignedSchool) setGrAsalSekolah(e.target.value);
              }}
              placeholder="Pilih / ketik nama sekolah"
              className={`w-full min-h-[40px] px-3 py-2 text-sm glass-input rounded-xl text-black dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0A7B8A]/35 ${
                assignedSchool ? 'opacity-80 cursor-not-allowed' : ''
              }`}
            />
          </div>

          <div className="md:col-span-3">
            <label
              htmlFor="gr-tempat-lahir"
              className="block text-xs font-semibold text-black dark:text-white mb-1.5"
            >
              Tempat Lahir <span className="text-rose-500">*</span>
            </label>
            <input
              id="gr-tempat-lahir"
              type="text"
              required
              value={grTempatLahir}
              onChange={(e) => setGrTempatLahir(e.target.value)}
              placeholder="Contoh: Garut"
              className="w-full min-h-[40px] px-3 py-2 text-sm glass-input rounded-xl text-black dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0A7B8A]/35"
            />
          </div>

          <div className="md:col-span-3">
            <label
              htmlFor="gr-tanggal-lahir"
              className="block text-xs font-semibold text-black dark:text-white mb-1.5"
            >
              Tanggal Lahir <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <input
                id="gr-tanggal-lahir"
                type="date"
                required
                value={grTglLahir}
                onChange={(e) => setGrTglLahir(e.target.value)}
                onClick={() => openDatePickerById('gr-tanggal-lahir')}
                className="w-full min-h-[40px] pl-3 pr-9 py-2 text-sm font-mono tabular-nums glass-input rounded-xl text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0A7B8A]/35 cursor-pointer"
              />
              <button
                type="button"
                onClick={() => openDatePickerById('gr-tanggal-lahir')}
                aria-label="Buka kalender tanggal lahir guru"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-[#0A7B8A] dark:text-slate-400 dark:hover:text-[#4BE3F2] cursor-pointer"
              >
                <Calendar className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="md:col-span-2">
            <label
              htmlFor="gr-status"
              className="block text-xs font-semibold text-black dark:text-white mb-1.5"
            >
              Status <span className="text-rose-500">*</span>
            </label>
            <select
              id="gr-status"
              required
              value={grStatus}
              onChange={(e) => setGrStatus(e.target.value as KepegawaianStatus)}
              className="w-full min-h-[40px] px-3 py-2 text-sm glass-input rounded-xl text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0A7B8A]/35"
            >
              <option value="ASN">ASN</option>
              <option value="Non ASN">Non ASN</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <label
              htmlFor="gr-agama"
              className="block text-xs font-semibold text-black dark:text-white mb-1.5"
            >
              Agama <span className="text-rose-500">*</span>
            </label>
            <select
              id="gr-agama"
              required
              value={grAgama}
              onChange={(e) => setGrAgama(e.target.value)}
              className="w-full min-h-[40px] px-3 py-2 text-sm glass-input rounded-xl text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0A7B8A]/35"
            >
              {AGAMA_OPTIONS.map((ag) => (
                <option key={ag} value={ag}>
                  {ag}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label
              htmlFor="gr-ptk"
              className="block text-xs font-semibold text-black dark:text-white mb-1.5"
            >
              Jenis PTK <span className="text-rose-500">*</span>
            </label>
            <select
              id="gr-ptk"
              required
              value={grJenisPtk}
              onChange={(e) => setGrJenisPtk(e.target.value)}
              className="w-full min-h-[40px] px-3 py-2 text-sm glass-input rounded-xl text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0A7B8A]/35"
            >
              {JENIS_PTK_GURU_OPTIONS.map((ptk) => (
                <option key={ptk} value={ptk}>
                  {ptk}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-6">
            <label
              htmlFor="gr-pendidikan"
              className="block text-xs font-semibold text-black dark:text-white mb-1.5"
            >
              Pendidikan Terakhir
            </label>
            <select
              id="gr-pendidikan"
              value={grPendidikan}
              onChange={(e) => setGrPendidikan(e.target.value)}
              className="w-full min-h-[40px] px-3 py-2 text-sm glass-input rounded-xl text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0A7B8A]/35"
            >
              {PENDIDIKAN_GURU_OPTIONS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-6">
            <label
              htmlFor="gr-sertifikasi"
              className="block text-xs font-semibold text-black dark:text-white mb-1.5"
            >
              Tahun Sertifikasi <span className="text-rose-500">*</span>
            </label>
            <input
              id="gr-sertifikasi"
              type="text"
              required
              value={grSertifikasi}
              onChange={(e) => setGrSertifikasi(e.target.value)}
              placeholder="Contoh: 2019 / Belum"
              className="w-full min-h-[40px] px-3 py-2 text-sm font-mono tabular-nums glass-input rounded-xl text-black dark:text-white placeholder:font-sans placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0A7B8A]/35"
            />
          </div>

          {grStatus === 'ASN' && (
            <AsnSkFormSection
              idPrefix="gr"
              title="Data SK &amp; Masa Kerja ASN Guru"
              nipValue={grNip}
              ttlText={formatTempatTanggalLahir(grTempatLahir, grTglLahir)}
              showGolonganSelect
              golonganValue={grGolongan}
              onGolonganChange={setGrGolongan}
              tanggalLahir={grTglLahir}
              onTanggalLahirChange={setGrTglLahir}
              bup={grBup}
              onBupChange={setGrBup}
              tmtCpns={grTmtCpns}
              onTmtCpnsChange={setGrTmtCpns}
              tmtPns={grTmtPns}
              onTmtPnsChange={setGrTmtPns}
              tmtGolongan={grTmtGol}
              onTmtGolonganChange={setGrTmtGol}
              mkgTh={grMkgTh}
              onMkgThChange={setGrMkgTh}
              mkgBln={grMkgBln}
              onMkgBlnChange={setGrMkgBln}
              pmkTh={grPmkTh}
              onPmkThChange={setGrPmkTh}
              pmkBln={grPmkBln}
              onPmkBlnChange={setGrPmkBln}
              onAutoFillFromNip={() => {
                const info = parseAsnNipInfo(grNip);
                if (info.tanggalLahir) setGrTglLahir(info.tanggalLahir);
                if (info.tmtPengangkatan) setGrTmtCpns(info.tmtPengangkatan);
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
              <span>{editItem ? 'Simpan Perubahan' : 'Simpan Data Guru'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
