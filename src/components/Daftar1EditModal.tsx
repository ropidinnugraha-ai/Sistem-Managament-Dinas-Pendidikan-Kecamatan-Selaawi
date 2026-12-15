import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import type {
  Daftar1GuruItem,
  Daftar1Item,
  Daftar1SiswaItem,
  ProfilSekolahItem,
  SchoolItem,
} from '../types/finance';
import {
  createEmptyDaftar1GuruPayload,
  createEmptyDaftar1Payload,
  createEmptyDaftar1SiswaPayload,
} from '../utils/daftar1Template';
import type { Daftar1DetailTarget } from './Daftar1DetailModal';
import { Daftar1GuruForm } from './Daftar1GuruPanel';
import { Daftar1SiswaForm } from './Daftar1SiswaPanel';
import { Daftar1TendikForm } from './Daftar1TendikForm';

interface Daftar1EditModalProps {
  target: Daftar1DetailTarget | null;
  assignedSchool?: string | null;
  schools: SchoolItem[];
  profilSekolahList?: ProfilSekolahItem[];
  onClose: () => void;
  onSaveSiswa: (payload: Omit<Daftar1SiswaItem, 'id'>, editId?: string) => void;
  onSaveGuru: (payload: Omit<Daftar1GuruItem, 'id'>, editId?: string) => void;
  onSaveTendik: (payload: Omit<Daftar1Item, 'id'>, editId?: string) => void;
  onNotify: (message: string, variant?: 'success' | 'error') => void;
}

export function Daftar1EditModal({
  target,
  assignedSchool = null,
  schools,
  profilSekolahList = [],
  onClose,
  onSaveSiswa,
  onSaveGuru,
  onSaveTendik,
  onNotify,
}: Daftar1EditModalProps) {
  const [siswaDraft, setSiswaDraft] = useState<Omit<Daftar1SiswaItem, 'id'>>(() =>
    createEmptyDaftar1SiswaPayload()
  );
  const [guruDraft, setGuruDraft] = useState<Omit<Daftar1GuruItem, 'id'>>(() =>
    createEmptyDaftar1GuruPayload()
  );
  const [tendikDraft, setTendikDraft] = useState<Omit<Daftar1Item, 'id'>>(() =>
    createEmptyDaftar1Payload()
  );

  useEffect(() => {
    if (!target) return;
    if (target.type === 'siswa') {
      const { id: _ignored, ...rest } = JSON.parse(
        JSON.stringify(target.item)
      ) as Daftar1SiswaItem;
      setSiswaDraft(rest);
    } else if (target.type === 'guru') {
      const { id: _ignored, ...rest } = JSON.parse(
        JSON.stringify(target.item)
      ) as Daftar1GuruItem;
      setGuruDraft(rest);
    } else {
      const { id: _ignored, ...rest } = JSON.parse(
        JSON.stringify(target.item)
      ) as Daftar1Item;
      setTendikDraft(rest);
    }
  }, [target]);

  useEffect(() => {
    if (!target) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [target, onClose]);

  if (!target || typeof document === 'undefined') return null;

  const categoryLabel =
    target.type === 'siswa'
      ? 'Edit Data Daftar 1 — Siswa'
      : target.type === 'guru'
        ? 'Edit Data Daftar 1 — Guru / Tenaga Pendidik'
        : 'Edit Data Daftar 1 — Non Guru / Tendik';

  const periodeLabel = [target.item.bulan, target.item.tahun].filter(Boolean).join(' ');

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="daftar1-edit-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#06080C]/75 backdrop-blur-sm p-3 sm:p-5 overflow-y-auto"
    >
      <div className="w-full max-w-5xl rounded-2xl bg-white dark:bg-[#141923] border border-slate-200 dark:border-[#2A3346] shadow-2xl overflow-hidden my-auto max-h-[90vh] flex flex-col">
        <div className="px-5 sm:px-6 py-4 border-b border-slate-200 dark:border-[#2A3346] flex items-start justify-between gap-4 shrink-0">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#C2410C] dark:text-[#FB923C]">
              {categoryLabel}
            </p>
            <h3
              id="daftar1-edit-modal-title"
              className="font-display font-bold text-base sm:text-lg text-slate-900 dark:text-white mt-0.5"
            >
              {target.item.namaSekolah}
              {periodeLabel && (
                <span className="ml-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                  ({periodeLabel})
                </span>
              )}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup popup edit Daftar 1"
            className="min-w-[34px] min-h-[34px] inline-flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 transition-colors shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto">
          {target.type === 'siswa' && (
            <Daftar1SiswaForm
              assignedSchool={assignedSchool}
              schools={schools}
              profilSekolahList={profilSekolahList}
              editingId={target.item.id}
              formData={siswaDraft}
              onChangeFormData={setSiswaDraft}
              onResetForm={onClose}
              onSave={(payload, editId) => {
                onSaveSiswa(payload, editId);
                onClose();
              }}
              onNotify={onNotify}
              idPrefix="modal-d1s"
            />
          )}
          {target.type === 'guru' && (
            <Daftar1GuruForm
              assignedSchool={assignedSchool}
              schools={schools}
              profilSekolahList={profilSekolahList}
              editingId={target.item.id}
              formData={guruDraft}
              onChangeFormData={setGuruDraft}
              onResetForm={onClose}
              onSave={(payload, editId) => {
                onSaveGuru(payload, editId);
                onClose();
              }}
              onNotify={onNotify}
              idPrefix="modal-d1g"
            />
          )}
          {target.type === 'tendik' && (
            <Daftar1TendikForm
              assignedSchool={assignedSchool}
              schools={schools}
              profilSekolahList={profilSekolahList}
              editingId={target.item.id}
              formData={tendikDraft}
              onChangeFormData={setTendikDraft}
              onResetForm={onClose}
              onSave={(payload, editId) => {
                onSaveTendik(payload, editId);
                onClose();
              }}
              onNotify={onNotify}
              idPrefix="modal-d1"
            />
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
