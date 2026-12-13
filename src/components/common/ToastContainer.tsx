import { useToastStore } from '@/stores/useToastStore';
import { Award, CheckCircle2, Info, AlertTriangle, X, XCircle } from 'lucide-react';

export function ToastContainer() {
  const toasts = useToastStore((s) => s.toasts);
  const dismissToast = useToastStore((s) => s.dismissToast);

  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)] pointer-events-none"
      aria-live="polite"
    >
      {toasts.map((t) => {
        const icon =
          t.type === 'success' ? (
            <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0" />
          ) : t.type === 'error' ? (
            <XCircle className="h-5 w-5 text-red-400 shrink-0" />
          ) : t.type === 'warning' ? (
            <AlertTriangle className="h-5 w-5 text-amber-400 shrink-0" />
          ) : t.type === 'achievement' ? (
            <Award className="h-5 w-5 text-yellow-400 shrink-0" />
          ) : (
            <Info className="h-5 w-5 text-sky-400 shrink-0" />
          );

        return (
          <div
            key={t.id}
            className="pointer-events-auto flex items-start gap-3 rounded-xl border border-white/15 bg-slate-900/95 backdrop-blur-md p-3.5 shadow-xl text-slate-100"
          >
            {icon}
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold leading-snug">{t.title}</p>
              {t.message && <p className="text-xs text-slate-300 mt-0.5">{t.message}</p>}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              aria-label="Dismiss notification"
              className="text-slate-400 hover:text-white p-1"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
