import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorDetail: string | null;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    errorDetail: null,
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorDetail: error.message || null,
    };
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
              Terjadi Gangguan Tampilan
            </h1>
            <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              Aplikasi mengalami kendala saat memuat halaman. Muat ulang halaman untuk memulihkan tampilan; seluruh data tetap tersimpan aman di perangkat Anda.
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
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
