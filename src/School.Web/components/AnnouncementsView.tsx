'use client';

import React, { useEffect, useState } from 'react';
import { useLanguage } from '@/context/LanguageContext';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import { Announcement } from '@/lib/types';
import { Megaphone, Pin, Plus, X, Calendar, User, Trash2, CheckCircle2, AlertCircle } from 'lucide-react';

export default function AnnouncementsView() {
  const { t, locale } = useLanguage();
  const { user } = useAuth();
  const canManage = user?.role !== 'Teacher';
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [titleKhmer, setTitleKhmer] = useState('');
  const [titleEnglish, setTitleEnglish] = useState('');
  const [contentKhmer, setContentKhmer] = useState('');
  const [contentEnglish, setContentEnglish] = useState('');
  const [isPinned, setIsPinned] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const loadAnnouncements = async () => {
    const cached = api.cached.getAnnouncements();
    if (cached?.success && cached.data) {
      setAnnouncements(cached.data);
      setLoading(false);
    } else if (announcements.length === 0) {
      setLoading(true);
    }
    const res = await api.getAnnouncements();
    if (res.success && res.data) {
      setAnnouncements(res.data);
    }
    setLoading(false);
  };

  useEffect(() => {
    loadAnnouncements();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!titleKhmer.trim()) return;
    setSaving(true);

    const res = await api.createAnnouncement({
      titleKhmer,
      titleEnglish: titleEnglish || titleKhmer,
      contentKhmer,
      contentEnglish: contentEnglish || contentKhmer,
      targetRole: 'All',
      isPinned
    });
    setSaving(false);

    if (res.success) {
      setIsAddOpen(false);
      setTitleKhmer('');
      setTitleEnglish('');
      setContentKhmer('');
      setContentEnglish('');
      setIsPinned(false);
      await loadAnnouncements();
      setFeedback({ type: 'success', text: locale === 'km' ? 'បានផ្សព្វផ្សាយ និងរក្សាទុកសេចក្តីជូនដំណឹងក្នុង Database!' : 'Announcement saved to database!' });
      setTimeout(() => setFeedback(null), 3500);
    } else {
      setFeedback({ type: 'error', text: res.error?.message || 'Failed to save announcement' });
    }
  };

  const handleDelete = async (id: number) => {
    const res = await api.deleteAnnouncement(id);
    if (res.success) {
      await loadAnnouncements();
    } else {
      setFeedback({ type: 'error', text: res.error?.message || 'Failed to delete announcement' });
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-slate-900">{t.announcements}</h2>
          <p className="text-xs text-slate-500">
            {locale === 'km' ? 'សេចក្តីប្រកាស និងដំណឹងសំខាន់ៗរបស់សាលា' : 'Institutional notices and school updates'}
          </p>
        </div>

        {canManage && (
          <button
            onClick={() => setIsAddOpen(true)}
            className="flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-blue-600/20 hover:bg-blue-700 transition-all active:scale-95"
          >
            <Plus className="h-4 w-4" />
            <span>{t.postAnnouncement}</span>
          </button>
        )}
      </div>

      {feedback && (
        <div className={`flex items-center gap-2 rounded-xl border p-4 text-sm font-semibold ${
          feedback.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-red-50 border-red-200 text-red-800'
        }`}>
          {feedback.type === 'success' ? <CheckCircle2 className="h-5 w-5" /> : <AlertCircle className="h-5 w-5" />}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Notice Cards */}
      {loading ? (
        <div className="py-12 text-center text-sm text-slate-400">Loading notices from database...</div>
      ) : (
      <div className="space-y-4">
        {announcements.map((item) => (
          <div
            key={item.id}
            className={`rounded-2xl border p-6 shadow-sm transition-all ${
              item.isPinned ? 'border-amber-200 bg-amber-50/30 ring-1 ring-amber-300/40' : 'border-slate-200/80 bg-white'
            }`}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1">
                <div className="flex items-center gap-2.5">
                  {item.isPinned && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800">
                      <Pin className="h-3 w-3 fill-amber-700" />
                      {t.pinned}
                    </span>
                  )}
                  <span className="text-xs font-medium text-slate-400 flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5" />
                    {new Date(item.publishedAtUtc).toLocaleDateString()}
                  </span>
                </div>

                <h3 className="mt-3 text-lg font-bold text-slate-900">
                  {locale === 'km' ? item.titleKhmer : item.titleEnglish || item.titleKhmer}
                </h3>
                {locale === 'km' && item.titleEnglish && (
                  <p className="text-xs text-slate-400 font-medium">{item.titleEnglish}</p>
                )}

                <p className="mt-3 text-sm text-slate-600 leading-relaxed whitespace-pre-line">
                  {locale === 'km' ? item.contentKhmer : item.contentEnglish || item.contentKhmer}
                </p>
              </div>
                {canManage && (
                  <button
                    onClick={() => handleDelete(item.id)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                    title="Delete notice"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
            </div>

            <div className="mt-4 flex items-center gap-2 pt-3 border-t border-slate-100 text-xs text-slate-400">
              <User className="h-3.5 w-3.5" />
              <span>Posted by {item.authorName}</span>
              <span>•</span>
              <span className="rounded bg-slate-100 px-2 py-0.5 text-slate-600 font-semibold">{item.targetRole}</span>
            </div>
          </div>
        ))}
      </div>
      )}

      {/* CREATE ANNOUNCEMENT MODAL */}
      {isAddOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="relative w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <h3 className="text-lg font-bold text-slate-900">{t.postAnnouncement}</h3>
              <button onClick={() => setIsAddOpen(false)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">ចំណងជើងខ្មែរ (Khmer Title) *</label>
                <input
                  type="text"
                  required
                  value={titleKhmer}
                  onChange={(e) => setTitleKhmer(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">English Title</label>
                <input
                  type="text"
                  value={titleEnglish}
                  onChange={(e) => setTitleEnglish(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">ខ្លឹមសារជាភាសាខ្មែរ (Khmer Content) *</label>
                <textarea
                  rows={3}
                  required
                  value={contentKhmer}
                  onChange={(e) => setContentKhmer(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">English Content</label>
                <textarea
                  rows={3}
                  value={contentEnglish}
                  onChange={(e) => setContentEnglish(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="pinned"
                  checked={isPinned}
                  onChange={(e) => setIsPinned(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-blue-600"
                />
                <label htmlFor="pinned" className="text-xs font-semibold text-slate-700">
                  {t.pinned}
                </label>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsAddOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-blue-600 px-5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-blue-700"
                >
                  {t.save}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
