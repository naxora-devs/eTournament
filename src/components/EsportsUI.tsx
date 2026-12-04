import React, { useState, useEffect } from 'react';
import { AlertTriangle, ShieldAlert, X, Sparkles } from 'lucide-react';

export type TeamAvatarSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

interface TeamAvatarProps {
  src?: string;
  name: string;
  size?: TeamAvatarSize;
  /** Optional raw Tailwind size class override (e.g. from TournamentSettings) */
  sizeClassName?: string;
  highlighted?: boolean;
  shape?: 'circle' | 'rounded';
  className?: string;
}

const AVATAR_SIZE_MAP: Record<TeamAvatarSize, string> = {
  xs: 'h-6 w-6 text-[9px]',
  sm: 'h-7 w-7 sm:h-8 sm:w-8 text-[10px]',
  md: 'h-8 w-8 sm:h-9 sm:w-9 text-[11px]',
  lg: 'h-11 w-11 sm:h-12 sm:w-12 text-xs',
  xl: 'h-16 w-16 sm:h-20 sm:w-20 text-base',
};

const AVATAR_PX_MAP: Record<TeamAvatarSize, number> = {
  xs: 24,
  sm: 32,
  md: 36,
  lg: 48,
  xl: 80,
};

function getInitials(name: string): string {
  const parts = (name || '?').trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return (parts[0] || '?').slice(0, 2).toUpperCase();
}

/**
 * Consistent esports club crest / player avatar with resilient gradient fallback
 * so no broken image frame or mismatched logo dimension ever appears.
 */
export const TeamAvatar: React.FC<TeamAvatarProps> = ({
  src,
  name,
  size = 'md',
  sizeClassName,
  highlighted = false,
  shape = 'circle',
  className = '',
}) => {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [src]);

  const shapeClass = shape === 'rounded' ? 'rounded-2xl' : 'rounded-full';
  const dimClass = sizeClassName || AVATAR_SIZE_MAP[size];
  const pxDim = AVATAR_PX_MAP[size];
  const ringClass = highlighted
    ? 'border-[#eaff28] shadow-[0_0_12px_rgba(234,255,40,0.32)]'
    : 'border-[#3ce7ff]/55 shadow-[0_2px_10px_rgba(5,8,66,0.55)]';

  if (!src || imgError) {
    return (
      <div
        aria-label={name}
        className={`${dimClass} ${shapeClass} ${ringClass} shrink-0 inline-flex items-center justify-center border bg-gradient-to-br from-[#13258c] via-[#1b1c7a] to-[#3b1c80] font-sports font-black text-white select-none ${className}`}
      >
        {getInitials(name)}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={name}
      width={pxDim}
      height={pxDim}
      referrerPolicy="no-referrer"
      loading="lazy"
      decoding="async"
      onError={() => setImgError(true)}
      className={`${dimClass} ${shapeClass} ${ringClass} shrink-0 border object-cover bg-[#060b44] transition-transform duration-200 ${className}`}
    />
  );
};

interface ConfirmDialogProps {
  isOpen: boolean;
  title: string;
  description: string;
  details?: string[];
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'warning' | 'primary';
  isBusy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Accessible esports confirmation dialog for important or destructive admin actions.
 */
export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  isOpen,
  title,
  description,
  details = [],
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'warning',
  isBusy = false,
  onConfirm,
  onCancel,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isBusy) onCancel();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isBusy, onCancel]);

  if (!isOpen) return null;

  const isDanger = tone === 'danger';
  const isWarning = tone === 'warning';

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-[#020420]/80 backdrop-blur-md p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      onClick={() => !isBusy && onCancel()}
    >
      <div
        className={`w-full max-w-md rounded-2xl border bg-gradient-to-b from-[#0c1464] via-[#070d4a] to-[#040730] p-5 sm:p-6 shadow-[0_24px_60px_rgba(2,4,28,0.85)] animate-toast-in ${
          isDanger
            ? 'border-rose-500/55'
            : isWarning
            ? 'border-amber-400/50'
            : 'border-[#3ce7ff]/45'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div
              className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl border ${
                isDanger
                  ? 'border-rose-400/50 bg-rose-500/15 text-rose-300'
                  : isWarning
                  ? 'border-amber-400/50 bg-amber-500/15 text-amber-300'
                  : 'border-[#3ce7ff]/50 bg-[#3ce7ff]/15 text-[#3ce7ff]'
              }`}
            >
              {isDanger ? (
                <ShieldAlert className="h-5 w-5" />
              ) : isWarning ? (
                <AlertTriangle className="h-5 w-5" />
              ) : (
                <Sparkles className="h-5 w-5" />
              )}
            </div>
            <div>
              <h3
                id="confirm-dialog-title"
                className="font-sports text-lg sm:text-xl font-bold text-white leading-tight"
              >
                {title}
              </h3>
              <p className="mt-1 text-xs sm:text-sm text-[#c5d0fa] leading-relaxed">
                {description}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onCancel}
            disabled={isBusy}
            aria-label="Close confirmation dialog"
            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#8e9bd4] hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {details.length > 0 && (
          <ul className="mt-4 space-y-1.5 rounded-xl border border-[#3ce7ff]/18 bg-[#040732]/85 p-3 text-xs text-[#c5d0fa]">
            {details.map((item, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#3ce7ff]" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-5 flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            disabled={isBusy}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-[#3ce7ff]/30 bg-[#070f52] text-xs font-bold text-[#c5d0fa] hover:bg-[#0d1870] hover:text-white transition-colors cursor-pointer"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isBusy}
            className={`min-h-[44px] px-5 py-2 rounded-xl text-xs font-extrabold uppercase tracking-wide transition-all cursor-pointer active:scale-[0.98] disabled:opacity-60 ${
              isDanger
                ? 'bg-gradient-to-r from-rose-500 to-rose-600 text-white shadow-[0_6px_20px_rgba(244,63,94,0.35)] hover:from-rose-400 hover:to-rose-500'
                : isWarning
                ? 'bg-gradient-to-r from-amber-400 to-[#eaff28] text-[#050842] shadow-[0_6px_20px_rgba(234,255,40,0.28)]'
                : 'bg-gradient-to-r from-[#3ce7ff] to-[#6366f1] text-[#050842] shadow-[0_6px_20px_rgba(60,231,255,0.28)]'
            }`}
          >
            {isBusy ? 'Working...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};

interface SectionEmptyStateProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  tone?: 'blue' | 'gold' | 'violet';
  action?: React.ReactNode;
  actionLabel?: string;
  onAction?: () => void;
  secondaryLabel?: string;
  onSecondaryAction?: () => void;
}

/**
 * Clean, intentional esports empty state with optional clear-filter or CTA action.
 */
export const SectionEmptyState: React.FC<SectionEmptyStateProps> = ({
  icon,
  title,
  description,
  tone = 'blue',
  action,
  actionLabel,
  onAction,
  secondaryLabel,
  onSecondaryAction,
}) => {
  const iconToneClass =
    tone === 'gold'
      ? 'border-[#eaff28]/45 bg-gradient-to-br from-[#2a2508] via-[#13176e] to-[#0e1b7a] text-[#eaff28] shadow-[0_0_24px_rgba(234,255,40,0.2)]'
      : tone === 'violet'
      ? 'border-violet-400/45 bg-gradient-to-br from-[#2e1674] via-[#171670] to-[#0e1b7a] text-violet-300 shadow-[0_0_24px_rgba(139,92,246,0.22)]'
      : 'border-[#3ce7ff]/35 bg-gradient-to-br from-[#0e1b7a] via-[#13176e] to-[#2e1674] text-[#3ce7ff] shadow-[0_0_24px_rgba(60,231,255,0.18)]';

  return (
    <div className="relative overflow-hidden rounded-2xl border border-[#3ce7ff]/20 bg-gradient-to-b from-[#091158]/70 to-[#040734]/85 px-5 py-9 sm:py-12 text-center">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(99,102,241,0.16),transparent_65%)]"
      />
      <div className="relative z-10 mx-auto max-w-md flex flex-col items-center">
        <div className={`grid h-14 w-14 place-items-center rounded-2xl border ${iconToneClass}`}>
          {icon}
        </div>
        <h3 className="font-sports mt-4 text-lg sm:text-xl font-bold text-white tracking-wide text-balance">
          {title}
        </h3>
        <p className="mt-1.5 text-xs sm:text-sm text-[#b9c4f0] leading-relaxed">
          {description}
        </p>

        {(action || actionLabel || secondaryLabel) && (
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            {action}
            {actionLabel && onAction && (
              <button
                type="button"
                onClick={onAction}
                className="min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#3ce7ff] to-[#6366f1] px-5 py-2 text-xs font-extrabold text-[#050842] shadow-[0_6px_20px_rgba(60,231,255,0.25)] hover:brightness-110 active:scale-[0.98] transition-all cursor-pointer"
              >
                {actionLabel}
              </button>
            )}
            {secondaryLabel && onSecondaryAction && (
              <button
                type="button"
                onClick={onSecondaryAction}
                className="min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl border border-[#3ce7ff]/35 bg-[#071056] px-4 py-2 text-xs font-bold text-[#c5d0fa] hover:border-[#3ce7ff] hover:text-white transition-colors cursor-pointer"
              >
                {secondaryLabel}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

/**
 * Lightweight skeleton loader shown briefly during initial live cloud sync.
 */
export const FixturesLoadingSkeleton: React.FC = () => (
  <div className="space-y-3 p-3 sm:p-4" aria-label="Loading tournament fixtures" role="status">
    <div className="flex items-center justify-between rounded-xl border border-[#3ce7ff]/15 bg-[#060a44]/80 px-3.5 py-2.5">
      <div className="h-4 w-28 rounded-md esports-skeleton" />
      <div className="h-4 w-32 rounded-md esports-skeleton hidden sm:block" />
      <div className="h-5 w-24 rounded-full esports-skeleton" />
    </div>
    {[0, 1, 2].map((idx) => (
      <div
        key={idx}
        className="rounded-xl border border-[#3ce7ff]/15 bg-[#060b44]/75 p-3 space-y-2.5"
      >
        {[0, 1].map((legIdx) => (
          <div key={legIdx} className="flex items-center justify-between gap-3">
            <div className="h-5 w-16 rounded-full esports-skeleton shrink-0" />
            <div className="flex-1 flex items-center justify-end gap-2">
              <div className="h-3.5 w-20 sm:w-28 rounded esports-skeleton" />
              <div className="h-7 w-7 rounded-full esports-skeleton shrink-0" />
            </div>
            <div className="h-7 w-14 rounded-md esports-skeleton shrink-0" />
            <div className="flex-1 flex items-center justify-start gap-2">
              <div className="h-7 w-7 rounded-full esports-skeleton shrink-0" />
              <div className="h-3.5 w-20 sm:w-28 rounded esports-skeleton" />
            </div>
          </div>
        ))}
      </div>
    ))}
  </div>
);
