import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // Prevent silent white screen in production
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#EAF1FA] dark:bg-[#060B18] p-6 text-center">
          <div className="max-w-md w-full glass-panel rounded-2xl p-6 space-y-4">
            <h1 className="font-display font-bold text-lg text-black dark:text-white">
              Terjadi Gangguan Tampilan
            </h1>
            <p className="text-sm text-slate-700 dark:text-slate-300">
              Aplikasi mengalami kendala saat memuat halaman. Muat ulang halaman untuk memulihkan tampilan.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center justify-center min-h-[40px] px-5 py-2 glass-btn-primary text-white text-sm font-semibold rounded-xl"
            >
              Muat Ulang Aplikasi
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
