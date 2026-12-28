import { useEffect, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { Calendar, Check, Plus, X } from 'lucide-react';
import type { BupOption, KepegawaianStatus, ProfilTendikItem } from '../types/finance';
import { parseAsnNipInfo, suggestDefaultBup } from '../utils/asnCalculations';
import {
  AGAMA_OPTIONS,
  JENIS_PTK_TENDIK_OPTIONS,
  PENDIDIKAN_TENDIK_OPTIONS,
  formatTempatTanggalLahir,
  openDatePickerById,
  parseOptInt,
  sanitizeNipInput,
  splitTempatTanggalLahir,
  validateNipField,
} from '../utils/kepegawaianHelpers';
import { canonicalizeSchoolName } from '../utils/schoolMasterSync';
import { AsnSkFormSection } from './KepegawaianAsnSkSection';

interface KepegawaianTendikModalProps {
  open: boolean;
  editItem: ProfilTendikItem | null;
  assignedSchool: string | null;
  onClose: () => void;
  onSave: (payload: Omit<ProfilTendikItem, 'id'>, editId?: string) => void;
  onNotify: (message: string, variant?: 'success' | 'error') => void;
}

export function KepegawaianTendikModal({
  open,
  editItem,
  assignedSchool,
  onClose,
  onSave,
  onNotify,
}: KepegawaianTendikModalProps) {
  const [tdNama, setTdNama] = useState('');
  const [tdNip, setTdNip] = useState('');
  const [tdAsalSekolah, setTdAsalSekolah] = useState('');
  const [tdTempatLahir, setTdTempatLahir] = useState('');
  const [tdStatus, setTdStatus] = useState<KepegawaianStatus>('Non ASN');
  const [tdAgama, setTdAgama] = useState('Islam');
  const [tdJenisPtk, setTdJenisPtk] = useState('Tenaga Administrasi');
  const [tdPendidikan, setTdPendidikan] = useState('SMA / Sederajat');
  const [tdTglLahir, setTdTglLahir] = useState('');
  const [tdBup, setTdBup] = useState<BupOption>(58);
  const [tdTmtCpns, setTdTmtCpns] = useState('');
  const [tdTmtPns, setTdTmtPns] = useState('');
  const [tdGolongan, setTdGolongan] = useState('');
  const [tdTmtGol, setTdTmtGol] = useState('');
  const [tdMkgTh, setTdMkgTh] = useState('');
  const [tdMkgBln, setTdMkgBln] = useState('');
  const [tdPmkTh, setTdPmkTh] = useState('');
  const [tdPmkBln, setTdPmkBln] = useState('');

  useEffect(() => {
    if (!open) return;
    if (editItem) {
      const ttlParts = splitTempatTanggalLahir(editItem.tempatTanggalLahir, editItem.tanggalLahir);
      setTdNama(editItem.nama);
      setTdNip(sanitizeNipInput(editItem.nip));
      setTdAsalSekolah(assignedSchool ?? editItem.asalSekolah ?? '');
      setTdTempatLahir(ttlParts.tempat);
      setTdStatus(editItem.status);
      setTdAgama(editItem.agama);
      setTdJenisPtk(editItem.jenisPtk);
      setTdPendidikan(editItem.pendidikanTerakhir);
      setTdTglLahir(ttlParts.tanggalIso);
      setTdBup(editItem.bup ?? suggestDefaultBup(editItem.jenisPtk));
      setTdTmtCpns(editItem.tmtCpns ?? '');
      setTdTmtPns(editItem.tmtPns ?? '');
      setTdGolongan(editItem.golongan ?? '');
      setTdTmtGol(editItem.tmtGolonganTerakhir ?? '');
      setTdMkgTh(editItem.mkgSkTahun !== undefined ? String(editItem.mkgSkTahun) : '');
      setTdMkgBln(editItem.mkgSkBulan !== undefined ? String(editItem.mkgSkBulan) : '');
      setTdPmkTh(editItem.pmkTahun !== undefined ? String(editItem.pmkTahun) : '');
      setTdPmkBln(editItem.pmkBulan !== undefined ? String(editItem.pmkBulan) : '');
      return;
    }

    setTdNama('');
    setTdNip('');
    setTdAsalSekolah(assignedSchool ?? '');
    setTdTempatLahir('');
    setTdStatus('Non ASN');
    setTdAgama('Islam');
    setTdJenisPtk('Tenaga Administrasi');
    setTdPendidikan('SMA / Sederajat');
    setTdTglLahir('');
    setTdBup(58);
    setTdTmtCpns('');
    setTdTmtPns('');
    setTdGolongan('');
    setTdTmtGol('');
    setTdMkgTh('');
    setTdMkgBln('');
    setTdPmkTh('');
    setTdPmkBln('');
  }, [open, editItem, assignedSchool]);

  if (!open || typeof document === 'undefined') return null;

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!tdNama.trim()) {
      onNotify('Nama tendik wajib diisi.', 'error');
      return;
    }
    const nipErr = validateNipField(tdNip, 'NIP');
    if (nipErr) {
      onNotify(nipErr, 'error');
      return;
    }
    const asalFinal = canonicalizeSchoolName(assignedSchool ?? tdAsalSekolah);
    if (!asalFinal) {
      onNotify('Asal Sekolah / Unit Kerja wajib diisi.', 'error');
      return;
    }
    if (!tdTempatLahir.trim()) {
      onNotify('Tempat lahir wajib diisi.', 'error');
      return;
    }
    if (!tdTglLahir.trim()) {
      onNotify('Tanggal lahir wajib dipilih melalui kalender.', 'error');
      return;
    }
    const combinedTtl = formatTempatTanggalLahir(tdTempatLahir, tdTglLahir);
    onSave(
      {
        nama: tdNama.trim(),
        nip: tdNip.trim(),
        asalSekolah: asalFinal || undefined,
        tempatTanggalLahir: combinedTtl,
        status: tdStatus,
        agama: tdAgama,
        jenisPtk: tdJenisPtk,
        pendidikanTerakhir: tdPendidikan,
        tanggalLahir: tdTglLahir.trim() || undefined,
        bup: tdStatus === 'ASN' ? tdBup : undefined,
        tmtCpns: tdStatus === 'ASN' && tdTmtCpns ? tdTmtCpns : undefined,
        tmtPns: tdStatus === 'ASN' && tdTmtPns ? tdTmtPns : undefined,
        golongan: tdStatus === 'ASN' && tdGolongan ? tdGolongan : undefined,
        tmtGolonganTerakhir: tdStatus === 'ASN' && tdTmtGol ? tdTmtGol : undefined,
        mkgSkTahun: tdStatus === 'ASN' ? parseOptInt(tdMkgTh, 50) : undefined,
        mkgSkBulan: tdStatus === 'ASN' ? parseOptInt(tdMkgBln, 11) : undefined,
        pmkTahun: tdStatus === 'ASN' ? parseOptInt(tdPmkTh, 40) : undefined,
        pmkBulan: tdStatus === 'ASN' ? parseOptInt(tdPmkBln, 11) : undefined,
      },
      editItem?.id
    );
    onClose();
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-tendik-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-sm p-4 overflow-y-auto"
    >
      <div className="w-full max-w-3xl glass-panel rounded-2xl p-6 my-auto shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3 mb-5 pb-3 border-b border-slate-200 dark:border-[#4B6073]">
          <div>
            <h3
              id="modal-tendik-title"
              className="font-display font-bold text-base sm:text-lg text-black dark:text-white"
            >
              {editItem ? 'Edit Data Tendik' : 'Tambah Data Tendik'}
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
              Nama, NIP, Tempat Tanggal Lahir, Status (ASN/Non ASN), Agama, Jenis PTK, dan Pendidikan Terakhir
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup formulir data tendik"
            className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-12 gap-3.5">
          <div className="md:col-span-4">
            <label
              htmlFor="td-nama"
              className="block text-xs font-semibold text-black dark:text-white mb-1.5"
            >
              Nama <span className="text-rose-500">*</span>
            </label>
            <input
              id="td-nama"
              type="text"
              required
              autoFocus
              value={tdNama}
              onChange={(e) => setTdNama(e.target.value)}
              placeholder="Nama lengkap tendik"
              className="w-full min-h-[40px] px-3 py-2 text-sm glass-input rounded-xl text-black dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0A7B8A]/35"
            />
          </div>

          <div className="md:col-span-4">
            <label
              htmlFor="td-nip"
              className="flex items-center justify-between text-xs font-semibold text-black dark:text-white mb-1.5"
            >
              <span>
                NIP{' '}
                <span className="font-normal text-slate-500 dark:text-slate-400">
                  (kosong / -)
                </span>
              </span>
              {/^\d+$/.test(tdNip) && (
                <span
                  className={`font-mono text-[10px] ${
                    tdNip.length === 18
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-[#0A7B8A] dark:text-[#4BE3F2]'
                  }`}
                >
                  {tdNip.length}/18
                </span>
              )}
            </label>
            <input
              id="td-nip"
              type="text"
              inputMode="numeric"
              maxLength={18}
              value={tdNip}
              onChange={(e) => setTdNip(sanitizeNipInput(e.target.value))}
              placeholder="18 digit angka atau isi -"
              className="w-full min-h-[40px] px-3 py-2 text-sm font-mono tabular-nums glass-input rounded-xl text-black dark:text-white placeholder:font-sans placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0A7B8A]/35"
            />
          </div>

          <div className="md:col-span-4">
            <label
              htmlFor="td-asal-sekolah"
              className="block text-xs font-semibold text-black dark:text-white mb-1.5"
            >
              Asal Sekolah / Unit Kerja <span className="text-rose-500">*</span>
            </label>
            <input
              id="td-asal-sekolah"
              type="text"
              required
              list={assignedSchool ? undefined : 'kepegawaian-school-presets'}
              readOnly={Boolean(assignedSchool)}
              value={assignedSchool ?? tdAsalSekolah}
              onChange={(e) => {
                if (!assignedSchool) setTdAsalSekolah(e.target.value);
              }}
              placeholder="Pilih / ketik nama sekolah"
              className={`w-full min-h-[40px] px-3 py-2 text-sm glass-input rounded-xl text-black dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0A7B8A]/35 ${
                assignedSchool ? 'opacity-80 cursor-not-allowed' : ''
              }`}
            />
          </div>

          <div className="md:col-span-3">
            <label
              htmlFor="td-tempat-lahir"
              className="block text-xs font-semibold text-black dark:text-white mb-1.5"
            >
              Tempat Lahir <span className="text-rose-500">*</span>
            </label>
            <input
              id="td-tempat-lahir"
              type="text"
              required
              value={tdTempatLahir}
              onChange={(e) => setTdTempatLahir(e.target.value)}
              placeholder="Contoh: Garut"
              className="w-full min-h-[40px] px-3 py-2 text-sm glass-input rounded-xl text-black dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0A7B8A]/35"
            />
          </div>

          <div className="md:col-span-3">
            <label
              htmlFor="td-tanggal-lahir"
              className="block text-xs font-semibold text-black dark:text-white mb-1.5"
            >
              Tanggal Lahir <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <input
                id="td-tanggal-lahir"
                type="date"
                required
                value={tdTglLahir}
                onChange={(e) => setTdTglLahir(e.target.value)}
                onClick={() => openDatePickerById('td-tanggal-lahir')}
                className="w-full min-h-[40px] pl-3 pr-9 py-2 text-sm font-mono tabular-nums glass-input rounded-xl text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0A7B8A]/35 cursor-pointer"
              />
              <button
                type="button"
                onClick={() => openDatePickerById('td-tanggal-lahir')}
                aria-label="Buka kalender tanggal lahir tendik"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-[#0A7B8A] dark:text-slate-400 dark:hover:text-[#4BE3F2] cursor-pointer"
              >
                <Calendar className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="md:col-span-2">
            <label
              htmlFor="td-status"
              className="block text-xs font-semibold text-black dark:text-white mb-1.5"
            >
              Status <span className="text-rose-500">*</span>
            </label>
            <select
              id="td-status"
              required
              value={tdStatus}
              onChange={(e) => setTdStatus(e.target.value as KepegawaianStatus)}
              className="w-full min-h-[40px] px-3 py-2 text-sm glass-input rounded-xl text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0A7B8A]/35"
            >
              <option value="ASN">ASN</option>
              <option value="Non ASN">Non ASN</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <label
              htmlFor="td-agama"
              className="block text-xs font-semibold text-black dark:text-white mb-1.5"
            >
              Agama <span className="text-rose-500">*</span>
            </label>
            <select
              id="td-agama"
              required
              value={tdAgama}
              onChange={(e) => setTdAgama(e.target.value)}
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
              htmlFor="td-ptk"
              className="block text-xs font-semibold text-black dark:text-white mb-1.5"
            >
              Jenis PTK <span className="text-rose-500">*</span>
            </label>
            <select
              id="td-ptk"
              required
              value={tdJenisPtk}
              onChange={(e) => setTdJenisPtk(e.target.value)}
              className="w-full min-h-[40px] px-3 py-2 text-sm glass-input rounded-xl text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0A7B8A]/35"
            >
              {JENIS_PTK_TENDIK_OPTIONS.map((ptk) => (
                <option key={ptk} value={ptk}>
                  {ptk}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-4">
            <label
              htmlFor="td-pendidikan"
              className="block text-xs font-semibold text-black dark:text-white mb-1.5"
            >
              Pendidikan Terakhir <span className="text-rose-500">*</span>
            </label>
            <select
              id="td-pendidikan"
              required
              value={tdPendidikan}
              onChange={(e) => setTdPendidikan(e.target.value)}
              className="w-full min-h-[40px] px-3 py-2 text-sm glass-input rounded-xl text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0A7B8A]/35"
            >
              {PENDIDIKAN_TENDIK_OPTIONS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>

          {tdStatus === 'ASN' && (
            <AsnSkFormSection
              idPrefix="td"
              title="Data SK &amp; Masa Kerja ASN Tendik"
              nipValue={tdNip}
              ttlText={formatTempatTanggalLahir(tdTempatLahir, tdTglLahir)}
              showGolonganSelect
              golonganValue={tdGolongan}
              onGolonganChange={setTdGolongan}
              tanggalLahir={tdTglLahir}
              onTanggalLahirChange={setTdTglLahir}
              bup={tdBup}
              onBupChange={setTdBup}
              tmtCpns={tdTmtCpns}
              onTmtCpnsChange={setTdTmtCpns}
              tmtPns={tdTmtPns}
              onTmtPnsChange={setTdTmtPns}
              tmtGolongan={tdTmtGol}
              onTmtGolonganChange={setTdTmtGol}
              mkgTh={tdMkgTh}
              onMkgThChange={setTdMkgTh}
              mkgBln={tdMkgBln}
              onMkgBlnChange={setTdMkgBln}
              pmkTh={tdPmkTh}
              onPmkThChange={setTdPmkTh}
              pmkBln={tdPmkBln}
              onPmkBlnChange={setTdPmkBln}
              onAutoFillFromNip={() => {
                const info = parseAsnNipInfo(tdNip);
                if (info.tanggalLahir) setTdTglLahir(info.tanggalLahir);
                if (info.tmtPengangkatan) setTdTmtCpns(info.tmtPengangkatan);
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
              <span>{editItem ? 'Simpan Perubahan' : 'Simpan Data Tendik'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
