import React from 'react';
import { AlertCircle, X } from 'lucide-react';

interface ConfirmModalProps {
  open: boolean;
  title: string;
  description: string;
  details?: string[];
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'primary' | 'danger';
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  open,
  title,
  description,
  details,
  confirmLabel = 'Konfirmasi & Lanjutkan',
  cancelLabel = 'Batal',
  tone = 'primary',
  loading = false,
  onConfirm,
  onCancel,
}) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2b090f]/60 backdrop-blur-[2px] p-4">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-md bg-[#FFFDF7] border-2 border-amber-400 rounded-xl shadow-xl overflow-hidden"
      >
        <div className="sunda-ornament-bar" />
        <div className="p-6 space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <AlertCircle
                className={`w-5 h-5 shrink-0 ${tone === 'danger' ? 'text-rose-700' : 'text-[#7c1d24]'}`}
              />
              <h3 className="text-base font-bold text-[#4a0e17]">{title}</h3>
            </div>
            <button
              type="button"
              onClick={onCancel}
              disabled={loading}
              className="text-amber-800 hover:text-[#4a0e17] p-1 rounded-md"
              aria-label="Tutup dialog"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <p className="text-sm text-stone-700 leading-relaxed">{description}</p>

          {details && details.length > 0 && (
            <ul className="bg-amber-50 border border-amber-200 rounded-lg p-3 space-y-1.5 text-xs text-amber-950">
              {details.map((item, idx) => (
                <li key={idx}>• {item}</li>
              ))}
            </ul>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onCancel}
              disabled={loading}
              className="px-4 py-2 text-sm font-medium text-amber-950 bg-amber-50 border border-amber-300 rounded-lg hover:bg-amber-100 transition-colors whitespace-nowrap shrink-0"
            >
              {cancelLabel}
            </button>
            <button
              type="button"
              onClick={onConfirm}
              disabled={loading}
              className={`px-4 py-2 text-sm font-semibold text-white rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-60 ${
                tone === 'danger'
                  ? 'bg-rose-700 hover:bg-rose-800'
                  : 'bg-gradient-to-r from-[#6b151b] to-[#9a3412] hover:from-[#4a0e17] hover:to-[#7c2d12]'
              }`}
            >
              {loading ? 'Memproses...' : confirmLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
