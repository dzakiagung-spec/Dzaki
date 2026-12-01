import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message || 'Terjadi kesalahan pada aplikasi.' };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      let parsedMsg = this.state.message;
      try {
        const obj = JSON.parse(this.state.message);
        if (obj?.error) {
          parsedMsg = `Akses data ditolak atau gagal (${obj.operationType} pada ${obj.path}): ${obj.error}`;
        }
      } catch {
        // plain string message
      }

      return (
        <div className="min-h-screen flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-[#FFFDF7] border-2 border-amber-400 rounded-xl shadow-lg overflow-hidden">
            <div className="sunda-ornament-bar" />
            <div className="p-6 space-y-4">
              <div className="flex items-center gap-3 text-[#7c1d24]">
                <AlertTriangle className="w-6 h-6 shrink-0" />
                <h2 className="text-lg font-bold text-[#4a0e17]">Terjadi Kendala Akses Data</h2>
              </div>
              <p className="text-sm text-stone-700 leading-relaxed break-words">{parsedMsg}</p>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-gradient-to-r from-[#6b151b] to-[#9a3412] rounded-lg hover:from-[#4a0e17] hover:to-[#7c2d12] transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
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
