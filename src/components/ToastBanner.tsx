import React from 'react';
import { CheckCircle2, AlertTriangle, RotateCcw, Sparkles } from 'lucide-react';

export interface ToastMessage {
  id: string;
  text: string;
  tone: 'success' | 'info' | 'recovery' | 'warning';
}

interface ToastBannerProps {
  toast: ToastMessage | null;
}

export const ToastBanner: React.FC<ToastBannerProps> = ({ toast }) => {
  if (!toast) return null;

  const style =
    toast.tone === 'success'
      ? 'border-emerald-400/40 bg-emerald-950/85 text-emerald-100'
      : toast.tone === 'recovery'
        ? 'border-amber-400/45 bg-amber-950/85 text-amber-100'
        : toast.tone === 'warning'
          ? 'border-rose-400/45 bg-rose-950/85 text-rose-100'
          : 'border-violet-400/45 bg-[#160F2E]/92 text-violet-100';

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-5 z-[60] flex justify-center px-4 safe-bottom">
      <div
        className={`animate-enter flex max-w-md items-center gap-2.5 rounded-2xl border px-4 py-3 text-xs font-semibold shadow-2xl backdrop-blur-xl ${style}`}
      >
        {toast.tone === 'success' ? (
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-300" />
        ) : toast.tone === 'recovery' ? (
          <RotateCcw className="h-4 w-4 shrink-0 text-amber-300" />
        ) : toast.tone === 'warning' ? (
          <AlertTriangle className="h-4 w-4 shrink-0 text-rose-300" />
        ) : (
          <Sparkles className="h-4 w-4 shrink-0 text-violet-300" />
        )}
        <span>{toast.text}</span>
      </div>
    </div>
  );
};
