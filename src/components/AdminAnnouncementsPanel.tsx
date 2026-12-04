import React, { useState, useEffect } from 'react';
import { Megaphone, Pin, Trash2, Plus, Save, CheckCircle2, AlertCircle } from 'lucide-react';
import {
  AnnouncementCategory,
  TournamentAnnouncement,
  TournamentFormat,
  TournamentSettings,
} from '../types/tournament';
import {
  TOURNAMENT_SETTINGS_LIMITS,
  normalizeTournamentSettings,
} from '../utils/tournamentSettings';

interface AdminAnnouncementsPanelProps {
  savedSettings: TournamentSettings;
  tournamentFormat: TournamentFormat;
  onSaveSettings?: (
    nextSettings: TournamentSettings,
    nextFormat?: TournamentFormat
  ) => Promise<{ ok: boolean; error?: string }>;
  onToast?: (message: string, type?: 'success' | 'info' | 'error') => void;
}

export const AdminAnnouncementsPanel: React.FC<AdminAnnouncementsPanelProps> = ({
  savedSettings,
  tournamentFormat,
  onSaveSettings,
  onToast,
}) => {
  const [enabled, setEnabled] = useState<boolean>(
    Boolean(savedSettings.enableAnnouncements)
  );
  const [announcements, setAnnouncements] = useState<TournamentAnnouncement[]>(
    savedSettings.announcements || []
  );
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [category, setCategory] = useState<AnnouncementCategory>('info');
  const [pinned, setPinned] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; isError: boolean } | null>(null);

  useEffect(() => {
    setEnabled(Boolean(savedSettings.enableAnnouncements));
    setAnnouncements(savedSettings.announcements || []);
  }, [savedSettings]);

  const persistAnnouncements = async (
    nextEnabled: boolean,
    nextList: TournamentAnnouncement[],
    successMsg: string
  ) => {
    if (!onSaveSettings) return;
    setIsSaving(true);
    setFeedback(null);
    try {
      const nextSettings = normalizeTournamentSettings({
        ...savedSettings,
        enableAnnouncements: nextEnabled,
        announcements: nextList,
      });
      const res = await onSaveSettings(nextSettings, tournamentFormat);
      if (res.ok) {
        setFeedback({ text: successMsg, isError: false });
        onToast?.(successMsg, 'success');
      } else {
        setFeedback({
          text: res.error || 'Could not save announcements.',
          isError: true,
        });
      }
    } catch (err: any) {
      setFeedback({
        text: err?.message || 'Unexpected error saving announcements.',
        isError: true,
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleBanner = async () => {
    const next = !enabled;
    setEnabled(next);
    await persistAnnouncements(
      next,
      announcements,
      next
        ? 'Public announcements banner enabled.'
        : 'Public announcements banner hidden.'
    );
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title
      .trim()
      .slice(0, TOURNAMENT_SETTINGS_LIMITS.announcementTitleMax);
    const cleanBody = body
      .trim()
      .slice(0, TOURNAMENT_SETTINGS_LIMITS.announcementBodyMax);
    if (!cleanTitle) {
      setFeedback({ text: 'Enter an announcement title first.', isError: true });
      return;
    }
    if (announcements.length >= TOURNAMENT_SETTINGS_LIMITS.maxAnnouncements) {
      setFeedback({
        text: `Maximum ${TOURNAMENT_SETTINGS_LIMITS.maxAnnouncements} announcements allowed. Delete an older one first.`,
        isError: true,
      });
      return;
    }

    const item: TournamentAnnouncement = {
      id: `ann-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      title: cleanTitle,
      body: cleanBody,
      category,
      pinned,
      createdAt: new Date().toISOString(),
    };
    const nextList = [item, ...announcements];
    setAnnouncements(nextList);
    setTitle('');
    setBody('');
    setPinned(false);
    await persistAnnouncements(
      true,
      nextList,
      'Announcement published live.'
    );
    setEnabled(true);
  };

  const handleTogglePin = async (id: string) => {
    const nextList = announcements.map((a) =>
      a.id === id ? { ...a, pinned: !a.pinned } : a
    );
    setAnnouncements(nextList);
    await persistAnnouncements(enabled, nextList, 'Announcement pin updated.');
  };

  const handleDelete = async (id: string) => {
    const nextList = announcements.filter((a) => a.id !== id);
    setAnnouncements(nextList);
    await persistAnnouncements(enabled, nextList, 'Announcement removed.');
  };

  return (
    <div className="space-y-5">
      {/* Visibility Switch */}
      <div className="rounded-xl border border-[#3ce7ff]/20 bg-[#070e4f]/85 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#050a42] border border-[#3ce7ff]/25 text-[#ffc42e]">
            <Megaphone className="h-5 w-5" />
          </span>
          <div>
            <h3 className="font-sports text-lg text-white">Tournament Announcements</h3>
            <p className="mt-0.5 text-xs text-[#9fb0e8]">
              Broadcast matchday reminders, rule clarifications, and schedule notices on the public hub.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleToggleBanner}
          disabled={isSaving}
          className={`min-h-[40px] inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            enabled
              ? 'border-[#14e37e]/60 bg-[#14e37e]/15 text-[#14e37e] hover:bg-[#14e37e]/25'
              : 'border-[#3ce7ff]/30 bg-[#050a42] text-[#b9c4f0] hover:border-[#3ce7ff] hover:text-white'
          }`}
        >
          <span>{enabled ? 'Banner Visible on Hub' : 'Banner Hidden'}</span>
        </button>
      </div>

      {feedback && (
        <div
          className={`flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-medium ${
            feedback.isError
              ? 'border-rose-500/40 bg-rose-950/50 text-rose-200'
              : 'border-emerald-400/40 bg-emerald-950/40 text-emerald-200'
          }`}
        >
          {feedback.isError ? (
            <AlertCircle className="h-4 w-4 shrink-0" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Composer Form */}
      <form
        onSubmit={handleAdd}
        className="rounded-xl border border-[#3ce7ff]/20 bg-[#070e4f]/85 p-4 sm:p-5 space-y-4"
      >
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#3ce7ff]/15">
          <h4 className="font-sports text-base text-white">Post New Announcement</h4>
          <span className="text-xs font-mono text-[#8e9bd4] tabular-nums">
            {announcements.length} / {TOURNAMENT_SETTINGS_LIMITS.maxAnnouncements} active
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="md:col-span-2">
            <label
              htmlFor="admin-ann-title"
              className="block text-xs font-semibold text-[#c5d0fa] mb-1.5"
            >
              Title
            </label>
            <input
              id="admin-ann-title"
              type="text"
              maxLength={TOURNAMENT_SETTINGS_LIMITS.announcementTitleMax}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Matchday 8 kicks off at 21:00"
              className="w-full rounded-lg border border-[#3ce7ff]/30 bg-[#040736] px-3 py-2 text-sm text-white placeholder-[#7f8ec8] focus:border-[#3ce7ff] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="admin-ann-category"
              className="block text-xs font-semibold text-[#c5d0fa] mb-1.5"
            >
              Category
            </label>
            <select
              id="admin-ann-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as AnnouncementCategory)}
              className="w-full rounded-lg border border-[#3ce7ff]/30 bg-[#040736] px-3 py-2 text-sm text-white focus:border-[#3ce7ff] focus:outline-none"
            >
              <option value="info">General Info</option>
              <option value="schedule">Schedule Update</option>
              <option value="important">Important Alert</option>
              <option value="result">Match Result Notice</option>
            </select>
          </div>
        </div>

        <div>
          <label
            htmlFor="admin-ann-body"
            className="block text-xs font-semibold text-[#c5d0fa] mb-1.5"
          >
            Message Details (optional)
          </label>
          <textarea
            id="admin-ann-body"
            rows={2}
            maxLength={TOURNAMENT_SETTINGS_LIMITS.announcementBodyMax}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Share lobby instructions, deadline reminders, or bracket updates..."
            className="w-full rounded-lg border border-[#3ce7ff]/30 bg-[#040736] px-3 py-2 text-sm text-white placeholder-[#7f8ec8] focus:border-[#3ce7ff] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <label className="inline-flex items-center gap-2 text-xs text-[#c5d0fa] cursor-pointer">
            <input
              type="checkbox"
              checked={pinned}
              onChange={(e) => setPinned(e.target.checked)}
              className="h-4 w-4 rounded border-[#3ce7ff]/40 bg-[#040736] accent-[#eaff28]"
            />
            <span>Pin to top of announcements banner</span>
          </label>

          <button
            type="submit"
            disabled={isSaving || !title.trim()}
            className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-[#eaff28] px-4 py-2 text-xs font-extrabold text-[#050842] hover:brightness-105 disabled:opacity-50 transition-all cursor-pointer whitespace-nowrap shrink-0"
          >
            {isSaving ? <Save className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            <span>{isSaving ? 'Publishing...' : 'Publish Announcement'}</span>
          </button>
        </div>
      </form>

      {/* Active Announcements List */}
      <div className="rounded-xl border border-[#3ce7ff]/20 bg-[#070e4f]/85 p-4 sm:p-5">
        <h4 className="font-sports text-base text-white pb-3 border-b border-[#3ce7ff]/15">
          Published Announcements
        </h4>

        {announcements.length === 0 ? (
          <p className="py-8 text-center text-xs text-[#9fb0e8]">
            No announcements published yet. Use the form above to broadcast a tournament update.
          </p>
        ) : (
          <div className="mt-2 divide-y divide-[#3ce7ff]/12">
            {announcements.map((item) => (
              <div
                key={item.id}
                className="py-3 flex items-start justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-white">
                      {item.title}
                    </span>
                    <span className="text-[11px] font-mono text-[#8e9bd4]">
                      · {item.category}
                      {item.pinned ? ' · Pinned' : ''}
                    </span>
                  </div>
                  {item.body && (
                    <p className="mt-1 text-xs text-[#b9c4f0] leading-relaxed">
                      {item.body}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => handleTogglePin(item.id)}
                    className={`flex h-8 w-8 items-center justify-center rounded-lg border transition-colors cursor-pointer ${
                      item.pinned
                        ? 'border-[#ffc42e]/60 bg-[#ffc42e]/15 text-[#ffc42e]'
                        : 'border-[#3ce7ff]/25 bg-[#050a42] text-[#8e9bd4] hover:text-white'
                    }`}
                    title={item.pinned ? 'Unpin announcement' : 'Pin announcement'}
                  >
                    <Pin className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => handleDelete(item.id)}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-rose-500/30 bg-rose-950/40 text-rose-300 hover:bg-rose-900/60 hover:text-white transition-colors cursor-pointer"
                    title="Delete announcement"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
