import { Component, type ErrorInfo, type ReactNode } from 'react';
import { signOut } from 'firebase/auth';
import { auth } from '../firebase';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorDetail: string | null;
  isFirestoreError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    errorDetail: null,
    isFirestoreError: false,
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let isFirestoreError = false;
    let errorDetail: string | null = null;
    try {
      const parsed = JSON.parse(error.message) as {
        error?: string;
        operationType?: string;
        path?: string | null;
      };
      if (parsed && typeof parsed.error === 'string' && parsed.operationType) {
        isFirestoreError = true;
        errorDetail = `${parsed.error}${parsed.path ? ` (${parsed.path})` : ''}`;
      }
    } catch {
      errorDetail = error.message || null;
    }
    return { hasError: true, errorDetail, isFirestoreError };
  }

  componentDidCatch(error: Error, _info: ErrorInfo): void {
    console.error('App ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#F3F5F8] dark:bg-[#0B0E14] p-6 text-center">
          <div className="max-w-md w-full glass-panel rounded-2xl p-6 space-y-4">
            <h1 className="font-display font-bold text-lg text-black dark:text-white">
              {this.state.isFirestoreError
                ? 'Kendala Sinkronisasi Database Firebase'
                : 'Terjadi Gangguan Tampilan'}
            </h1>
            <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              {this.state.isFirestoreError
                ? 'Permintaan ke Cloud Firestore ditolak atau gagal tersinkron. Pastikan akun Google Anda memiliki akses ke ruang kerja dan koneksi internet aktif.'
                : 'Aplikasi mengalami kendala saat memuat halaman. Muat ulang halaman untuk memulihkan tampilan.'}
            </p>
            {this.state.errorDetail && (
              <p className="text-xs font-mono text-rose-600 dark:text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-xl p-3 break-words text-left">
                {this.state.errorDetail}
              </p>
            )}
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="inline-flex items-center justify-center min-h-[40px] px-5 py-2 glass-btn-primary text-white text-sm font-semibold rounded-xl"
              >
                Muat Ulang Aplikasi
              </button>
              {this.state.isFirestoreError && (
                <button
                  type="button"
                  onClick={() => {
                    void signOut(auth).finally(() => window.location.reload());
                  }}
                  className="inline-flex items-center justify-center min-h-[40px] px-4 py-2 glass-btn-secondary text-black dark:text-white text-sm font-medium rounded-xl"
                >
                  Keluar Akun Google
                </button>
              )}
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
