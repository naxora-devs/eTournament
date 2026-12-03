import React, { useMemo, useState } from 'react';
import {
  Megaphone,
  Pin,
  Trophy,
  CalendarClock,
  Info,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { AnnouncementCategory, TournamentAnnouncement } from '../types/tournament';

interface AnnouncementsBannerProps {
  announcements: TournamentAnnouncement[];
}

const CATEGORY_META: Record<
  AnnouncementCategory,
  {
    label: string;
    badgeClass: string;
    borderClass: string;
    iconBgClass: string;
  }
> = {
  urgent: {
    label: 'Urgent',
    badgeClass: 'bg-rose-500/20 text-rose-200 border-rose-400/45',
    borderClass: 'border-rose-400/40 hover:border-rose-300/65',
    iconBgClass: 'bg-rose-500/15 text-rose-300 border-rose-400/35',
  },
  matchday: {
    label: 'Matchday',
    badgeClass: 'bg-sky-500/20 text-sky-200 border-sky-400/45',
    borderClass: 'border-[#3ce7ff]/35 hover:border-[#3ce7ff]/60',
    iconBgClass: 'bg-[#3ce7ff]/15 text-[#3ce7ff] border-[#3ce7ff]/35',
  },
  trophy: {
    label: 'Tournament',
    badgeClass: 'bg-[#eaff28]/15 text-[#eaff28] border-[#eaff28]/45',
    borderClass: 'border-[#eaff28]/35 hover:border-[#eaff28]/60',
    iconBgClass: 'bg-[#eaff28]/15 text-[#eaff28] border-[#eaff28]/35',
  },
  info: {
    label: 'Update',
    badgeClass: 'bg-indigo-500/20 text-indigo-200 border-indigo-400/45',
    borderClass: 'border-indigo-400/35 hover:border-indigo-300/60',
    iconBgClass: 'bg-indigo-500/15 text-indigo-300 border-indigo-400/35',
  },
};

function CategoryIcon({ category }: { category: AnnouncementCategory }) {
  switch (category) {
    case 'urgent':
      return <AlertTriangle className="h-4 w-4" />;
    case 'matchday':
      return <CalendarClock className="h-4 w-4" />;
    case 'trophy':
      return <Trophy className="h-4 w-4" />;
    default:
      return <Info className="h-4 w-4" />;
  }
}

function formatDateChip(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return '';
  try {
    return parsed.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  } catch {
    return '';
  }
}

export const AnnouncementsBanner: React.FC<AnnouncementsBannerProps> = ({ announcements }) => {
  const [showAll, setShowAll] = useState(false);

  const sorted = useMemo(() => {
    return [...announcements].sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return (b.createdAt || '').localeCompare(a.createdAt || '');
    });
  }, [announcements]);

  if (sorted.length === 0) return null;

  const visibleItems = showAll ? sorted : sorted.slice(0, 2);
  const hiddenCount = sorted.length - visibleItems.length;

  return (
    <section
      aria-label="Tournament announcements"
      className="mx-auto max-w-6xl px-2.5 sm:px-4 mt-3 sm:mt-4"
    >
      <div className="esports-panel rounded-2xl p-3 sm:p-4">
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <div className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-[#3ce7ff]/35 bg-[#3ce7ff]/12 text-[#3ce7ff]">
              <Megaphone className="h-3.5 w-3.5" />
            </div>
            <h2 className="font-sports text-sm sm:text-base font-extrabold uppercase tracking-wider text-white truncate">
              Official Announcements
            </h2>
            <span className="rounded-full border border-[#3ce7ff]/25 bg-[#060d4c] px-2 py-0.5 text-[10px] font-bold text-[#9fb3ff]">
              {sorted.length}
            </span>
          </div>

          {sorted.length > 2 && (
            <button
              type="button"
              onClick={() => setShowAll((prev) => !prev)}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#3ce7ff]/30 bg-[#08125c] px-2.5 py-1 text-[11px] font-bold text-[#c5d0fa] hover:border-[#3ce7ff] hover:text-white transition-colors cursor-pointer shrink-0"
            >
              {showAll ? (
                <>
                  Show Less <ChevronUp className="h-3.5 w-3.5" />
                </>
              ) : (
                <>
                  +{hiddenCount} More <ChevronDown className="h-3.5 w-3.5" />
                </>
              )}
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {visibleItems.map((item) => {
            const meta = CATEGORY_META[item.category] || CATEGORY_META.info;
            const dateLabel = formatDateChip(item.createdAt);
            const isSingle = visibleItems.length === 1;

            return (
              <article
                key={item.id}
                className={`rounded-xl border bg-[#050a3d]/90 p-3 transition-colors ${meta.borderClass} ${
                  isSingle ? 'md:col-span-2' : ''
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <div
                    className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg border ${meta.iconBgClass}`}
                  >
                    <CategoryIcon category={item.category} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5 mb-1">
                      <span
                        className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ${meta.badgeClass}`}
                      >
                        {meta.label}
                      </span>
                      {item.pinned && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-[#eaff28]/35 bg-[#eaff28]/10 px-1.5 py-0.5 text-[10px] font-bold text-[#eaff28]">
                          <Pin className="h-2.5 w-2.5" /> Pinned
                        </span>
                      )}
                      {dateLabel && (
                        <span className="ml-auto text-[10px] font-semibold text-[#8e9bd4]">
                          {dateLabel}
                        </span>
                      )}
                    </div>
                    <h3 className="text-xs sm:text-sm font-extrabold text-white leading-snug break-words">
                      {item.title}
                    </h3>
                    {item.body && (
                      <p className="mt-1 text-xs text-[#b9c4f0] leading-relaxed break-words">
                        {item.body}
                      </p>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
};
