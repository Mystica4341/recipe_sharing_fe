import { useEffect } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  busy?: boolean;
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  cancelLabel,
  danger = true,
  busy = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const { lang } = useLanguage();

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, busy, onCancel]);

  if (!open) return null;

  const resolvedCancel = cancelLabel ?? (lang === 'vi' ? 'Hủy' : 'Cancel');
  const resolvedConfirm = confirmLabel ?? (lang === 'vi' ? 'Xác nhận' : 'Confirm');

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-[#1C1917]/50 p-4 backdrop-blur-xs"
      onClick={() => {
        if (!busy) onCancel();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md overflow-hidden rounded-3xl border border-[#E6DDD0] bg-white shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3 px-6 pt-6">
          <div className="flex items-start gap-3">
            <span
              className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
                danger ? 'bg-red-50 text-red-600' : 'bg-[#F8EBDF] text-[#C84B31]'
              }`}
            >
              <AlertTriangle className="h-5 w-5" />
            </span>
            <div>
              <h2
                id="confirm-dialog-title"
                className="font-editorial text-xl font-semibold text-[#1C1917]"
              >
                {title}
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-[#57534E]">{message}</p>
            </div>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            aria-label={lang === 'vi' ? 'Đóng' : 'Close'}
            className="rounded-full p-1.5 text-[#78716C] transition hover:bg-[#F2ECE1] hover:text-[#1C1917] disabled:opacity-40 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-6 flex items-center justify-end gap-2.5 border-t border-[#F2ECE1] bg-[#FAF7F2] px-6 py-4">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="rounded-full border border-[#E6DDD0] bg-white px-4 py-2 text-xs font-semibold text-[#57534E] transition hover:border-[#1C1917] hover:text-[#1C1917] disabled:opacity-40 cursor-pointer"
          >
            {resolvedCancel}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void onConfirm()}
            className={`rounded-full px-5 py-2 text-xs font-semibold text-white transition disabled:opacity-50 cursor-pointer ${
              danger
                ? 'bg-red-600 hover:bg-red-700'
                : 'bg-[#C84B31] hover:bg-[#A63A24]'
            }`}
          >
            {busy ? (lang === 'vi' ? 'Đang xử lý...' : 'Working...') : resolvedConfirm}
          </button>
        </div>
      </div>
    </div>
  );
}
