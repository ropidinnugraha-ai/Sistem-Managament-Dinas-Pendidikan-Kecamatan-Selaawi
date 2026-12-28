import { useMemo, useRef, useState, type FormEvent } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Pencil,
  Pin,
  Plus,
  Search,
  StickyNote,
  Trash2,
  X,
} from 'lucide-react';
import type { DashboardNoteItem } from '../types/finance';
import { formatActivityTime } from '../utils/dashboardHelpers';

interface DashboardNotesSectionProps {
  notes: DashboardNoteItem[];
  collapsed: boolean;
  onToggleCollapse: () => void;
  onSaveNote: (
    payload: { judul: string; isi: string; pinned: boolean },
    editId?: string
  ) => void;
  onTogglePinNote: (id: string) => void;
  onDeleteNote: (id: string) => void;
  onNotify: (message: string, variant?: 'success' | 'error') => void;
}

export function DashboardNotesSection({
  notes,
  collapsed,
  onToggleCollapse,
  onSaveNote,
  onTogglePinNote,
  onDeleteNote,
  onNotify,
}: DashboardNotesSectionProps) {
  const [showNoteForm, setShowNoteForm] = useState(false);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [notePinned, setNotePinned] = useState(false);
  const [noteSearch, setNoteSearch] = useState('');
  const noteTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  const sortedFilteredNotes = useMemo(() => {
    const q = noteSearch.trim().toLowerCase();
    const list = q
      ? notes.filter((n) => `${n.judul} ${n.isi}`.toLowerCase().includes(q))
      : notes;
    return [...list].sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return b.updatedAt.localeCompare(a.updatedAt);
    });
  }, [notes, noteSearch]);

  const resetNoteForm = () => {
    setShowNoteForm(false);
    setEditingNoteId(null);
    setNoteTitle('');
    setNoteContent('');
    setNotePinned(false);
  };

  const handleOpenNewNote = () => {
    setEditingNoteId(null);
    setNoteTitle('');
    setNoteContent('');
    setNotePinned(false);
    setShowNoteForm(true);
    window.setTimeout(() => noteTextareaRef.current?.focus(), 40);
  };

  const handleEditNote = (item: DashboardNoteItem) => {
    setEditingNoteId(item.id);
    setNoteTitle(item.judul);
    setNoteContent(item.isi);
    setNotePinned(item.pinned);
    setShowNoteForm(true);
    window.setTimeout(() => noteTextareaRef.current?.focus(), 40);
  };

  const handleSubmitNote = (event: FormEvent) => {
    event.preventDefault();
    if (!noteContent.trim()) {
      onNotify('Isi catatan tidak boleh kosong.', 'error');
      return;
    }
    onSaveNote(
      {
        judul: noteTitle,
        isi: noteContent,
        pinned: notePinned,
      },
      editingNoteId ?? undefined
    );
    resetNoteForm();
  };

  return (
    <section
      aria-label="Catatan Manual"
      className="glass-panel rounded-2xl overflow-hidden"
    >
      <div
        className={`px-4 py-3.5 sm:px-5 sm:py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
          collapsed ? '' : 'border-b border-slate-200 dark:border-[#4B6073]'
        }`}
      >
        <div className="flex items-start gap-2.5">
          <span className="w-8 h-8 rounded-xl glass-inset flex items-center justify-center shrink-0 mt-0.5">
            <StickyNote className="w-4 h-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
          </span>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-display font-bold text-base text-black dark:text-white">
                Catatan Manual
              </h2>
              {notes.length > 0 && (
                <span className="px-2 py-0.5 rounded-md text-[11px] font-mono font-semibold bg-amber-500/12 text-amber-800 dark:text-amber-300">
                  {notes.length}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
              Catatan bebas yang diisi manual untuk pengingat pekerjaan, sekolah, atau keuangan
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 no-print">
          {!collapsed && notes.length > 3 && (
            <div className="relative">
              <Search
                className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={noteSearch}
                onChange={(e) => setNoteSearch(e.target.value)}
                placeholder="Cari catatan..."
                className="h-8 pl-8 pr-2.5 rounded-lg glass-input text-xs text-black dark:text-white placeholder:text-slate-400"
              />
            </div>
          )}
          {!collapsed && (
            <button
              type="button"
              onClick={() => (showNoteForm ? resetNoteForm() : handleOpenNewNote())}
              className="h-8 px-3 rounded-lg glass-btn-primary text-xs font-semibold inline-flex items-center gap-1.5"
            >
              {showNoteForm ? (
                <>
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Tutup</span>
                </>
              ) : (
                <>
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Tambah Catatan</span>
                </>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-expanded={!collapsed}
            aria-label={collapsed ? 'Tampilkan Catatan Manual' : 'Ringkas Catatan Manual'}
            className="h-8 px-2.5 rounded-lg glass-btn-secondary text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 shrink-0"
          >
            <span>{collapsed ? 'Tampilkan' : 'Ringkas'}</span>
            {collapsed ? (
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {!collapsed && (
        <div className="p-4 sm:p-5 space-y-4">
          {showNoteForm && (
            <form
              onSubmit={handleSubmitNote}
              className="p-4 rounded-xl glass-inset border border-amber-500/20 space-y-3 no-print"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                  {editingNoteId ? 'Edit Catatan Manual' : 'Tulis Catatan Baru'}
                </span>
                <button
                  type="button"
                  onClick={() => setNotePinned((prev) => !prev)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors inline-flex items-center gap-1 ${
                    notePinned
                      ? 'bg-amber-500/20 text-amber-800 dark:text-amber-200 border-amber-500/40'
                      : 'glass-btn-secondary text-slate-600 dark:text-slate-300 border-transparent'
                  }`}
                >
                  <Pin className="w-3 h-3" aria-hidden="true" />
                  <span>{notePinned ? 'Disematkan' : 'Sematkan'}</span>
                </button>
              </div>

              <div>
                <label htmlFor="dashboard-note-title" className="sr-only">
                  Judul Catatan (Opsional)
                </label>
                <input
                  id="dashboard-note-title"
                  type="text"
                  value={noteTitle}
                  onChange={(e) => setNoteTitle(e.target.value)}
                  placeholder="Judul catatan singkat (opsional)..."
                  className="w-full h-9 px-3 rounded-lg glass-input text-xs font-semibold text-black dark:text-white placeholder:text-slate-400"
                />
              </div>

              <div>
                <label htmlFor="dashboard-note-body" className="sr-only">
                  Isi Catatan Manual
                </label>
                <textarea
                  ref={noteTextareaRef}
                  id="dashboard-note-body"
                  rows={3}
                  required
                  value={noteContent}
                  onChange={(e) => setNoteContent(e.target.value)}
                  onKeyDown={(e) => {
                    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                      e.preventDefault();
                      e.currentTarget.form?.requestSubmit();
                    }
                  }}
                  placeholder="Tulis catatan manual di sini... (Ctrl+Enter untuk simpan)"
                  className="w-full px-3 py-2 rounded-lg glass-input text-xs sm:text-sm text-black dark:text-white placeholder:text-slate-400 resize-y min-h-[76px]"
                />
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={resetNoteForm}
                  className="h-8 px-3 rounded-lg glass-btn-secondary text-xs font-medium text-black dark:text-white"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="h-8 px-3.5 rounded-lg glass-btn-primary text-xs font-semibold inline-flex items-center gap-1"
                >
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{editingNoteId ? 'Perbarui Catatan' : 'Simpan Catatan'}</span>
                </button>
              </div>
            </form>
          )}

          {sortedFilteredNotes.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {sortedFilteredNotes.map((note) => (
                <article
                  key={note.id}
                  className={`rounded-xl p-3.5 flex flex-col justify-between gap-2.5 border transition-colors ${
                    note.pinned
                      ? 'bg-amber-50/75 dark:bg-amber-950/25 border-amber-300/70 dark:border-amber-500/35'
                      : 'glass-inset border-slate-200 dark:border-[#4B6073]'
                  }`}
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex items-center gap-1.5">
                        {note.pinned && (
                          <Pin
                            className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0"
                            aria-hidden="true"
                          />
                        )}
                        <h3 className="text-xs sm:text-sm font-bold text-black dark:text-white truncate">
                          {note.judul || 'Catatan'}
                        </h3>
                      </div>

                      <div className="flex items-center gap-0.5 shrink-0 no-print">
                        <button
                          type="button"
                          onClick={() => onTogglePinNote(note.id)}
                          aria-label={note.pinned ? 'Lepas sematan catatan' : 'Sematkan catatan'}
                          title={note.pinned ? 'Lepas sematan' : 'Sematkan'}
                          className={`p-1 rounded-md transition-colors ${
                            note.pinned
                              ? 'text-amber-600 dark:text-amber-400 hover:bg-amber-500/15'
                              : 'text-slate-400 hover:text-amber-600 dark:hover:text-amber-400'
                          }`}
                        >
                          <Pin className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleEditNote(note)}
                          aria-label={`Edit catatan ${note.judul || ''}`}
                          title="Edit catatan"
                          className="p-1 rounded-md text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
                        >
                          <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (editingNoteId === note.id) resetNoteForm();
                            onDeleteNote(note.id);
                          }}
                          aria-label={`Hapus catatan ${note.judul || ''}`}
                          title="Hapus catatan"
                          className="p-1 rounded-md text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    <p className="text-xs sm:text-[13px] text-slate-700 dark:text-slate-200 whitespace-pre-wrap break-words leading-relaxed">
                      {note.isi}
                    </p>
                  </div>

                  <p className="text-[10px] text-slate-500 dark:text-slate-400 tabular-nums pt-1 border-t border-slate-200 dark:border-[#4B6073]">
                    {formatActivityTime(note.updatedAt)}
                  </p>
                </article>
              ))}
            </div>
          ) : (
            !showNoteForm && (
              <div className="py-6 px-4 text-center space-y-2.5">
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {noteSearch.trim()
                    ? 'Tidak ada catatan manual yang sesuai pencarian.'
                    : 'Belum ada catatan manual tersimpan.'}
                </p>
                {!noteSearch.trim() && (
                  <button
                    type="button"
                    onClick={handleOpenNewNote}
                    className="h-8 px-3 rounded-lg glass-btn-secondary text-xs font-semibold text-black dark:text-white inline-flex items-center gap-1.5 no-print"
                  >
                    <Plus className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                    <span>Tulis Catatan Pertama</span>
                  </button>
                )}
              </div>
            )
          )}
        </div>
      )}
    </section>
  );
}
