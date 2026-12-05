'use client';

import React, { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { AdminSecuritySettings, TelegramDetectedChat, TelegramSettings } from '@/lib/types';
import {
  Send,
  X,
  CheckCircle2,
  AlertCircle,
  Search,
  Eye,
  EyeOff,
  Loader2,
  Trash2,
  ShieldCheck,
  MessageSquare,
  Mail,
  Copy,
  Check
} from 'lucide-react';

interface TelegramSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  locale: 'km' | 'en';
  onSaved?: (settings: TelegramSettings) => void;
}

const APPS_SCRIPT_SNIPPET = `function doPost(e) {
  var data = JSON.parse(e.postData.contents);
  MailApp.sendEmail({
    to: data.to,
    subject: data.subject,
    body: data.text,
    htmlBody: data.html
  });
  return ContentService
    .createTextOutput(JSON.stringify({ ok: true }))
    .setMimeType(ContentService.MimeType.JSON);
}`;

export default function TelegramSettingsModal({
  isOpen,
  onClose,
  locale,
  onSaved
}: TelegramSettingsModalProps) {
  const [activeTab, setActiveTab] = useState<'telegram' | 'admin2fa'>('telegram');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [detecting, setDetecting] = useState(false);
  const [testing, setTesting] = useState(false);

  // Telegram Bot state
  const [enabled, setEnabled] = useState(true);
  const [botToken, setBotToken] = useState('');
  const [showToken, setShowToken] = useState(false);
  const [clearSavedToken, setClearSavedToken] = useState(false);
  const [chatId, setChatId] = useState('');
  const [notifyAuth, setNotifyAuth] = useState(true);
  const [notifySubmissions, setNotifySubmissions] = useState(true);
  const [notifyRecords, setNotifyRecords] = useState(true);

  const [serverMeta, setServerMeta] = useState<TelegramSettings | null>(null);
  const [botUsername, setBotUsername] = useState<string | null>(null);
  const [detectedChats, setDetectedChats] = useState<TelegramDetectedChat[]>([]);

  // Admin 2FA (Gmail 9-digit OTP) state
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(false);
  const [adminGmail, setAdminGmail] = useState('');
  const [emailWebhookUrl, setEmailWebhookUrl] = useState('');
  const [clearWebhookUrl, setClearWebhookUrl] = useState(false);
  const [emailWebhookSecret, setEmailWebhookSecret] = useState('');
  const [adminSecMeta, setAdminSecMeta] = useState<AdminSecuritySettings | null>(null);
  const [copiedScript, setCopiedScript] = useState(false);

  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    let active = true;

    async function loadAllSettings() {
      setLoading(true);
      setErrorMsg('');
      setSuccessMsg('');
      setDetectedChats([]);
      setBotUsername(null);
      setBotToken('');
      setClearSavedToken(false);
      setEmailWebhookUrl('');
      setClearWebhookUrl(false);
      setEmailWebhookSecret('');

      const [tgRes, secRes] = await Promise.all([
        api.getTelegramSettings(),
        api.getAdminSecuritySettings()
      ]);
      if (!active) return;
      setLoading(false);

      if (tgRes.success && tgRes.data) {
        setServerMeta(tgRes.data);
        setEnabled(tgRes.data.enabled);
        setChatId(tgRes.data.chatId || '');
        setNotifyAuth(tgRes.data.notifyAuth);
        setNotifySubmissions(tgRes.data.notifySubmissions);
        setNotifyRecords(tgRes.data.notifyRecords);
      } else {
        setErrorMsg(
          tgRes.error?.message ||
            (locale === 'km' ? 'មិនអាចទាញការកំណត់ Telegram បានទេ។' : 'Failed to load Telegram settings.')
        );
      }

      if (secRes.success && secRes.data) {
        setAdminSecMeta(secRes.data);
        setTwoFactorEnabled(secRes.data.adminTwoFactorEnabled);
        setAdminGmail(secRes.data.adminNotificationEmail || '');
      }
    }

    loadAllSettings();
    return () => {
      active = false;
    };
  }, [isOpen, locale]);

  if (!isOpen) return null;

  const handleDetectChats = async () => {
    setErrorMsg('');
    setSuccessMsg('');
    setDetecting(true);

    const res = await api.detectTelegramChats(botToken.trim() || undefined);
    setDetecting(false);

    if (res.success && res.data) {
      setBotUsername(res.data.botUsername || null);
      const chats = res.data.chats || [];
      setDetectedChats(chats);
      if (chats.length === 0) {
        setErrorMsg(
          locale === 'km'
            ? `បានភ្ជាប់ Bot ${res.data.botUsername ? '@' + res.data.botUsername : ''} ជោគជ័យ ប៉ុន្តែមិនទាន់ឃើញសារទេ។ សូមបើក Telegram រួចចុច Start ឬផ្ញើសារ ១ ទៅកាន់ Bot ឬ Group រួចចុច «ស្វែងរក Chat ID» ម្តងទៀត។`
            : `Connected to ${res.data.botUsername ? '@' + res.data.botUsername : 'bot'}, but no recent messages were found. Send /start or a message to your bot/group, then try again.`
        );
      } else {
        if (!chatId.trim()) {
          setChatId(chats[0].chatId);
        }
        setSuccessMsg(
          locale === 'km'
            ? `រកឃើញ Chat ចំនួន ${chats.length} និងបានបំពេញ Chat ID (${chats[0].title}) រួចរាល់! សូមចុច «រក្សាទុក» ឬ «ផ្ញើសារសាកល្បង»។`
            : `Found ${chats.length} recent chat(s) and selected ${chats[0].title}. Click Save or Send Test.`
        );
      }
    } else {
      setErrorMsg(
        res.error?.message ||
          (locale === 'km' ? 'មិនអាចភ្ជាប់ទៅ Telegram Bot បានទេ។' : 'Could not reach Telegram Bot API.')
      );
    }
  };

  const handleSaveTelegram = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    setSaving(true);

    const res = await api.updateTelegramSettings({
      enabled,
      botToken: botToken.trim() || undefined,
      clearBotToken: clearSavedToken,
      chatId: chatId.trim() || undefined,
      notifyAuth,
      notifySubmissions,
      notifyRecords
    });
    setSaving(false);

    if (res.success && res.data) {
      setServerMeta(res.data);
      if (res.data.chatId) setChatId(res.data.chatId);
      setBotToken('');
      setClearSavedToken(false);
      setSuccessMsg(
        locale === 'km'
          ? 'រក្សាទុកការកំណត់ Telegram Bot ដោយជោគជ័យ!'
          : 'Telegram Bot settings saved successfully!'
      );
      window.dispatchEvent(new Event('sms-telegram-updated'));
      onSaved?.(res.data);
    } else {
      setErrorMsg(
        res.error?.message ||
          (locale === 'km' ? 'មិនអាចរក្សាទុកការកំណត់បានទេ។' : 'Failed to save Telegram settings.')
      );
    }
  };

  const handleSendTestTelegram = async () => {
    setErrorMsg('');
    setSuccessMsg('');
    setTesting(true);

    const typedToken = botToken.trim() || undefined;
    const typedChatId = chatId.trim() || undefined;

    const saveRes = await api.updateTelegramSettings({
      enabled: true,
      botToken: typedToken,
      clearBotToken: clearSavedToken,
      chatId: typedChatId,
      notifyAuth,
      notifySubmissions,
      notifyRecords
    });

    const effectiveChatId = saveRes.success && saveRes.data?.chatId ? saveRes.data.chatId : typedChatId;
    if (saveRes.success && saveRes.data) {
      setServerMeta(saveRes.data);
      setEnabled(saveRes.data.enabled);
      if (saveRes.data.chatId) setChatId(saveRes.data.chatId);
      setBotToken('');
      setClearSavedToken(false);
      window.dispatchEvent(new Event('sms-telegram-updated'));
      onSaved?.(saveRes.data);
    }

    const res = await api.testTelegramNotification(typedToken, effectiveChatId);
    setTesting(false);

    if (res.success) {
      setSuccessMsg(
        locale === 'km'
          ? 'បានរក្សាទុក និងផ្ញើសារសាកល្បងទៅ Telegram ដោយជោគជ័យ! សូមពិនិត្យ Telegram របស់អ្នក។'
          : 'Saved and sent test message to Telegram! Check your Telegram chat.'
      );
    } else {
      setErrorMsg(
        res.error?.message ||
          (locale === 'km' ? 'មិនអាចផ្ញើសារសាកល្បងបានទេ។' : 'Failed to send test message.')
      );
    }
  };

  const handleSaveAdmin2fa = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    setSaving(true);

    const res = await api.updateAdminSecuritySettings({
      adminTwoFactorEnabled: twoFactorEnabled,
      adminNotificationEmail: adminGmail.trim() || undefined,
      emailWebhookUrl: emailWebhookUrl.trim() || undefined,
      clearEmailWebhook: clearWebhookUrl,
      emailWebhookSecret: emailWebhookSecret.trim() || undefined
    });
    setSaving(false);

    if (res.success && res.data) {
      setAdminSecMeta(res.data);
      setTwoFactorEnabled(res.data.adminTwoFactorEnabled);
      setAdminGmail(res.data.adminNotificationEmail || '');
      setEmailWebhookUrl('');
      setClearWebhookUrl(false);
      setEmailWebhookSecret('');
      setSuccessMsg(
        res.message ||
          (locale === 'km'
            ? 'រក្សាទុកការកំណត់ Admin 2FA ដោយជោគជ័យ!'
            : 'Admin 2FA settings saved successfully!')
      );
    } else {
      setErrorMsg(
        res.error?.message ||
          (locale === 'km' ? 'មិនអាចរក្សាទុក Admin 2FA បានទេ។' : 'Failed to save Admin 2FA settings.')
      );
    }
  };

  const handleTestGmail = async () => {
    setErrorMsg('');
    setSuccessMsg('');
    setTesting(true);

    const res = await api.testAdminSecurityEmail({
      adminNotificationEmail: adminGmail.trim() || undefined,
      emailWebhookUrl: emailWebhookUrl.trim() || undefined,
      emailWebhookSecret: emailWebhookSecret.trim() || undefined
    });
    setTesting(false);

    if (res.success) {
      setSuccessMsg(
        res.message ||
          (locale === 'km'
            ? 'បានផ្ញើអ៊ីមែលសាកល្បងទៅ Gmail ដោយជោគជ័យ!'
            : 'Test email sent to your Gmail!')
      );
    } else {
      setErrorMsg(
        res.error?.message ||
          (locale === 'km' ? 'មិនអាចផ្ញើអ៊ីមែលសាកល្បងបានទេ។' : 'Failed to send test email.')
      );
    }
  };

  const handleCopyScript = async () => {
    try {
      await navigator.clipboard.writeText(APPS_SCRIPT_SNIPPET);
      setCopiedScript(true);
      setTimeout(() => setCopiedScript(false), 2500);
    } catch {}
  };

  const isConfigured = Boolean(serverMeta?.enabled && serverMeta?.hasBotToken && serverMeta?.chatId);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-sky-600 border border-sky-200">
              {activeTab === 'telegram' ? <Send className="h-5 w-5" /> : <Mail className="h-5 w-5" />}
            </div>
            <div>
              <h3 className="text-base font-black text-slate-900">
                {locale === 'km' ? 'សុវត្ថិភាព Admin & Telegram Bot' : 'Admin Security & Telegram Bot'}
              </h3>
              <p className="text-xs text-slate-500">
                {activeTab === 'telegram'
                  ? isConfigured
                    ? locale === 'km'
                      ? 'Telegram កំពុងភ្ជាប់ និងជូនដំណឹងសកម្មភាពថ្មីៗ'
                      : 'Telegram connected and active'
                    : locale === 'km'
                      ? 'ភ្ជាប់ Bot Token & Chat ID ដើម្បីទទួលសារជូនដំណឹង'
                      : 'Connect Bot Token & Chat ID'
                  : adminSecMeta?.adminTwoFactorEnabled
                    ? locale === 'km'
                      ? 'Admin 2FA (លេខកូដ 9 ខ្ទងតាម Gmail) កំពុងបើក'
                      : 'Admin 9-digit Gmail 2FA active'
                    : locale === 'km'
                      ? 'កំណត់ Gmail សម្រាប់ផ្ញើលេខកូដ 9 ខ្ទងពេល Login Admin'
                      : 'Configure 9-digit Gmail OTP for Admin login'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Modal Tabs */}
        <div className="mt-4 grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => {
              setActiveTab('telegram');
              setErrorMsg('');
              setSuccessMsg('');
            }}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition-colors ${
              activeTab === 'telegram'
                ? 'bg-white text-sky-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Send className="h-3.5 w-3.5" />
            <span>{locale === 'km' ? 'Telegram Bot' : 'Telegram Bot'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('admin2fa');
              setErrorMsg('');
              setSuccessMsg('');
            }}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition-colors ${
              activeTab === 'admin2fa'
                ? 'bg-white text-blue-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Mail className="h-3.5 w-3.5" />
            <span>{locale === 'km' ? 'Gmail 2FA (9 ខ្ទង)' : 'Admin Gmail 2FA'}</span>
          </button>
        </div>

        {loading ? (
          <div className="py-12 flex flex-col items-center gap-2 text-xs text-slate-500">
            <Loader2 className="h-6 w-6 animate-spin text-sky-600" />
            <span>{locale === 'km' ? 'កំពុងទាញទិន្នន័យ...' : 'Loading settings...'}</span>
          </div>
        ) : activeTab === 'telegram' ? (
          <form onSubmit={handleSaveTelegram} className="mt-4 space-y-4">
            {errorMsg && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {successMsg && (
              <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-700">
                <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{successMsg}</span>
              </div>
            )}

            <label className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 cursor-pointer">
              <div>
                <div className="text-xs font-bold text-slate-900">
                  {locale === 'km' ? 'បើកការជូនដំណឹងទៅ Telegram' : 'Enable Telegram Alerts'}
                </div>
                <div className="text-[11px] text-slate-500">
                  {locale === 'km'
                    ? 'ផ្ញើសារភ្លាមៗពេលមានការ Login, វាយខុស Admin ឬបញ្ជូនវត្តមាន/ពិន្ទុ'
                    : 'Send instant alerts for logins, failed Admin attempts, attendance, and grades'}
                </div>
              </div>
              <input
                type="checkbox"
                checked={enabled}
                onChange={(e) => setEnabled(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-sky-600 focus:ring-sky-500"
              />
            </label>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-bold text-slate-700">
                  Telegram Bot Token
                </label>
                {serverMeta?.hasBotToken && !clearSavedToken && (
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                      <ShieldCheck className="h-3 w-3" />
                      {serverMeta.maskedBotToken}
                    </span>
                    {!serverMeta.usingEnvironmentToken && (
                      <button
                        type="button"
                        onClick={() => {
                          setClearSavedToken(true);
                          setBotToken('');
                        }}
                        className="inline-flex items-center gap-0.5 text-[10px] font-bold text-rose-600 hover:underline"
                      >
                        <Trash2 className="h-3 w-3" />
                        <span>{locale === 'km' ? 'លុប Token' : 'Clear'}</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
              <div className="relative">
                <input
                  type={showToken ? 'text' : 'password'}
                  value={botToken}
                  onChange={(e) => {
                    setBotToken(e.target.value);
                    setClearSavedToken(false);
                  }}
                  placeholder={
                    serverMeta?.hasBotToken && !clearSavedToken
                      ? locale === 'km'
                        ? 'ទុកទទេ ដើម្បីប្រើ Token ដែលមានស្រាប់ ឬបញ្ចូល Token ថ្មី...'
                        : 'Leave blank to keep existing token, or paste a new one...'
                      : '123456789:ABCdefGHIjklMNOpqrsTUVwxyz...'
                  }
                  className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-3.5 pr-10 text-xs font-mono text-slate-800 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
                />
                <button
                  type="button"
                  onClick={() => setShowToken((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  aria-label="Toggle token visibility"
                >
                  {showToken ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Telegram Chat ID / Group ID
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={chatId}
                  onChange={(e) => setChatId(e.target.value)}
                  placeholder={locale === 'km' ? 'ឧ. 123456789 ឬ -1001234567890' : 'e.g. 123456789 or -100...'}
                  className="flex-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-mono text-slate-800 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
                />
                <button
                  type="button"
                  onClick={handleDetectChats}
                  disabled={detecting}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-xs font-bold text-sky-700 hover:bg-sky-100 disabled:opacity-50 whitespace-nowrap"
                >
                  {detecting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5" />}
                  <span>{locale === 'km' ? 'រក Chat ID' : 'Detect Chat ID'}</span>
                </button>
              </div>
              {botUsername && (
                <p className="mt-1 text-[11px] font-bold text-sky-700">Bot: @{botUsername}</p>
              )}

              {detectedChats.length > 0 && (
                <div className="mt-2 rounded-xl border border-sky-200 bg-sky-50/50 p-2 space-y-1.5 max-h-40 overflow-y-auto">
                  {detectedChats.map((chat) => (
                    <button
                      key={chat.chatId}
                      type="button"
                      onClick={() => setChatId(chat.chatId)}
                      className={`w-full flex items-center justify-between rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                        chatId === chat.chatId
                          ? 'border-sky-500 bg-sky-100/70 text-sky-950'
                          : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-800'
                      }`}
                    >
                      <div className="min-w-0 flex-1 pr-2">
                        <div className="font-bold truncate flex items-center gap-1.5">
                          <MessageSquare className="h-3.5 w-3.5 text-sky-600 shrink-0" />
                          <span>{chat.title}</span>
                          {chat.username && <span className="text-slate-400 font-normal">@{chat.username}</span>}
                        </div>
                        {chat.lastMessage && (
                          <div className="text-[10px] text-slate-500 truncate mt-0.5">{chat.lastMessage}</div>
                        )}
                      </div>
                      <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-bold text-slate-700">
                        {chat.chatId}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 p-3.5 space-y-2.5">
              <div className="text-xs font-bold text-slate-800">
                {locale === 'km' ? 'ប្រភេទដំណឹងដែលត្រូវផ្ញើទៅ Telegram' : 'Notification Categories'}
              </div>
              <label className="flex items-center justify-between text-xs text-slate-700 cursor-pointer">
                <span>
                  {locale === 'km'
                    ? '🔐 ការចូល/ចេញប្រព័ន្ធ និង Reset Password'
                    : '🔐 Auth & Security (Login, Logout, Password Reset)'}
                </span>
                <input
                  type="checkbox"
                  checked={notifyAuth}
                  onChange={(e) => setNotifyAuth(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-sky-600"
                />
              </label>
              <label className="flex items-center justify-between text-xs text-slate-700 cursor-pointer">
                <span>
                  {locale === 'km'
                    ? '📋 ការបញ្ជូនវត្តមាន និងពិន្ទុរបស់លោកគ្រូ-អ្នកគ្រូ'
                    : '📋 Teacher Submissions (Attendance & Grades)'}
                </span>
                <input
                  type="checkbox"
                  checked={notifySubmissions}
                  onChange={(e) => setNotifySubmissions(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-sky-600"
                />
              </label>
              <label className="flex items-center justify-between text-xs text-slate-700 cursor-pointer">
                <span>
                  {locale === 'km'
                    ? '📢 សិស្ស គ្រូ ថ្នាក់រៀន និងសេចក្តីជូនដំណឹងផ្សេងៗ'
                    : '📢 School Records & Announcements'}
                </span>
                <input
                  type="checkbox"
                  checked={notifyRecords}
                  onChange={(e) => setNotifyRecords(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-sky-600"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={handleSendTestTelegram}
                disabled={testing || saving}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                {testing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5 text-sky-600" />}
                <span>{locale === 'km' ? 'ផ្ញើសារសាកល្បង' : 'Send Test'}</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  {locale === 'km' ? 'បិទ' : 'Close'}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-sky-700 disabled:opacity-50"
                >
                  {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>{locale === 'km' ? 'រក្សាទុក' : 'Save Settings'}</span>
                </button>
              </div>
            </div>
          </form>
        ) : (
          <form onSubmit={handleSaveAdmin2fa} className="mt-4 space-y-4">
            {errorMsg && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {successMsg && (
              <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-700">
                <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{successMsg}</span>
              </div>
            )}

            <label className="flex items-center justify-between rounded-xl border border-blue-200 bg-blue-50/70 px-4 py-3 cursor-pointer">
              <div>
                <div className="text-xs font-bold text-slate-900">
                  {locale === 'km' ? 'បើកការផ្ទៀងផ្ទាត់លេខកូដ ៩ ខ្ទងតាម Gmail (Admin 2FA)' : 'Require 9-Digit Gmail Code for Admin'}
                </div>
                <div className="text-[11px] text-slate-600">
                  {locale === 'km'
                    ? 'Admin ត្រូវផ្ទៀងផ្ទាត់លេខកូដ 9 ខ្ទងពី Gmail មុនចូលប្រើបាន'
                    : 'Admins must verify a 9-digit Gmail OTP after entering password'}
                </div>
              </div>
              <input
                type="checkbox"
                checked={twoFactorEnabled}
                onChange={(e) => setTwoFactorEnabled(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
            </label>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {locale === 'km' ? 'Gmail អ្នកគ្រប់គ្រងសម្រាប់ទទួលលេខកូដ ៩ ខ្ទង' : 'Admin Gmail for 9-Digit OTP'}
              </label>
              <input
                type="email"
                value={adminGmail}
                onChange={(e) => setAdminGmail(e.target.value)}
                placeholder="sopheapsocheat4@gmail.com"
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-800 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-bold text-slate-700">
                  Google Apps Script Web App URL (HTTPS)
                </label>
                {adminSecMeta?.hasEmailWebhook && !clearWebhookUrl && (
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                      <ShieldCheck className="h-3 w-3" />
                      {adminSecMeta.maskedEmailWebhookUrl}
                    </span>
                    {!adminSecMeta.usingEnvironmentWebhook && (
                      <button
                        type="button"
                        onClick={() => {
                          setClearWebhookUrl(true);
                          setEmailWebhookUrl('');
                        }}
                        className="text-[10px] font-bold text-rose-600 hover:underline"
                      >
                        {locale === 'km' ? 'លុប' : 'Clear'}
                      </button>
                    )}
                  </div>
                )}
              </div>
              <input
                type="url"
                value={emailWebhookUrl}
                onChange={(e) => {
                  setEmailWebhookUrl(e.target.value);
                  setClearWebhookUrl(false);
                }}
                placeholder={
                  adminSecMeta?.hasEmailWebhook && !clearWebhookUrl
                    ? locale === 'km'
                      ? 'ទុកទទេ ដើម្បីប្រើ URL ដែលមានស្រាប់ ឬបិទភ្ជាប់ URL ថ្មី...'
                      : 'Leave blank to keep existing URL...'
                    : 'https://script.google.com/macros/s/.../exec'
                }
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-mono text-slate-800 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            {/* Apps Script Helper */}
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-800">
                  {locale === 'km'
                    ? 'វិធីបង្កើត Gmail Webhook ឥតគិតថ្លៃ (script.google.com):'
                    : 'Free Gmail Sender Setup (script.google.com):'}
                </span>
                <button
                  type="button"
                  onClick={handleCopyScript}
                  className="inline-flex items-center gap-1 rounded-lg bg-white border border-slate-200 px-2 py-1 text-[10px] font-bold text-slate-700 hover:bg-slate-100"
                >
                  {copiedScript ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                  <span>{copiedScript ? 'Copied' : 'Copy Code'}</span>
                </button>
              </div>
              <pre className="rounded-lg bg-slate-900 p-2.5 text-[10px] text-slate-100 overflow-x-auto leading-relaxed">
                {APPS_SCRIPT_SNIPPET}
              </pre>
              <p className="text-[10px] text-slate-500 leading-relaxed">
                {locale === 'km'
                  ? '១) បើក script.google.com → New project → បិទភ្ជាប់កូដខាងលើ → Deploy → New deployment → Web app (Execute as: Me, Who has access: Anyone) រួច Copy URL មកដាក់ខាងលើ និងសាកល្បងផ្ញើអ៊ីមែលមុនបើក 2FA។'
                  : '1) Open script.google.com -> New project -> paste code -> Deploy as Web App (Execute as: Me, Access: Anyone) -> paste URL above and click Test Gmail before enabling 2FA.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={handleTestGmail}
                disabled={testing || saving}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                {testing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Mail className="h-3.5 w-3.5 text-blue-600" />}
                <span>{locale === 'km' ? 'ផ្ញើអ៊ីមែលសាកល្បង' : 'Test Gmail'}</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  {locale === 'km' ? 'បិទ' : 'Close'}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-blue-700 disabled:opacity-50"
                >
                  {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>{locale === 'km' ? 'រក្សាទុក 2FA' : 'Save 2FA'}</span>
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
