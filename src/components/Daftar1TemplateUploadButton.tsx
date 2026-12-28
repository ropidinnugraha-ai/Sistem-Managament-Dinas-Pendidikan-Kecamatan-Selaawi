import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CheckCircle2,
  Cloud,
  FileSpreadsheet,
  HardDrive,
  Loader2,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { inspectDaftar1TemplateSheets } from '../utils/daftar1TemplateFiller';
import {
  clearDaftar1Template,
  MAX_DAFTAR1_TEMPLATE_BYTES,
  readActiveDaftar1Template,
  saveDaftar1Template,
  type StoredDaftar1Template,
} from '../utils/daftar1TemplateStorage';
import { formatTanggalIndo } from '../utils/formatters';

interface Daftar1TemplateUploadButtonProps {
  onNotify: (message: string, variant?: 'success' | 'error') => void;
  onTemplateChange?: (template: StoredDaftar1Template | null) => void;
  uploadedByEmail?: string;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function Daftar1TemplateUploadButton({
  onNotify,
  onTemplateChange,
  uploadedByEmail,
}: Daftar1TemplateUploadButtonProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [activeTemplate, setActiveTemplate] = useState<StoredDaftar1Template | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadTemplate = async () => {
    setIsLoading(true);
    try {
      const tpl = await readActiveDaftar1Template();
      setActiveTemplate(tpl);
      onTemplateChange?.(tpl);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadTemplate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isBusy) {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isBusy]);

  const handleOpen = () => {
    setIsOpen(true);
    void loadTemplate();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const lower = file.name.toLowerCase();
    if (!lower.endsWith('.xlsx')) {
      onNotify('Harap pilih file Excel berformat .xlsx.', 'error');
      return;
    }
    if (file.size > MAX_DAFTAR1_TEMPLATE_BYTES) {
      onNotify('Ukuran file template maksimal 5 MB.', 'error');
      return;
    }

    setIsBusy(true);
    try {
      const buffer = await file.arrayBuffer();
      const sheetNames = await inspectDaftar1TemplateSheets(buffer);
      const result = await saveDaftar1Template({
        fileName: file.name,
        mimeType: file.type,
        buffer,
        sheetNames,
        uploadedByEmail,
      });

      setActiveTemplate(result.template);
      onTemplateChange?.(result.template);

      if (result.cloudWarning) {
        onNotify(`Format "${file.name}" disimpan. ${result.cloudWarning}`, 'success');
      } else {
        onNotify(
          `Format "${file.name}" berhasil diupload (${sheetNames.length} sheet) dan kini menjadi acuan download sekolah.`,
          'success'
        );
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'File Excel tidak valid atau gagal dibaca.';
      onNotify(msg, 'error');
    } finally {
      setIsBusy(false);
    }
  };

  const handleClear = async () => {
    setIsBusy(true);
    try {
      const result = await clearDaftar1Template();
      setActiveTemplate(null);
      onTemplateChange?.(null);
      if (result.cloudWarning) {
        onNotify(result.cloudWarning, 'success');
      } else {
        onNotify(
          'Format kustom dihapus. Tombol download kembali menggunakan format bawaan aplikasi.',
          'success'
        );
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menghapus format template.';
      onNotify(msg, 'error');
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleOpen}
        className="min-h-[34px] px-3 py-1.5 rounded-lg text-xs font-semibold border border-blue-300 dark:border-blue-500/40 bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/40 dark:hover:bg-blue-900/50 text-blue-800 dark:text-blue-200 shadow-sm transition-all active:scale-[0.97] inline-flex items-center gap-1.5 whitespace-nowrap"
        title="Upload file Excel acuan Format DAFTAR I (khusus admin)"
      >
        <Upload className="w-3.5 h-3.5" aria-hidden="true" />
        <span>
          {activeTemplate ? 'Format Acuan Aktif' : 'Upload Format DAFTAR I'}
        </span>
      </button>

      {isOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="daftar1-template-upload-title"
            onClick={() => {
              if (!isBusy) setIsOpen(false);
            }}
          >
            <div
              className="w-full max-w-md rounded-2xl bg-white dark:bg-[#161E27] border border-slate-200 dark:border-[#334659] shadow-2xl overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-200 dark:border-[#2C3B4B] bg-blue-50/70 dark:bg-blue-950/30">
                <div>
                  <h4
                    id="daftar1-template-upload-title"
                    className="font-display font-bold text-sm text-slate-900 dark:text-white"
                  >
                    Upload Format DAFTAR I (Admin)
                  </h4>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
                    Menjadi acuan resmi tombol download untuk seluruh akun sekolah
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  disabled={isBusy}
                  className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white hover:bg-white/70 dark:hover:bg-slate-800 transition-colors"
                  aria-label="Tutup popup"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 space-y-4">
                {isLoading ? (
                  <div className="flex items-center justify-center gap-2 py-6 text-xs text-slate-500 dark:text-slate-400">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Memeriksa format aktif...</span>
                  </div>
                ) : activeTemplate ? (
                  <div className="rounded-xl border border-emerald-200 dark:border-emerald-500/35 bg-emerald-50/70 dark:bg-emerald-950/25 p-3.5 space-y-2">
                    <div className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-slate-900 dark:text-white break-all">
                          {activeTemplate.fileName}
                        </p>
                        <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
                          {formatFileSize(activeTemplate.sizeBytes)} ·{' '}
                          {formatTanggalIndo(activeTemplate.uploadedAt.slice(0, 10))}
                        </p>
                        {activeTemplate.sheetNames.length > 0 && (
                          <p className="text-[11px] text-slate-700 dark:text-slate-200 mt-1">
                            Sheet: <strong>{activeTemplate.sheetNames.join(', ')}</strong>
                          </p>
                        )}
                        <p className="inline-flex items-center gap-1 text-[10.5px] font-medium text-emerald-700 dark:text-emerald-300 mt-1.5">
                          {activeTemplate.source === 'cloud' ? (
                            <>
                              <Cloud className="w-3 h-3" /> Tersinkron ke akun sekolah
                            </>
                          ) : (
                            <>
                              <HardDrive className="w-3 h-3" /> Tersimpan lokal di perangkat ini
                            </>
                          )}
                        </p>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-xl border border-dashed border-slate-300 dark:border-[#3A4D61] bg-slate-50/70 dark:bg-[#0F1720]/60 p-4 text-center">
                    <FileSpreadsheet className="w-7 h-7 mx-auto text-slate-400 mb-1.5" />
                    <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Belum ada format kustom yang diupload
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Saat ini tombol download memakai format bawaan aplikasi (93 kolom).
                    </p>
                  </div>
                )}

                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                  onChange={(e) => void handleFileChange(e)}
                  className="hidden"
                />

                <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                  Upload file Excel resmi (<strong>.xlsx</strong>, maks. 5 MB) dengan sheet{' '}
                  <strong>DAFTAR I Hal 1</strong> dan <strong>DAFTAR I Hal 2</strong>. Saat sekolah
                  menekan download, tampilan, border, huruf, merge sel, dan rumus asli dari file
                  Anda tetap dipertahankan utuh sambil data aplikasi otomatis terisi.
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-t border-slate-200 dark:border-[#2C3B4B] bg-slate-50/50 dark:bg-[#111820]">
                <div>
                  {activeTemplate && (
                    <button
                      type="button"
                      onClick={() => void handleClear()}
                      disabled={isBusy}
                      className="min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 inline-flex items-center gap-1.5 transition-colors disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Hapus Format</span>
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsOpen(false)}
                    disabled={isBusy}
                    className="min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors"
                  >
                    Tutup
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isBusy}
                    className="min-h-[36px] px-4 py-1.5 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white shadow-sm inline-flex items-center gap-1.5 transition-all active:scale-[0.97] disabled:opacity-60"
                  >
                    {isBusy ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    <span>{activeTemplate ? 'Ganti File (.xlsx)' : 'Pilih File (.xlsx)'}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
