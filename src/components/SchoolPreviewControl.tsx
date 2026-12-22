import { useEffect, useMemo, useRef, useState } from 'react';
import { Building2, Eye, EyeOff, Search, X } from 'lucide-react';
import { DAFTAR1_SCHOOL_PRESETS } from '../utils/daftar1Template';
import { canonicalizeSchoolName, normalizeSchoolKey } from '../utils/schoolMasterSync';

interface SchoolPreviewControlProps {
  previewSchool: string | null;
  availableSchoolNames?: string[];
  onStartPreview: (schoolName: string) => void;
  onExitPreview: () => void;
  variant?: 'topbar' | 'drawer';
  onAfterAction?: () => void;
}

export function buildPreviewSchoolOptions(extraNames: string[] = []): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const preset of DAFTAR1_SCHOOL_PRESETS) {
    const clean = canonicalizeSchoolName(preset.namaSekolah);
    const key = normalizeSchoolKey(clean);
    if (!clean || seen.has(key)) continue;
    seen.add(key);
    result.push(clean);
  }

  for (const raw of extraNames) {
    const clean = canonicalizeSchoolName(raw);
    const key = normalizeSchoolKey(clean);
    if (!clean || seen.has(key)) continue;
    seen.add(key);
    result.push(clean);
  }

  return result;
}

export function SchoolPreviewControl({
  previewSchool,
  availableSchoolNames = [],
  onStartPreview,
  onExitPreview,
  variant = 'topbar',
  onAfterAction,
}: SchoolPreviewControlProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const schoolOptions = useMemo(
    () => buildPreviewSchoolOptions(availableSchoolNames),
    [availableSchoolNames]
  );

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return schoolOptions;
    return schoolOptions.filter((name) => name.toLowerCase().includes(q));
  }, [schoolOptions, query]);

  useEffect(() => {
    if (!open) {
      setQuery('');
      return;
    }
    const timer = window.setTimeout(() => {
      searchInputRef.current?.focus();
    }, 50);

    const handleOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  const handleSelect = (schoolName: string) => {
    setOpen(false);
    onStartPreview(schoolName);
    onAfterAction?.();
  };

  const handleExit = () => {
    setOpen(false);
    onExitPreview();
    onAfterAction?.();
  };

  if (variant === 'drawer') {
    return (
      <div ref={containerRef} className="space-y-2">
        {previewSchool ? (
          <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-2.5 space-y-2">
            <div className="flex items-start gap-2 text-xs text-amber-900 dark:text-amber-200">
              <Eye className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="min-w-0">
                <p className="font-semibold leading-tight">Mode Pratinjau Aktif</p>
                <p className="text-[11px] opacity-90 truncate mt-0.5">
                  {previewSchool}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setOpen((v) => !v)}
                className="flex-1 h-8 px-2.5 rounded-lg glass-btn-secondary text-[11px] font-semibold text-black dark:text-white"
              >
                Ganti Sekolah
              </button>
              <button
                type="button"
                onClick={handleExit}
                className="flex-1 h-8 px-2.5 rounded-lg glass-btn-primary text-[11px] font-semibold inline-flex items-center justify-center gap-1"
              >
                <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Keluar</span>
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="w-full h-9 px-3 rounded-xl glass-btn-secondary text-xs font-semibold text-[#075A66] dark:text-[#4BE3F2] inline-flex items-center justify-center gap-2"
          >
            <Eye className="w-4 h-4" aria-hidden="true" />
            <span>Pratinjau Akun Sekolah</span>
          </button>
        )}

        {open && (
          <div className="rounded-xl border border-slate-200 dark:border-[#4B6073] glass-panel p-2 space-y-2 shadow-lg">
            <div className="relative">
              <Search
                className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                ref={searchInputRef}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari nama sekolah..."
                className="w-full h-8 pl-8 pr-2.5 rounded-lg glass-input text-xs text-black dark:text-white"
              />
            </div>
            <div className="max-h-48 overflow-y-auto space-y-0.5 pr-0.5">
              {filteredOptions.length > 0 ? (
                filteredOptions.map((name) => {
                  const active = previewSchool === name;
                  return (
                    <button
                      key={name}
                      type="button"
                      onClick={() => handleSelect(name)}
                      className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs flex items-center gap-2 transition-colors ${
                        active
                          ? 'glass-tab-active text-[#111418] dark:text-[#0B0F13] font-semibold'
                          : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#283644]'
                      }`}
                    >
                      <Building2 className="w-3.5 h-3.5 shrink-0 opacity-75" aria-hidden="true" />
                      <span className="truncate">{name}</span>
                    </button>
                  );
                })
              ) : (
                <p className="py-3 text-center text-[11px] text-slate-500 dark:text-slate-400">
                  Sekolah tidak ditemukan.
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div ref={containerRef} className="relative">
      {previewSchool ? (
        <button
          type="button"
          onClick={handleExit}
          title={`Keluar dari pratinjau ${previewSchool}`}
          aria-label={`Keluar dari pratinjau ${previewSchool}`}
          className="h-9 px-2.5 sm:px-3 inline-flex items-center gap-1.5 rounded-xl border border-amber-500/50 bg-amber-500/15 hover:bg-amber-500/25 text-amber-900 dark:text-amber-200 text-xs font-semibold transition-colors whitespace-nowrap"
        >
          <EyeOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span className="hidden sm:inline">Keluar Pratinjau</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-haspopup="listbox"
          title="Pratinjau tampilan sebagai akun sekolah"
          aria-label="Pratinjau akun sekolah"
          className="h-9 px-2.5 sm:px-3 inline-flex items-center gap-1.5 glass-btn-secondary rounded-xl text-xs font-semibold text-[#075A66] dark:text-[#4BE3F2] transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14B8C8]"
        >
          <Eye className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span className="hidden sm:inline">Pratinjau</span>
        </button>
      )}

      {open && !previewSchool && (
        <div
          role="dialog"
          aria-label="Pilih sekolah untuk pratinjau"
          className="absolute right-0 mt-2 w-72 sm:w-80 rounded-2xl glass-dropdown border border-slate-200/90 dark:border-[#4B6073] shadow-xl p-3 z-50 space-y-2.5"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="font-display font-semibold text-xs text-black dark:text-white">
                Pratinjau Akun Sekolah
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Pilih sekolah untuk melihat tampilan seperti akun operator sekolah.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Tutup daftar sekolah"
              className="w-6 h-6 rounded-lg inline-flex items-center justify-center text-slate-500 hover:text-black dark:text-slate-400 dark:hover:text-white"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="relative">
            <Search
              className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              ref={searchInputRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari nama sekolah..."
              className="w-full h-9 pl-8 pr-3 rounded-xl glass-input text-xs text-black dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#12B5C9]/40"
            />
          </div>

          <div
            role="listbox"
            aria-label="Daftar sekolah"
            className="max-h-64 overflow-y-auto space-y-0.5 pr-0.5"
          >
            {filteredOptions.length > 0 ? (
              filteredOptions.map((name) => (
                <button
                  key={name}
                  type="button"
                  role="option"
                  aria-selected={false}
                  onClick={() => handleSelect(name)}
                  className="w-full text-left px-2.5 py-2 rounded-xl text-xs text-slate-800 dark:text-slate-100 hover:bg-[#0A7B8A]/10 dark:hover:bg-[#4BE3F2]/15 flex items-center gap-2 transition-colors"
                >
                  <Building2
                    className="w-3.5 h-3.5 text-[#0A7B8A] dark:text-[#4BE3F2] shrink-0"
                    aria-hidden="true"
                  />
                  <span className="truncate font-medium">{name}</span>
                </button>
              ))
            ) : (
              <p className="py-5 text-center text-xs text-slate-500 dark:text-slate-400">
                Tidak ada sekolah yang cocok dengan pencarian.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
