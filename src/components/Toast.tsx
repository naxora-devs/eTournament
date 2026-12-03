import React from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

export interface ToastMessage {
  id: string;
  text: string;
  type?: 'success' | 'error' | 'info';
}

interface ToastProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export const ToastContainer: React.FC<ToastProps> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-20 md:bottom-5 left-3 right-3 sm:left-auto sm:right-5 z-[90] flex flex-col gap-2.5 sm:max-w-sm pointer-events-none"
    >
      {toasts.map((toast) => {
        const isError = toast.type === 'error';
        const isSuccess = toast.type === 'success' || !toast.type;

        return (
          <div
            key={toast.id}
            role={isError ? 'alert' : 'status'}
            className={`pointer-events-auto flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs sm:text-[13px] font-semibold shadow-[0_14px_34px_rgba(2,4,28,0.85)] backdrop-blur-xl transition-all animate-toast-in ${
              isError
                ? 'border-rose-400/60 bg-gradient-to-r from-[#2c091c]/95 to-[#1b0716]/95 text-rose-100'
                : isSuccess
                ? 'border-[#3ce7ff]/55 bg-gradient-to-r from-[#071663]/95 to-[#0d1258]/95 text-white'
                : 'border-violet-400/55 bg-gradient-to-r from-[#13105e]/95 to-[#1c105e]/95 text-[#e2e8ff]'
            }`}
          >
            <div className="flex items-start gap-2.5 min-w-0">
              <div
                className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-lg ${
                  isError
                    ? 'bg-rose-500/20 text-rose-300'
                    : isSuccess
                    ? 'bg-[#eaff28]/15 text-[#eaff28]'
                    : 'bg-violet-500/20 text-[#3ce7ff]'
                }`}
              >
                {isError ? (
                  <AlertCircle className="h-3.5 w-3.5" />
                ) : isSuccess ? (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                ) : (
                  <Info className="h-3.5 w-3.5" />
                )}
              </div>
              <div className="min-w-0">
                <span className="block text-[10px] font-bold uppercase tracking-wider opacity-80 leading-none mb-0.5">
                  {isError ? 'Action Failed' : isSuccess ? 'Saved' : 'Notice'}
                </span>
                <span className="block leading-snug break-words">{toast.text}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Dismiss notification"
              className="min-h-[36px] min-w-[36px] shrink-0 flex items-center justify-center rounded-lg text-[#9fb0e8] hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
