'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useLanguage } from '@/context/LanguageContext';
import { useAuth } from '@/context/AuthContext';
import { useOffline } from '@/context/OfflineContext';
import { api } from '@/lib/api';
import { Announcement, AttendanceSubmissionNotification, GradeSubmissionNotification, PasswordResetNotification } from '@/lib/types';
import ChangePasswordModal from './ChangePasswordModal';
import TelegramSettingsModal from './TelegramSettingsModal';
import {
  Menu,
  Globe,
  Shield,
  Bell,
  Wifi,
  WifiOff,
  RefreshCw,
  CheckCircle2,
  Pin,
  Megaphone,
  CheckCheck,
  ArrowRight,
  KeyRound,
  ClipboardCheck,
  Award,
  Send
} from 'lucide-react';

interface HeaderProps {
  onOpenMobile: () => void;
  title: string;
  onNavigateTab?: (tab: string) => void;
  onSelectAttendanceSubmission?: (classId: number, date: string) => void;
  onSelectGradeSubmission?: (classId: number, period: string) => void;
}

const SEEN_STORAGE_KEY = 'sms_seen_announcement_ids';

function formatRelativeDate(isoDate: string, locale: 'km' | 'en'): string {
  const ts = Date.parse(isoDate);
  if (Number.isNaN(ts)) return '';
  const diffMins = Math.floor((Date.now() - ts) / 60_000);
  if (diffMins < 1) return locale === 'km' ? 'មុននេះបន្តិច' : 'Just now';
  if (diffMins < 60) return locale === 'km' ? `${diffMins} នាទីមុន` : `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return locale === 'km' ? `${diffHours} ម៉ោងមុន` : `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return locale === 'km' ? `${diffDays} ថ្ងៃមុន` : `${diffDays}d ago`;
  return new Date(ts).toLocaleDateString(locale === 'km' ? 'km-KH' : 'en-US');
}

export default function Header({ onOpenMobile, title, onNavigateTab, onSelectAttendanceSubmission, onSelectGradeSubmission }: HeaderProps) {
  const { locale, toggleLocale } = useLanguage();
  const { user } = useAuth();
  const { isOnline, pendingCount, isSyncing, syncNotice, syncNow } = useOffline();

  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [resetRequests, setResetRequests] = useState<PasswordResetNotification[]>([]);
  const [attendanceSubmissions, setAttendanceSubmissions] = useState<AttendanceSubmissionNotification[]>([]);
  const [gradeSubmissions, setGradeSubmissions] = useState<GradeSubmissionNotification[]>([]);
  const [seenIds, setSeenIds] = useState<number[]>([]);
  const [loadingNotifs, setLoadingNotifs] = useState(false);
  const [isChangePasswordOpen, setIsChangePasswordOpen] = useState(false);
  const [isTelegramOpen, setIsTelegramOpen] = useState(false);
  const [isTelegramConnected, setIsTelegramConnected] = useState<boolean | null>(null);
  const bellRef = useRef<HTMLDivElement>(null);

  const canManageResetRequests =
    user?.role === 'SuperAdmin' ||
    user?.role === 'SchoolAdmin' ||
    user?.role === 'Principal';

  useEffect(() => {
    if (!canManageResetRequests) return;
    let active = true;
    const syncTelegram = () => {
      api.getTelegramSettings().then((res) => {
        if (!active || !res.success || !res.data) return;
        setIsTelegramConnected(Boolean(res.data.enabled && res.data.hasBotToken && res.data.chatId));
      }).catch(() => {});
    };
    syncTelegram();
    window.addEventListener('sms-telegram-updated', syncTelegram);
    return () => {
      active = false;
      window.removeEventListener('sms-telegram-updated', syncTelegram);
    };
  }, [canManageResetRequests]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active || typeof window === 'undefined') return;
      try {
        const raw = localStorage.getItem(SEEN_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) setSeenIds(parsed);
        }
      } catch {}
      const cached = api.cached.getAnnouncements();
      if (cached?.success && cached.data) {
        setAnnouncements(cached.data);
      }
    });

    const loadAdminNotifications = async () => {
      const [res, reqRes, attRes, grdRes] = await Promise.all([
        api.getAnnouncements(),
        canManageResetRequests ? api.getPasswordResetRequests() : Promise.resolve(null),
        canManageResetRequests ? api.getAttendanceSubmissions() : Promise.resolve(null),
        canManageResetRequests ? api.getGradeSubmissions() : Promise.resolve(null)
      ]);
      if (!active) return;
      if (res.success && res.data) {
        setAnnouncements(res.data);
      }
      if (reqRes?.success && reqRes.data) {
        setResetRequests(reqRes.data);
      }
      if (attRes?.success && attRes.data) {
        setAttendanceSubmissions(attRes.data);
      }
      if (grdRes?.success && grdRes.data) {
        setGradeSubmissions(grdRes.data);
      }
    };

    const timer = setTimeout(loadAdminNotifications, 500);
    const handleNotifUpdated = () => {
      loadAdminNotifications();
    };
    window.addEventListener('sms-notifications-updated', handleNotifUpdated);

    return () => {
      active = false;
      clearTimeout(timer);
      window.removeEventListener('sms-notifications-updated', handleNotifUpdated);
    };
  }, [canManageResetRequests]);

  useEffect(() => {
    if (!isNotifOpen) return;
    const handleMouseDown = (e: MouseEvent) => {
      if (bellRef.current && !bellRef.current.contains(e.target as Node)) {
        setIsNotifOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsNotifOpen(false);
    };
    document.addEventListener('mousedown', handleMouseDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleMouseDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isNotifOpen]);

  const sortedAnnouncements = [...announcements]
    .sort((a, b) => {
      if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
      return Date.parse(b.publishedAtUtc || '') - Date.parse(a.publishedAtUtc || '');
    })
    .slice(0, 6);

  const unreadCount = announcements.filter((a) => !seenIds.includes(a.id)).length;
  const totalAlertCount = unreadCount + resetRequests.length + attendanceSubmissions.length + gradeSubmissions.length + (pendingCount > 0 ? 1 : 0);

  const persistSeenIds = (ids: number[]) => {
    setSeenIds(ids);
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(SEEN_STORAGE_KEY, JSON.stringify(ids));
      } catch {}
    }
  };

  const markAllRead = () => {
    const allIds = Array.from(new Set([...seenIds, ...announcements.map((a) => a.id)]));
    persistSeenIds(allIds);
  };

  const handleToggleNotif = async () => {
    const nextOpen = !isNotifOpen;
    setIsNotifOpen(nextOpen);
    if (nextOpen) {
      setLoadingNotifs(announcements.length === 0 && resetRequests.length === 0 && attendanceSubmissions.length === 0 && gradeSubmissions.length === 0);
      const [res, reqRes, attRes, grdRes] = await Promise.all([
        api.getAnnouncements(),
        canManageResetRequests ? api.getPasswordResetRequests() : Promise.resolve(null),
        canManageResetRequests ? api.getAttendanceSubmissions() : Promise.resolve(null),
        canManageResetRequests ? api.getGradeSubmissions() : Promise.resolve(null)
      ]);
      if (res.success && res.data) {
        setAnnouncements(res.data);
      }
      if (reqRes?.success && reqRes.data) {
        setResetRequests(reqRes.data);
      }
      if (attRes?.success && attRes.data) {
        setAttendanceSubmissions(attRes.data);
      }
      if (grdRes?.success && grdRes.data) {
        setGradeSubmissions(grdRes.data);
      }
      setLoadingNotifs(false);
    }
  };

  const handleSelectAnnouncement = (id: number) => {
    if (!seenIds.includes(id)) {
      persistSeenIds([...seenIds, id]);
    }
    setIsNotifOpen(false);
    onNavigateTab?.('announcements');
  };

  return (
    <>
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white/95 px-4 sm:px-6 backdrop-blur-md">
      {/* Left Title & Mobile Toggle */}
      <div className="flex items-center gap-4">
        <button
          onClick={onOpenMobile}
          className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
        >
          <Menu className="h-6 w-6" />
        </button>
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">{title}</h1>
          <p className="text-xs text-slate-500">
            {locale === 'km' ? 'ឆ្នាំសិក្សា ២០២៥-២០២៦ • ឆមាសទី១' : 'Academic Year 2025-2026 • Semester 1'}
          </p>
        </div>
      </div>

      {/* Right Controls */}
      <div className="flex items-center gap-2.5">
        {/* Online / Offline & Sync Status */}
        <div
          className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold shadow-xs transition-colors ${
            isOnline
              ? 'border-emerald-200 bg-emerald-50/90 text-emerald-700'
              : 'border-amber-300 bg-amber-50 text-amber-800'
          }`}
          title={isOnline ? 'Connected to server' : 'Working offline using cached data'}
        >
          {isOnline ? (
            <Wifi className="h-3.5 w-3.5 text-emerald-600" />
          ) : (
            <WifiOff className="h-3.5 w-3.5 text-amber-600" />
          )}
          <span className="hidden md:inline">
            {isOnline
              ? (locale === 'km' ? 'Online' : 'Online')
              : (locale === 'km' ? 'គ្មានអ៊ីនធឺណិត (Offline)' : 'Offline Mode')}
          </span>
        </div>

        {pendingCount > 0 && (
          <button
            type="button"
            onClick={syncNow}
            disabled={!isOnline || isSyncing}
            className="flex items-center gap-1.5 rounded-xl border border-indigo-300 bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700 shadow-xs hover:bg-indigo-100 disabled:opacity-60"
            title={locale === 'km' ? 'ចុចដើម្បីបញ្ជូនទិន្នន័យ Offline ទៅ Database' : 'Sync pending offline changes'}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
            <span>
              {isSyncing
                ? (locale === 'km' ? 'កំពុង Sync...' : 'Syncing...')
                : (locale === 'km' ? `រង់ចាំ Sync (${pendingCount})` : `Sync (${pendingCount})`)}
            </span>
          </button>
        )}

        {/* Role Badge */}
        <div className="hidden sm:flex items-center gap-2 rounded-xl bg-blue-50/90 px-3 py-1.5 border border-blue-200/70 text-xs shadow-sm">
          <Shield className="h-4 w-4 text-blue-600" />
          <span className="text-slate-500 font-medium">Role:</span>
          <span className="font-bold text-blue-700">
            {user?.role === 'Teacher' 
              ? (locale === 'km' ? 'លោកគ្រូ / អ្នកគ្រូ' : 'Teacher')
              : (locale === 'km' ? 'អ្នកគ្រប់គ្រងប្រព័ន្ធ' : 'SuperAdmin')}
          </span>
        </div>

        {/* Notifications Bell + Dropdown */}
        <div className="relative" ref={bellRef}>
          <button
            type="button"
            onClick={handleToggleNotif}
            aria-label={locale === 'km' ? 'ការជូនដំណឹង' : 'Notifications'}
            className={`relative rounded-xl border p-2.5 transition-colors ${
              isNotifOpen
                ? 'border-blue-300 bg-blue-50 text-blue-700'
                : 'border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Bell className="h-5 w-5" />
            {totalAlertCount > 0 && (
              <span className="absolute -top-1 -right-1 flex h-4.5 min-w-[18px] items-center justify-center rounded-full bg-blue-600 px-1 text-[10px] font-black text-white shadow-sm ring-2 ring-white">
                {totalAlertCount > 9 ? '9+' : totalAlertCount}
              </span>
            )}
          </button>

          {isNotifOpen && (
            <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl border border-slate-200 bg-white shadow-2xl z-50 overflow-hidden">
              <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/80 px-4 py-3">
                <div className="flex items-center gap-2">
                  <Bell className="h-4 w-4 text-blue-600" />
                  <span className="text-xs font-black text-slate-900">
                    {locale === 'km' ? 'ការជូនដំណឹងថ្មីៗ' : 'Notifications'}
                  </span>
                  {unreadCount > 0 && (
                    <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-bold text-blue-800">
                      {unreadCount} {locale === 'km' ? 'ថ្មី' : 'new'}
                    </span>
                  )}
                </div>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={markAllRead}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-600 hover:text-blue-800"
                  >
                    <CheckCheck className="h-3.5 w-3.5" />
                    <span>{locale === 'km' ? 'អានទាំងអស់' : 'Mark read'}</span>
                  </button>
                )}
              </div>

              <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                {pendingCount > 0 && (
                  <div className="bg-amber-50/90 px-4 py-3 flex items-center justify-between gap-3">
                    <div className="text-xs">
                      <div className="font-bold text-amber-900">
                        {locale === 'km'
                          ? `មានទិន្នន័យរង់ចាំ Sync (${pendingCount})`
                          : `Pending offline changes (${pendingCount})`}
                      </div>
                      <div className="text-[11px] text-amber-700">
                        {isOnline
                          ? (locale === 'km' ? 'អាចបញ្ជូនទៅ Database ឥឡូវនេះ' : 'Ready to sync to server')
                          : (locale === 'km' ? 'នឹង Sync ស្វ័យប្រវត្តិពេលមាន Internet' : 'Will auto-sync when online')}
                      </div>
                    </div>
                    {isOnline && (
                      <button
                        type="button"
                        onClick={syncNow}
                        disabled={isSyncing}
                        className="rounded-lg bg-amber-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-amber-700 disabled:opacity-50"
                      >
                        {isSyncing ? '...' : 'Sync'}
                      </button>
                    )}
                  </div>
                )}

                {canManageResetRequests && attendanceSubmissions.map((sub) => (
                  <button
                    key={`att-${sub.notificationId}`}
                    type="button"
                    onClick={() => {
                      setIsNotifOpen(false);
                      setAttendanceSubmissions(prev => prev.filter(s => s.notificationId !== sub.notificationId));
                      api.dismissAttendanceSubmission(sub.notificationId).catch(() => {});
                      if (onSelectAttendanceSubmission) {
                        onSelectAttendanceSubmission(sub.classId, sub.attendanceDate);
                      } else {
                        onNavigateTab?.('attendance');
                      }
                    }}
                    className="w-full text-left bg-emerald-50/90 hover:bg-emerald-100/80 px-4 py-3 transition-colors flex items-start gap-2.5 border-l-4 border-emerald-500"
                  >
                    <ClipboardCheck className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                    <div className="min-w-0 flex-1">
                      <div className="font-bold text-xs text-emerald-950 truncate">{sub.title}</div>
                      <p className="text-[11px] text-emerald-800 line-clamp-2 mt-0.5 leading-relaxed">
                        {sub.message}
                      </p>
                      <div className="mt-1 flex items-center justify-between text-[10px] font-bold text-emerald-700">
                        <span>{locale === 'km' ? 'ចុចដើម្បីមើលបូកសរុបវត្តមាន →' : 'Click to view attendance totals →'}</span>
                        <span>{formatRelativeDate(sub.createdAtUtc, locale)}</span>
                      </div>
                    </div>
                  </button>
                ))}

                {canManageResetRequests && gradeSubmissions.map((sub) => (
                  <button
                    key={`grd-${sub.notificationId}`}
                    type="button"
                    onClick={() => {
                      setIsNotifOpen(false);
                      setGradeSubmissions(prev => prev.filter(s => s.notificationId !== sub.notificationId));
                      api.dismissGradeSubmission(sub.notificationId).catch(() => {});
                      if (onSelectGradeSubmission) {
                        onSelectGradeSubmission(sub.classId, sub.period);
                      } else {
                        onNavigateTab?.('grades');
                      }
                    }}
                    className="w-full text-left bg-blue-50/90 hover:bg-blue-100/80 px-4 py-3 transition-colors flex items-start gap-2.5 border-l-4 border-blue-500"
                  >
                    <Award className="h-4 w-4 text-blue-600 shrink-0 mt-0.5" />
                    <div className="min-w-0 flex-1">
                      <div className="font-bold text-xs text-blue-950 truncate">{sub.title}</div>
                      <p className="text-[11px] text-blue-800 line-clamp-2 mt-0.5 leading-relaxed">
                        {sub.message}
                      </p>
                      <div className="mt-1 flex items-center justify-between text-[10px] font-bold text-blue-700">
                        <span>{locale === 'km' ? 'ចុចដើម្បីមើលតារាងពិន្ទុ →' : 'Click to view submitted scores →'}</span>
                        <span>{formatRelativeDate(sub.createdAtUtc, locale)}</span>
                      </div>
                    </div>
                  </button>
                ))}

                {canManageResetRequests && resetRequests.map((req) => (
                  <button
                    key={`reset-${req.notificationId}`}
                    type="button"
                    onClick={() => {
                      setIsNotifOpen(false);
                      onNavigateTab?.('teachers');
                    }}
                    className="w-full text-left bg-amber-50/90 hover:bg-amber-100/80 px-4 py-3 transition-colors flex items-start gap-2.5 border-l-4 border-amber-500"
                  >
                    <KeyRound className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                    <div className="min-w-0 flex-1">
                      <div className="font-bold text-xs text-amber-950 truncate">{req.title}</div>
                      <p className="text-[11px] text-amber-800 line-clamp-2 mt-0.5 leading-relaxed">
                        {req.message}
                      </p>
                      <div className="mt-1 flex items-center justify-between text-[10px] font-bold text-amber-700">
                        <span>{locale === 'km' ? 'ចុចដើម្បី Reset Password →' : 'Click to reset password →'}</span>
                        <span>{formatRelativeDate(req.createdAtUtc, locale)}</span>
                      </div>
                    </div>
                  </button>
                ))}

                {loadingNotifs ? (
                  <div className="py-8 text-center text-xs text-slate-400">
                    {locale === 'km' ? 'កំពុងទាញសេចក្តីជូនដំណឹង...' : 'Loading notifications...'}
                  </div>
                ) : sortedAnnouncements.length === 0 && resetRequests.length === 0 && attendanceSubmissions.length === 0 && gradeSubmissions.length === 0 ? (
                  <div className="py-8 px-4 text-center text-xs text-slate-400">
                    <Megaphone className="h-6 w-6 mx-auto mb-1.5 text-slate-300" />
                    {locale === 'km' ? 'មិនទាន់មានសេចក្តីជូនដំណឹងថ្មីទេ។' : 'No announcements yet.'}
                  </div>
                ) : (
                  sortedAnnouncements.map((item) => {
                    const isUnread = !seenIds.includes(item.id);
                    const titleText = locale === 'km' ? (item.titleKhmer || item.titleEnglish) : (item.titleEnglish || item.titleKhmer);
                    const contentText = locale === 'km' ? (item.contentKhmer || item.contentEnglish) : (item.contentEnglish || item.contentKhmer);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelectAnnouncement(item.id)}
                        className={`w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors flex items-start gap-2.5 ${
                          isUnread ? 'bg-blue-50/40' : ''
                        }`}
                      >
                        <div className="mt-1 shrink-0">
                          {isUnread ? (
                            <span className="block h-2 w-2 rounded-full bg-blue-600" />
                          ) : (
                            <span className="block h-2 w-2 rounded-full bg-slate-200" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            {item.isPinned && <Pin className="h-3 w-3 text-amber-600 shrink-0" />}
                            <span className="font-bold text-xs text-slate-900 truncate">{titleText}</span>
                          </div>
                          {contentText && (
                            <p className="text-[11px] text-slate-500 line-clamp-2 mt-0.5 leading-relaxed">
                              {contentText}
                            </p>
                          )}
                          <div className="mt-1 flex items-center justify-between text-[10px] text-slate-400">
                            <span>{item.authorName || 'រដ្ឋបាលសាលា'}</span>
                            <span>{formatRelativeDate(item.publishedAtUtc, locale)}</span>
                          </div>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>

              <div className="border-t border-slate-100 bg-slate-50/60 p-2">
                <button
                  type="button"
                  onClick={() => {
                    markAllRead();
                    setIsNotifOpen(false);
                    onNavigateTab?.('announcements');
                  }}
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold text-blue-700 hover:bg-blue-50 transition-colors"
                >
                  <span>{locale === 'km' ? 'មើលសេចក្តីជូនដំណឹងទាំងអស់' : 'View all announcements'}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Telegram Bot Notification Settings (Admin / Principal) */}
        {canManageResetRequests && (
          <button
            type="button"
            onClick={() => setIsTelegramOpen(true)}
            title={locale === 'km' ? 'កំណត់ Telegram Bot ជូនដំណឹង' : 'Telegram Bot Notifications'}
            aria-label={locale === 'km' ? 'កំណត់ Telegram Bot' : 'Telegram Bot Settings'}
            className="relative rounded-xl border border-slate-200 p-2.5 text-slate-600 hover:bg-sky-50 hover:border-sky-200 hover:text-sky-600 transition-colors"
          >
            <Send className="h-4.5 w-4.5" />
            {isTelegramConnected !== null && (
              <span
                className={`absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-white ${
                  isTelegramConnected ? 'bg-emerald-500' : 'bg-amber-400'
                }`}
              />
            )}
          </button>
        )}

        {/* Change Password */}
        <button
          type="button"
          onClick={() => setIsChangePasswordOpen(true)}
          title={locale === 'km' ? 'ប្តូរពាក្យសម្ងាត់ផ្ទាល់ខ្លួន' : 'Change Password'}
          aria-label={locale === 'km' ? 'ប្តូរពាក្យសម្ងាត់' : 'Change Password'}
          className="rounded-xl border border-slate-200 p-2.5 text-slate-600 hover:bg-slate-50 hover:text-blue-600 transition-colors"
        >
          <KeyRound className="h-4.5 w-4.5" />
        </button>

        {/* Language Switcher */}
        <button
          onClick={toggleLocale}
          className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50 hover:border-slate-300 transition-all active:scale-95"
        >
          <Globe className="h-4 w-4 text-blue-600" />
          <span>{locale === 'km' ? 'ភាសាខ្មែរ (KH)' : 'English (EN)'}</span>
        </button>
      </div>
    </header>

    {!isOnline && (
      <div className="no-print border-b border-amber-200 bg-amber-50 px-6 py-2 text-xs font-semibold text-amber-900 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <WifiOff className="h-4 w-4 text-amber-600 shrink-0" />
          <span>
            {locale === 'km'
              ? 'អ្នកកំពុងប្រើប្រាស់ក្នុងមុខងារគ្មានអ៊ីនធឺណិត (Offline Mode) — ទិន្នន័យដែលអ្នករក្សាទុកនឹងត្រូវបញ្ជូនទៅ Database ដោយស្វ័យប្រវត្តិនៅពេលមាន Internet វិញ។'
              : 'You are working in Offline Mode — changes you save are stored locally and will sync automatically once internet returns.'}
          </span>
        </div>
        {pendingCount > 0 && (
          <span className="rounded-full bg-amber-200/80 px-2.5 py-0.5 font-bold text-amber-950">
            {locale === 'km' ? `ទិន្នន័យរង់ចាំ Sync: ${pendingCount}` : `Pending Sync: ${pendingCount}`}
          </span>
        )}
      </div>
    )}

    {syncNotice && (
      <div className="no-print border-b border-emerald-200 bg-emerald-50 px-6 py-2 text-xs font-bold text-emerald-800 flex items-center gap-2">
        <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
        <span>{syncNotice}</span>
      </div>
    )}

    <ChangePasswordModal
      isOpen={isChangePasswordOpen}
      onClose={() => setIsChangePasswordOpen(false)}
      locale={locale}
    />

    {canManageResetRequests && (
      <TelegramSettingsModal
        isOpen={isTelegramOpen}
        onClose={() => setIsTelegramOpen(false)}
        locale={locale}
        onSaved={(settings) => {
          setIsTelegramConnected(Boolean(settings.enabled && settings.hasBotToken && settings.chatId));
        }}
      />
    )}
    </>
  );
}
