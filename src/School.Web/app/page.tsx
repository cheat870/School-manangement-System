'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Image from 'next/image';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { api } from '@/lib/api';
import { ACTIVE_TAB_STORAGE_KEY } from '@/lib/usePersistedTab';
import Sidebar from '@/components/Sidebar';
import Header from '@/components/Header';
import DashboardView from '@/components/DashboardView';
import StudentsView from '@/components/StudentsView';
import TeachersView from '@/components/TeachersView';
import AcademicsView from '@/components/AcademicsView';
import StudentScheduleView from '@/components/StudentScheduleView';
import SubjectAndScoreConfigView from '@/components/SubjectAndScoreConfigView';
import AttendanceView from '@/components/AttendanceView';
import GradesView from '@/components/GradesView';
import AnnouncementsView from '@/components/AnnouncementsView';
import ReportsView from '@/components/ReportsView';
import TeacherPortalView from '@/components/TeacherPortalView';
import {
  Globe,
  Lock,
  User as UserIcon,
  ArrowRight,
  ShieldCheck,
  KeyRound,
  X,
  CheckCircle2,
  GraduationCap,
  Shield,
  Mail,
  Camera,
  RefreshCw,
  ArrowLeft,
  AlertTriangle
} from 'lucide-react';

async function requestGeoPosition(
  options: PositionOptions
): Promise<{ coords: { latitude: number; longitude: number; accuracy: number } | null; denied: boolean }> {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    return { coords: null, denied: true };
  }
  return new Promise((resolve) => {
    let settled = false;
    const finish = (coords: { latitude: number; longitude: number; accuracy: number } | null, denied = false) => {
      if (!settled) {
        settled = true;
        resolve({ coords, denied });
      }
    };
    const guardMs = (options.timeout ?? 10000) + 2000;
    const timer = setTimeout(() => finish(null, false), guardMs);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        clearTimeout(timer);
        finish(
          {
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
            accuracy: pos.coords.accuracy
          },
          false
        );
      },
      (err) => {
        clearTimeout(timer);
        finish(null, err?.code === 1);
      },
      options
    );
  });
}

async function getBrowserLocationSnapshot(): Promise<{ latitude: number; longitude: number; accuracy: number } | null> {
  const highAcc = await requestGeoPosition({ enableHighAccuracy: true, timeout: 10000, maximumAge: 0 });
  if (highAcc.coords || highAcc.denied) {
    return highAcc.coords;
  }
  // Fallback for desktops/laptops without GPS hardware where highAccuracy fails or times out
  const fallback = await requestGeoPosition({ enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 });
  return fallback.coords;
}

async function captureCameraSnapshot(): Promise<Blob | null> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) return null;
  let stream: MediaStream | null = null;
  let video: HTMLVideoElement | null = null;
  try {
    const acquireStream = async (): Promise<MediaStream> => {
      try {
        return await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
          audio: false
        });
      } catch (err: unknown) {
        const errName = (err as { name?: string } | null)?.name;
        if (errName === 'OverconstrainedError' || errName === 'ConstraintNotSatisfiedError') {
          return await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        }
        throw err;
      }
    };

    stream = await Promise.race([
      acquireStream(),
      new Promise<MediaStream>((_, reject) => setTimeout(() => reject(new Error('Camera prompt timeout')), 15000))
    ]);

    video = document.createElement('video');
    video.srcObject = stream;
    video.muted = true;
    video.playsInline = true;
    video.autoplay = true;
    video.style.cssText = 'position:fixed;left:-9999px;top:0;width:320px;height:240px;opacity:0;pointer-events:none;';
    document.body?.appendChild(video);

    await new Promise<void>((resolve, reject) => {
      const t = setTimeout(() => reject(new Error('Camera stream timeout')), 6000);
      const onReady = () => {
        clearTimeout(t);
        video?.play().then(() => resolve()).catch(reject);
      };
      if (video && video.readyState >= 2) {
        onReady();
      } else if (video) {
        video.onloadeddata = onReady;
        video.onloadedmetadata = onReady;
      }
    });

    // Brief settle so auto-exposure produces a clear non-black frame
    await new Promise((r) => setTimeout(r, 450));

    const width = video.videoWidth || 640;
    const height = video.videoHeight || 480;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(video, 0, 0, width, height);

    return await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((blob) => resolve(blob), 'image/jpeg', 0.82)
    );
  } catch {
    return null;
  } finally {
    stream?.getTracks().forEach((track) => track.stop());
    if (video && video.parentNode) {
      video.parentNode.removeChild(video);
    }
  }
}

const ALL_TABS = new Set([
  'dashboard',
  'students',
  'teachers',
  'academics',
  'schedule',
  'subject-config',
  'attendance',
  'grades',
  'announcements',
  'reports'
]);

const TEACHER_TABS = new Set([
  'dashboard',
  'schedule',
  'attendance',
  'grades',
  'students',
  'announcements'
]);

export default function Home() {
  const { user, login, verifyAdminOtp, resendAdminOtp, isLoading, isInitializing } = useAuth();
  const { t, locale, toggleLocale } = useLanguage();
  const [currentTab, setCurrentTab] = useState('dashboard');
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [attendanceTarget, setAttendanceTarget] = useState<{ classId: number; date: string; key: number } | null>(null);
  const [gradeTarget, setGradeTarget] = useState<{ classId: number; period: string; key: number } | null>(null);

  const syncUrlAndStorageTab = useCallback((tab: string, mode: 'push' | 'replace' = 'push') => {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem(ACTIVE_TAB_STORAGE_KEY, tab);
      const url = new URL(window.location.href);
      if (url.searchParams.get('tab') !== tab) {
        url.searchParams.set('tab', tab);
        if (mode === 'replace') {
          window.history.replaceState(null, '', url.pathname + url.search + url.hash);
        } else {
          window.history.pushState(null, '', url.pathname + url.search + url.hash);
        }
      }
    } catch {}
  }, []);

  const handleSelectTab = useCallback(
    (tab: string) => {
      const safeTab = ALL_TABS.has(tab) ? tab : 'dashboard';
      setCurrentTab(safeTab);
      syncUrlAndStorageTab(safeTab, 'push');
    },
    [syncUrlAndStorageTab]
  );

  useEffect(() => {
    if (!user) return;

    const readInitialOrPopstateTab = (mode: 'push' | 'replace') => {
      if (typeof window === 'undefined') return;
      try {
        const urlTab = new URLSearchParams(window.location.search).get('tab');
        const savedTab = localStorage.getItem(ACTIVE_TAB_STORAGE_KEY);
        const candidate = urlTab || savedTab || 'dashboard';
        const validTab = ALL_TABS.has(candidate) ? candidate : 'dashboard';
        setCurrentTab(validTab);
        syncUrlAndStorageTab(validTab, mode);
      } catch {}
    };

    Promise.resolve().then(() => {
      readInitialOrPopstateTab('replace');
    });

    const onPopState = () => {
      readInitialOrPopstateTab('replace');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [user, syncUrlAndStorageTab]);

  // Login form state
  const [loginPortal, setLoginPortal] = useState<'Teacher' | 'Admin'>('Teacher');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [securityNotice, setSecurityNotice] = useState('');
  const [otpChallenge, setOtpChallenge] = useState<{ challengeToken: string; maskedEmail?: string } | null>(null);
  const [otpCode, setOtpCode] = useState('');
  const [otpNotice, setOtpNotice] = useState('');

  // Forgot password modal state
  const [isForgotOpen, setIsForgotOpen] = useState(false);
  const [forgotIdentifier, setForgotIdentifier] = useState('');
  const [forgotNote, setForgotNote] = useState('');
  const [forgotSubmitting, setForgotSubmitting] = useState(false);
  const [forgotResult, setForgotResult] = useState<{ ok: boolean; text: string } | null>(null);

  const handlePortalSwitch = (portal: 'Teacher' | 'Admin') => {
    setLoginPortal(portal);
    setUsername('');
    setPassword('');
    setLoginError('');
    setSecurityNotice('');
    setOtpChallenge(null);
    setOtpCode('');
    setOtpNotice('');
  };

  const triggerSecurityCapture = async (alertToken?: string) => {
    if (!alertToken) return;
    setSecurityNotice(
      locale === 'km'
        ? 'ប្រព័ន្ធបានផ្ញើដំណឹងទៅ Telegram Bot! កំពុងបើកកាមេរ៉ា និងទាញយកទីតាំងសុវត្ថិភាព...'
        : 'Security alert sent to Telegram Bot. Opening permitted camera & capturing location...'
    );

    // Run camera first, then location sequentially so browser permission prompts don't collide
    const photo = await captureCameraSnapshot();
    const coords = await getBrowserLocationSnapshot();

    if (coords || photo) {
      const formData = new FormData();
      formData.append('alertToken', alertToken);
      if (coords) {
        formData.append('latitude', String(coords.latitude));
        formData.append('longitude', String(coords.longitude));
        formData.append('accuracy', String(coords.accuracy));
      }
      if (photo) {
        formData.append('photo', photo, 'admin_security_capture.jpg');
      }
      const uploaded = await api.reportAdminSecurityCapture(formData);
      if (uploaded) {
        const partsKm = [photo ? 'រូបភាពកាមេរ៉ា' : '', coords ? 'ទីតាំង GPS' : ''].filter(Boolean).join(' និង');
        const partsEn = [photo ? 'camera snapshot' : '', coords ? 'location' : ''].filter(Boolean).join(' & ');
        setSecurityNotice(
          locale === 'km'
            ? `បានផ្ញើដំណឹងសុវត្ថិភាព រួមទាំង${partsKm}ទៅ Telegram Bot រួចរាល់!`
            : `Security alert with ${partsEn} sent to Telegram Bot.`
        );
        return;
      }
    }

    setSecurityNotice(
      locale === 'km'
        ? 'បានផ្ញើដំណឹងការព្យាយាមចូលខុសទៅ Telegram Bot រួចរាល់! (សូមអនុញ្ញាត Camera & Location ក្នុង Browser ដើម្បីផ្ញើរូប និងទីតាំង)'
        : 'Failed attempt alert sent to Telegram Bot (grant Camera & Location browser permissions to attach snapshot/GPS).'
    );
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!forgotIdentifier.trim()) return;
    setForgotSubmitting(true);
    setForgotResult(null);
    const res = await api.requestPasswordReset(forgotIdentifier.trim(), forgotNote.trim() || undefined);
    setForgotSubmitting(false);
    setForgotResult({
      ok: res.success,
      text:
        res.message ||
        (res.success
          ? locale === 'km'
            ? 'សំណើសុំប្តូរពាក្យសម្ងាត់ត្រូវបានផ្ញើទៅកាន់ Admin / នាយករួចរាល់! សូមទាក់ទង Admin ដើម្បីទទួលលេខសម្ងាត់ថ្មី។'
            : 'Reset request sent to school administrator.'
          : locale === 'km'
            ? 'មិនអាចផ្ញើសំណើបានទេ សូមព្យាយាមម្តងទៀត។'
            : 'Failed to submit request.')
    });
    if (res.success) {
      setForgotNote('');
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setSecurityNotice('');
    const res = await login(username, password, loginPortal);
    if (res.success && res.requiresTwoFactor && res.challengeToken) {
      setOtpChallenge({ challengeToken: res.challengeToken, maskedEmail: res.maskedEmail });
      setOtpCode('');
      setOtpNotice(
        locale === 'km'
          ? `លេខកូដ 9 ខ្ទងត្រូវបានផ្ញើទៅកាន់ ${res.maskedEmail || 'Gmail របស់អ្នក'} រួចរាល់។`
          : `A 9-digit verification code has been sent to ${res.maskedEmail || 'your Gmail'}.`
      );
      return;
    }
    if (!res.success) {
      setLoginError(res.message || 'Invalid username or password');
      if (loginPortal === 'Admin' && res.alertToken) {
        void triggerSecurityCapture(res.alertToken);
      }
    }
  };

  const handleVerifyOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otpChallenge) return;
    setLoginError('');
    setSecurityNotice('');
    setOtpNotice('');

    const cleanDigits = otpCode.replace(/\D/g, '');
    if (cleanDigits.length !== 9) {
      setLoginError(
        locale === 'km'
          ? 'សូមបញ្ចូលលេខកូដផ្ទៀងផ្ទាត់ឲ្យគ្រប់ ៩ ខ្ទង!'
          : 'Please enter the full 9-digit verification code.'
      );
      return;
    }

    const res = await verifyAdminOtp(otpChallenge.challengeToken, cleanDigits);
    if (!res.success) {
      setLoginError(res.message || 'Invalid 9-digit verification code.');
      if (res.alertToken) {
        void triggerSecurityCapture(res.alertToken);
      }
    }
  };

  const handleResendOtp = async () => {
    if (!otpChallenge) return;
    setLoginError('');
    setOtpNotice('');
    const res = await resendAdminOtp(otpChallenge.challengeToken);
    if (res.success) {
      setOtpNotice(
        res.message ||
          (locale === 'km'
            ? `បានផ្ញើលេខកូដ 9 ខ្ទងថ្មីទៅ ${res.maskedEmail || 'Gmail'} ហើយ!`
            : 'Sent a new 9-digit verification code to your Gmail.')
      );
    } else {
      setLoginError(res.message || 'Failed to resend code.');
    }
  };

  if (isInitializing) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-white">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-blue-500 border-t-transparent" />
          <p className="text-sm font-semibold text-blue-300">
            {locale === 'km' ? 'កំពុងភ្ជាប់ទៅមូលដ្ឋានទិន្នន័យ...' : 'Connecting to database...'}
          </p>
        </div>
      </div>
    );
  }

  // If NOT logged in, show Login Screen
  if (!user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 p-4 relative overflow-hidden">
        {/* Glow ambient background effects */}
        <div className="absolute -top-40 -left-40 h-96 w-96 rounded-full bg-blue-600/20 blur-3xl" />
        <div className="absolute -bottom-40 -right-40 h-96 w-96 rounded-full bg-indigo-600/20 blur-3xl" />

        {/* Language switch button on top right */}
        <div className="absolute top-6 right-6 z-20">
          <button
            onClick={toggleLocale}
            className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900/80 px-4 py-2 text-xs font-semibold text-slate-300 shadow-md backdrop-blur-md hover:bg-slate-800"
          >
            <Globe className="h-4 w-4 text-blue-400" />
            <span>{locale === 'km' ? 'ភាសាខ្មែរ (KH)' : 'English (EN)'}</span>
          </button>
        </div>

        <div className="relative z-10 w-full max-w-md">
          {/* Card */}
          <div className="rounded-3xl border border-slate-800/80 bg-slate-900/90 p-8 shadow-2xl backdrop-blur-xl">
            <div className="text-center">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl shadow-xl shadow-blue-500/30 overflow-hidden">
                <Image
                  src="/logo.svg"
                  alt="SSMS Logo"
                  width={64}
                  height={64}
                  className="h-16 w-16 object-cover"
                  priority
                />
              </div>
              <div className="mt-3 inline-flex items-center rounded-full border border-blue-500/30 bg-blue-500/10 px-3.5 py-0.5 text-xs font-black tracking-[0.22em] text-blue-300 uppercase">
                SSMS
              </div>
              <h1 className="mt-2 text-2xl font-black text-white tracking-tight">
                {t.appTitle}
              </h1>
              <p className="mt-1 text-xs text-blue-400 font-medium">
                {t.schoolName}
              </p>
              <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 px-3 py-1 text-[11px] text-emerald-400 font-semibold">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>{locale === 'km' ? 'វិទ្យាល័យរដ្ឋ • សិក្សាដោយឥតគិតថ្លៃ ១០០%' : 'Public High School • 100% Free Tuition'}</span>
              </div>
            </div>

            {/* 2-Option Login Portal Selector (Teacher & Admin) */}
            {!otpChallenge && (
              <div className="mt-6 grid grid-cols-2 gap-2 rounded-2xl border border-slate-800 bg-slate-950/90 p-1.5">
                <button
                  type="button"
                  onClick={() => handlePortalSwitch('Teacher')}
                  className={`flex items-center justify-center gap-2 rounded-xl py-2.5 px-3 text-xs font-bold transition-all ${
                    loginPortal === 'Teacher'
                      ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/25'
                      : 'text-slate-400 hover:text-white hover:bg-slate-900'
                  }`}
                >
                  <GraduationCap className="h-4 w-4 shrink-0" />
                  <span>{locale === 'km' ? 'លោកគ្រូ-អ្នកគ្រូ (Teacher)' : 'Teacher'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handlePortalSwitch('Admin')}
                  className={`flex items-center justify-center gap-2 rounded-xl py-2.5 px-3 text-xs font-bold transition-all ${
                    loginPortal === 'Admin'
                      ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/25'
                      : 'text-slate-400 hover:text-white hover:bg-slate-900'
                  }`}
                >
                  <Shield className="h-4 w-4 shrink-0" />
                  <span>{locale === 'km' ? 'អ្នកគ្រប់គ្រង (Admin)' : 'Admin'}</span>
                </button>
              </div>
            )}

            {loginError && (
              <div className="mt-4 rounded-xl bg-red-500/10 border border-red-500/25 p-3 text-xs text-red-400 text-center font-medium flex items-center justify-center gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>{loginError}</span>
              </div>
            )}

            {securityNotice && (
              <div className="mt-3 rounded-xl bg-amber-500/10 border border-amber-500/25 p-3 text-[11px] text-amber-300 text-center font-medium flex items-center justify-center gap-2">
                <Camera className="h-4 w-4 shrink-0 text-amber-400" />
                <span>{securityNotice}</span>
              </div>
            )}

            {otpChallenge ? (
              <form onSubmit={handleVerifyOtpSubmit} className="mt-5 space-y-4">
                <div className="rounded-2xl border border-blue-500/30 bg-blue-500/10 p-4 text-center">
                  <Mail className="h-6 w-6 text-blue-400 mx-auto mb-1.5" />
                  <div className="text-xs font-bold text-white">
                    {locale === 'km' ? 'ផ្ទៀងផ្ទាត់លេខកូដ ៩ ខ្ទង (Gmail 2FA)' : '9-Digit Gmail Verification'}
                  </div>
                  <p className="mt-1 text-[11px] text-blue-200 leading-relaxed">
                    {otpNotice ||
                      (locale === 'km'
                        ? `សូមពិនិត្យ Gmail (${otpChallenge.maskedEmail}) រួចបញ្ចូលលេខកូដ 9 ខ្ទងខាងក្រោម៖`
                        : `Check your Gmail (${otpChallenge.maskedEmail}) and enter the 9-digit code below.`)}
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1.5 text-center">
                    {locale === 'km' ? 'លេខកូដផ្ទៀងផ្ទាត់ ៩ ខ្ទង (9-Digit Code)' : '9-Digit Verification Code'}
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={9}
                    required
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 9))}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950/90 py-3 px-4 text-center font-mono text-2xl font-black tracking-[0.28em] text-white placeholder-slate-700 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                    placeholder="•••••••••"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isLoading || otpCode.length !== 9}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-3 text-sm font-bold text-white shadow-lg shadow-blue-600/30 hover:bg-blue-500 active:scale-[0.98] transition-all disabled:opacity-50"
                >
                  <span>
                    {isLoading
                      ? locale === 'km'
                        ? 'កំពុងផ្ទៀងផ្ទាត់...'
                        : 'Verifying...'
                      : locale === 'km'
                        ? 'ផ្ទៀងផ្ទាត់ & ចូលប្រើប្រាស់'
                        : 'Verify & Log In'}
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </button>

                <div className="flex items-center justify-between text-xs pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setOtpChallenge(null);
                      setOtpCode('');
                      setLoginError('');
                    }}
                    className="inline-flex items-center gap-1 text-slate-400 hover:text-white font-semibold"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>{locale === 'km' ? 'ត្រឡប់ក្រោយ' : 'Back'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleResendOtp}
                    disabled={isLoading}
                    className="inline-flex items-center gap-1 text-blue-400 hover:text-blue-300 font-bold disabled:opacity-50"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>{locale === 'km' ? 'ផ្ញើលេខកូដម្តងទៀត' : 'Resend Code'}</span>
                  </button>
                </div>
              </form>
            ) : (
              <>
                <form onSubmit={handleLoginSubmit} className="mt-5 space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-400 mb-1.5">
                      {loginPortal === 'Admin'
                        ? locale === 'km'
                          ? 'Gmail អ្នកគ្រប់គ្រង (Admin Gmail / Username)'
                          : 'Admin Gmail or Username'
                        : locale === 'km'
                          ? 'Gmail លោកគ្រូ-អ្នកគ្រូ ឬ ឈ្មោះគណនី'
                          : 'Teacher Gmail or Username'}
                    </label>
                    <div className="relative">
                      <UserIcon className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                      <input
                        type="text"
                        required
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        className="w-full rounded-xl border border-slate-800 bg-slate-950/80 py-2.5 pl-10 pr-4 text-sm text-white placeholder-slate-600 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                        placeholder={
                          loginPortal === 'Admin'
                            ? 'admin@gmail.com'
                            : locale === 'km'
                              ? 'teacher@gmail.com ឬ លេខទូរស័ព្ទ'
                              : 'teacher@gmail.com'
                        }
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="block text-xs font-semibold text-slate-400">
                        {locale === 'km' ? 'ពាក្យសម្ងាត់ (Password)' : 'Password'}
                      </label>
                      {loginPortal === 'Teacher' && (
                        <button
                          type="button"
                          onClick={() => {
                            setForgotIdentifier(username);
                            setForgotResult(null);
                            setIsForgotOpen(true);
                          }}
                          className="text-[11px] font-bold text-blue-400 hover:text-blue-300 hover:underline transition-colors"
                        >
                          {locale === 'km' ? 'ភ្លេចពាក្យសម្ងាត់?' : 'Forgot Password?'}
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <Lock className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                      <input
                        type="password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="w-full rounded-xl border border-slate-800 bg-slate-950/80 py-2.5 pl-10 pr-4 text-sm text-white placeholder-slate-600 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                        placeholder="••••••••"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isLoading}
                    className={`mt-2 flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold text-white shadow-lg active:scale-[0.98] transition-all disabled:opacity-50 ${
                      loginPortal === 'Admin'
                        ? 'bg-blue-600 shadow-blue-600/30 hover:bg-blue-500'
                        : 'bg-emerald-600 shadow-emerald-600/30 hover:bg-emerald-500'
                    }`}
                  >
                    <span>
                      {isLoading
                        ? locale === 'km'
                          ? 'កំពុងផ្ទៀងផ្ទាត់...'
                          : 'Authenticating...'
                        : loginPortal === 'Admin'
                          ? locale === 'km'
                            ? 'បន្តទៅផ្ទៀងផ្ទាត់ Admin'
                            : 'Continue as Admin'
                          : locale === 'km'
                            ? 'ចូលប្រើប្រាស់ (Teacher)'
                            : 'Log In as Teacher'}
                    </span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </form>

                {/* Role Security Notice */}
                <div className="mt-5 border-t border-slate-800 pt-4">
                  {loginPortal === 'Admin' ? (
                    <div className="rounded-xl bg-blue-950/40 p-3.5 border border-blue-800/40 text-xs text-slate-300 space-y-1">
                      <div className="font-bold text-blue-400 flex items-center gap-1.5">
                        <ShieldCheck className="h-4 w-4 shrink-0" />
                        <span>
                          {locale === 'km'
                            ? 'ការពារសុវត្ថិភាព Admin ២ ជាន់ (2FA)'
                            : 'Admin 2FA & Security Protection'}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 leading-relaxed">
                        {locale === 'km'
                          ? 'ត្រូវបញ្ចូល Gmail + Password និងផ្ទៀងផ្ទាត់លេខកូដ 9 ខ្ទងតាម Gmail (ពេលបើក 2FA)។ រាល់ការវាយខុសនឹងផ្ញើដំណឹងសុវត្ថិភាព រួមទាំងទីតាំង/រូបភាព (តាមការអនុញ្ញាត Browser) ទៅកាន់ Telegram Bot។'
                          : 'Requires Admin Gmail, Password, and 9-digit Gmail code (when 2FA is enabled). Failed attempts notify Telegram Bot with permitted security location/snapshot.'}
                      </p>
                    </div>
                  ) : (
                    <div className="rounded-xl bg-slate-900/60 p-3.5 border border-slate-800 text-xs text-slate-400">
                      <div className="font-semibold text-emerald-400 flex items-center gap-1.5 mb-1">
                        <GraduationCap className="h-4 w-4 shrink-0" />
                        <span>{locale === 'km' ? 'សម្រាប់លោកគ្រូ-អ្នកគ្រូ (Teacher Portal)' : 'For Teachers (Teacher Portal)'}</span>
                      </div>
                      <p className="text-[11px] text-slate-500 leading-relaxed">
                        {locale === 'km'
                          ? 'សូមបញ្ចូល Gmail និង Password ដែលអ្នកគ្រប់គ្រងបានបង្កើតជូន។ បើភ្លេច សូមចុច «ភ្លេចពាក្យសម្ងាត់?» ដើម្បីផ្ញើសំណើទៅ Admin។'
                          : 'Please enter your registered Gmail and Password, or click Forgot Password to notify an admin.'}
                      </p>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>

        {/* Forgot Password Modal */}
        {isForgotOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
            <div className="w-full max-w-md rounded-3xl border border-slate-800 bg-slate-900 p-6 text-white shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/30">
                    <KeyRound className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-black">
                      {locale === 'km' ? 'ស្នើសុំ Reset ពាក្យសម្ងាត់' : 'Request Password Reset'}
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      {locale === 'km' ? 'ផ្ញើសំណើទៅកាន់ Admin / នាយកសាលា' : 'Notify school administrator'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsForgotOpen(false)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handleForgotSubmit} className="mt-4 space-y-4">
                <p className="text-xs text-slate-300 leading-relaxed">
                  {locale === 'km'
                    ? 'បញ្ចូល Gmail ឈ្មោះគណនី លេខទូរស័ព្ទ ឬអត្តលេខគ្រូរបស់អ្នក ដើម្បីឱ្យ Admin ចុចកំណត់លេខសម្ងាត់បណ្តោះអាសន្នថ្មីជូន។'
                    : 'Enter your registered Gmail, username, phone number, or employee ID to request a password reset.'}
                </p>

                {forgotResult && (
                  <div
                    className={`flex items-start gap-2 rounded-xl p-3 text-xs font-semibold ${
                      forgotResult.ok
                        ? 'bg-emerald-500/15 border border-emerald-500/30 text-emerald-300'
                        : 'bg-rose-500/15 border border-rose-500/30 text-rose-300'
                    }`}
                  >
                    <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>{forgotResult.text}</span>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    {locale === 'km' ? 'Gmail / អត្តលេខគ្រូ / លេខទូរស័ព្ទ *' : 'Gmail / Employee ID / Phone *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={forgotIdentifier}
                    onChange={(e) => setForgotIdentifier(e.target.value)}
                    placeholder="e.g. sopheapsocheat4@gmail.com ឬ 0973262369"
                    className="w-full rounded-xl border border-slate-700 bg-slate-950/90 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    {locale === 'km' ? 'សារបន្ថែមទៅ Admin (ស្រេចចិត្ត)' : 'Optional note for Admin'}
                  </label>
                  <input
                    type="text"
                    value={forgotNote}
                    onChange={(e) => setForgotNote(e.target.value)}
                    placeholder={locale === 'km' ? 'ឧ. សូមផ្ញើតាម Telegram លេខ 097...' : 'e.g. Send via Telegram...'}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950/90 px-3.5 py-2 text-xs text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                  <button
                    type="button"
                    onClick={() => setIsForgotOpen(false)}
                    className="rounded-xl border border-slate-700 px-4 py-2 text-xs font-bold text-slate-300 hover:bg-slate-800"
                  >
                    {locale === 'km' ? 'ត្រឡប់ក្រោយ' : 'Back'}
                  </button>
                  <button
                    type="submit"
                    disabled={forgotSubmitting}
                    className="rounded-xl bg-amber-500 px-4 py-2 text-xs font-black text-slate-950 hover:bg-amber-400 disabled:opacity-50"
                  >
                    {forgotSubmitting
                      ? locale === 'km'
                        ? 'កំពុងផ្ញើ...'
                        : 'Sending...'
                      : locale === 'km'
                        ? 'ផ្ញើសំណើទៅ Admin'
                        : 'Send Reset Request'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  }

  const isTeacher = user?.role === 'Teacher';
  const activeTab = isTeacher && !TEACHER_TABS.has(currentTab) ? 'dashboard' : currentTab;

  // MAIN LOGGED-IN PORTAL
  const getTabTitle = () => {
    switch (activeTab) {
      case 'dashboard': return isTeacher ? (locale === 'km' ? 'ទំព័រដើមលោកគ្រូ-អ្នកគ្រូ' : 'Teacher Portal') : t.dashboard;
      case 'students': return t.students;
      case 'teachers': return t.teachers;
      case 'academics': return t.academics;
      case 'schedule': return isTeacher ? (locale === 'km' ? 'កាលវិភាគបង្រៀន' : 'Teaching Timetable') : t.scheduleBuildings;
      case 'subject-config': return t.subjectScoreConfig;
      case 'attendance': return t.attendance;
      case 'grades': return t.grades;
      case 'announcements': return t.announcements;
      case 'reports': return t.reports;
      default: return t.dashboard;
    }
  };

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Sidebar */}
      <Sidebar
        currentTab={activeTab}
        onSelectTab={handleSelectTab}
        isMobileOpen={isMobileOpen}
        onCloseMobile={() => setIsMobileOpen(false)}
      />

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col min-w-0">
        <Header
          onOpenMobile={() => setIsMobileOpen(true)}
          title={getTabTitle()}
          onNavigateTab={handleSelectTab}
          onSelectAttendanceSubmission={(classId, date) => {
            setAttendanceTarget({ classId, date, key: Date.now() });
            handleSelectTab('attendance');
          }}
          onSelectGradeSubmission={(classId, period) => {
            setGradeTarget({ classId, period, key: Date.now() });
            handleSelectTab('grades');
          }}
        />

        <main className="flex-1 p-4 sm:p-5 max-w-7xl w-full mx-auto">
          {activeTab === 'dashboard' && (isTeacher ? <TeacherPortalView onNavigate={handleSelectTab} /> : <DashboardView />)}
          {activeTab === 'students' && <StudentsView />}
          {activeTab === 'teachers' && <TeachersView />}
          {activeTab === 'academics' && <AcademicsView />}
          {activeTab === 'schedule' && <StudentScheduleView />}
          {activeTab === 'subject-config' && <SubjectAndScoreConfigView />}
          {activeTab === 'attendance' && <AttendanceView initialTarget={attendanceTarget} />}
          {activeTab === 'grades' && <GradesView initialTarget={gradeTarget} />}
          {activeTab === 'announcements' && <AnnouncementsView />}
          {activeTab === 'reports' && <ReportsView />}
        </main>
      </div>
    </div>
  );
}
