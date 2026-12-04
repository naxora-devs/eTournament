import React, { useRef, useEffect } from 'react';
import {
  Home,
  CalendarDays,
  Trophy,
  Users,
  Shield,
  Swords,
} from 'lucide-react';
import { AppUserProfile } from '../lib/firebase';
import { TournamentFormat } from '../types/tournament';
import { EFootballLogo, ETournamentHeaderLogo } from './EFootballLogo';
import { PWAInstallButton } from './PWAInstallButton';

export type SectionId = 'hub' | 'players' | 'fixtures' | 'bracket' | 'table' | 'rules' | 'admin';
export type NavSection = SectionId;

interface NavbarProps {
  isAdmin?: boolean;
  activeSection: SectionId;
  currentUser: AppUserProfile | null;
  tournamentFormat?: TournamentFormat;
  enableAutoStandings?: boolean;
  onNavigateSection: (section: SectionId) => void;
  onOpenAuthModal: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  isAdmin = false,
  activeSection,
  currentUser,
  tournamentFormat = 'league_double',
  enableAutoStandings = true,
  onNavigateSection,
  onOpenAuthModal,
}) => {
  const isPureKnockout =
    tournamentFormat === 'knockout' || tournamentFormat === 'knockout_cup';
  const hasKnockout =
    tournamentFormat === 'knockout' ||
    tournamentFormat === 'group_knockout' ||
    tournamentFormat === 'knockout_cup' ||
    tournamentFormat === 'group_stage';
  const hasTable = !isPureKnockout && enableAutoStandings;
  const isGroupFormat =
    tournamentFormat === 'group_stage' || tournamentFormat === 'group_knockout';

  const activeTabRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (activeTabRef.current) {
      activeTabRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
        inline: 'center',
      });
    }
  }, [activeSection]);

  const desktopTabs: { id: SectionId; label: string }[] = [
    { id: 'hub', label: 'Overview' },
    { id: 'fixtures', label: 'Fixtures' },
    ...(hasKnockout
      ? [
          {
            id: 'bracket' as SectionId,
            label: isPureKnockout ? 'Bracket' : 'Playoffs',
          },
        ]
      : []),
    ...(hasTable
      ? [
          {
            id: 'table' as SectionId,
            label: isGroupFormat ? 'Groups' : 'Standings',
          },
        ]
      : []),
    { id: 'players', label: 'Teams' },
    { id: 'rules', label: 'Rules' },
    { id: 'admin', label: 'Admin' },
  ];

  // Mobile thumb-zone bottom dock: 5 balanced destinations (>=44px tap targets)
  const mobileDockTabs: {
    id: SectionId;
    label: string;
    icon: React.ReactNode;
  }[] = [
    { id: 'hub', label: 'Home', icon: <Home className="h-[18px] w-[18px]" /> },
    { id: 'fixtures', label: 'Fixtures', icon: <CalendarDays className="h-[18px] w-[18px]" /> },
    isPureKnockout || (!hasTable && hasKnockout)
      ? { id: 'bracket', label: 'Bracket', icon: <Swords className="h-[18px] w-[18px]" /> }
      : hasTable
      ? { id: 'table', label: isGroupFormat ? 'Groups' : 'Table', icon: <Trophy className="h-[18px] w-[18px]" /> }
      : { id: 'rules', label: 'Rules', icon: <Trophy className="h-[18px] w-[18px]" /> },
    { id: 'players', label: 'Teams', icon: <Users className="h-[18px] w-[18px]" /> },
    { id: 'admin', label: 'Admin', icon: <Shield className="h-[18px] w-[18px]" /> },
  ];

  return (
    <>
      {/* Top Bar: Clean 1-row mobile header (54px) + 3-zone esports desktop bar */}
      <header className="fixed top-0 left-0 right-0 z-50 w-full border-b border-[#3ce7ff]/25 bg-[#040736]/92 backdrop-blur-xl shadow-[0_8px_28px_rgba(2,4,28,0.65)]">
        <div className="mx-auto max-w-7xl px-2.5 sm:px-4 md:px-6">
          <div className="flex items-center justify-between gap-2 md:gap-6 h-[54px] md:h-[64px] w-full">
            {/* Zone 1: Brand Wordmark */}
            <button
              type="button"
              onClick={() => onNavigateSection('hub')}
              className="group flex items-center gap-2 text-left text-white no-underline transition-transform active:scale-[0.98] shrink-0 min-w-0 cursor-pointer"
              aria-label="Go to eTournament Hub overview"
            >
              {/* Compact mobile brand: transparent emblem + crisp wordmark */}
              <span className="flex sm:hidden items-center gap-2 min-w-0">
                <EFootballLogo priority size={32} className="h-8 w-8 shrink-0 drop-shadow-[0_0_10px_rgba(20,227,126,0.28)]" />
                <span className="flex flex-col leading-none min-w-0">
                  <span className="font-['Work_Sans',sans-serif] text-[15px] font-extrabold tracking-tight truncate">
                    <span className="text-[#14e37e]">e</span>
                    <span className="text-white">Tournament</span>
                  </span>
                  <span className="font-['Work_Sans',sans-serif] mt-0.5 text-[9px] font-extrabold tracking-[0.2em] text-[#ffc42e] uppercase">
                    HUB
                  </span>
                </span>
              </span>

              {/* Tablet & desktop brand: full transparent header lockup */}
              <span className="hidden sm:flex items-center">
                <ETournamentHeaderLogo priority className="h-9 md:h-10 w-auto max-w-[205px] lg:max-w-[230px] drop-shadow-[0_0_14px_rgba(20,227,126,0.2)] transition-transform duration-150 group-hover:scale-[1.02]" />
              </span>
            </button>

            {/* Zone 2: Desktop Single-Line Navigation Links */}
            <nav
              aria-label="Tournament navigation"
              className="hidden md:flex items-center justify-center gap-1 lg:gap-1.5 flex-1 min-w-0"
            >
              {desktopTabs.map((tab) => {
                const isActive = activeSection === tab.id;
                return (
                  <button
                    key={tab.id}
                    ref={isActive ? activeTabRef : null}
                    type="button"
                    onClick={() => onNavigateSection(tab.id)}
                    className={`relative px-3 lg:px-3.5 py-2 rounded-xl text-xs lg:text-[13px] font-sports tracking-wide whitespace-nowrap shrink-0 transition-all duration-150 cursor-pointer ${
                      isActive
                        ? 'text-[#eaff28] bg-gradient-to-r from-[#3ce7ff]/14 via-violet-500/14 to-[#eaff28]/10 shadow-[inset_0_0_0_1px_rgba(234,255,40,0.35)]'
                        : 'text-[#c4cffb] hover:text-white hover:bg-white/[0.06]'
                    }`}
                  >
                    <span>{tab.label}</span>
                    {tab.id === 'admin' && isAdmin && (
                      <span className="ml-1.5 inline-block h-1.5 w-1.5 rounded-full bg-emerald-400 align-middle" />
                    )}
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute bottom-0.5 left-3 right-3 h-[2px] rounded-full bg-gradient-to-r from-[#3ce7ff] via-[#a855f7] to-[#eaff28]"
                      />
                    )}
                  </button>
                );
              })}
            </nav>

            {/* Zone 3: Install Shortcut & User Profile */}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <PWAInstallButton />
              <button
                type="button"
                onClick={onOpenAuthModal}
                className="min-h-[38px] flex items-center gap-1.5 rounded-xl border border-[#3ce7ff]/35 bg-[#08115c]/90 px-2.5 sm:px-3 py-1.5 text-xs font-bold text-white transition-all hover:border-[#3ce7ff] hover:bg-[#0e1978] active:scale-[0.98] cursor-pointer whitespace-nowrap shrink-0"
                title={
                  currentUser
                    ? `Signed in as ${currentUser.displayName || currentUser.email}`
                    : 'Sign in with Google'
                }
              >
                {currentUser?.photoURL ? (
                  <img
                    src={currentUser.photoURL}
                    alt={currentUser.displayName || 'Account'}
                    width={20}
                    height={20}
                    decoding="async"
                    className="h-5 w-5 rounded-full object-cover border border-[#3ce7ff]/70 shrink-0"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <EFootballLogo priority size={16} className="h-4 w-4 shrink-0" />
                )}
                <span className="text-[11px] font-semibold hidden sm:inline max-w-[92px] truncate">
                  {currentUser?.displayName
                    ? currentUser.displayName.split(' ')[0]
                    : 'Sign In'}
                </span>
              </button>
            </div>
          </div>
        </div>
        <div className="h-[1px] w-full bg-gradient-to-r from-transparent via-[#3ce7ff]/45 to-violet-500/45" />
      </header>

      {/* Mobile Thumb-Zone Bottom Navigation Bar (<= 60px tall, 44px+ tap targets) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-50 border-t border-[#3ce7ff]/25 bg-[#040734]/95 backdrop-blur-xl shadow-[0_-8px_28px_rgba(2,4,28,0.75)] pb-safe"
      >
        <div className="h-[1px] w-full bg-gradient-to-r from-[#3ce7ff]/35 via-violet-500/50 to-[#eaff28]/35" />
        <div className="grid grid-cols-5 items-center h-[58px] px-1">
          {mobileDockTabs.map((tab) => {
            const isActive =
              activeSection === tab.id ||
              (tab.id === 'table' && activeSection === 'bracket');
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onNavigateSection(tab.id)}
                className={`relative min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-xl transition-all duration-150 active:scale-95 cursor-pointer ${
                  isActive
                    ? 'text-[#eaff28]'
                    : 'text-[#9aaae0] hover:text-white'
                }`}
              >
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute top-0.5 left-1/2 -translate-x-1/2 h-[2.5px] w-7 rounded-full bg-gradient-to-r from-[#3ce7ff] to-[#eaff28]"
                  />
                )}
                <span
                  className={`flex items-center justify-center rounded-lg p-1 transition-colors ${
                    isActive ? 'bg-[#3ce7ff]/14 text-[#eaff28]' : ''
                  }`}
                >
                  {tab.icon}
                </span>
                <span className="text-[10px] font-bold tracking-tight leading-none whitespace-nowrap">
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
};
