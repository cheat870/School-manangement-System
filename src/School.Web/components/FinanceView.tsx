'use client';

import React, { useEffect, useState } from 'react';
import { useLanguage } from '@/context/LanguageContext';
import { api } from '@/lib/api';
import { Student, FeeCategory } from '@/lib/types';
import {
  ShieldCheck,
  CheckCircle2,
  Printer,
  Landmark,
  Users,
  Search,
  Plus,
  X,
  AlertCircle
} from 'lucide-react';

export default function FinanceView() {
  const { locale } = useLanguage();
  const [activeSubTab, setActiveSubTab] = useState<'students' | 'grants'>('students');
  const [searchQuery, setSearchQuery] = useState('');
  const [students, setStudents] = useState<Student[]>([]);
  const [grants, setGrants] = useState<FeeCategory[]>([]);
  const [loading, setLoading] = useState(true);

  const [showAddGrant, setShowAddGrant] = useState(false);
  const [grantForm, setGrantForm] = useState({ name: '', description: '', defaultAmount: 5000 });
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const loadFinanceData = async () => {
    setLoading(true);
    const [stRes, catRes] = await Promise.all([api.getStudents(), api.getFeeCategories()]);
    if (stRes.success && stRes.data) setStudents(stRes.data.items);
    if (catRes.success && catRes.data) setGrants(catRes.data);
    setLoading(false);
  };

  useEffect(() => {
    loadFinanceData();
  }, []);

  const handleCreateGrant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!grantForm.name.trim()) return;
    const res = await api.createFeeCategory(grantForm);
    if (res.success) {
      setShowAddGrant(false);
      setGrantForm({ name: '', description: '', defaultAmount: 5000 });
      await loadFinanceData();
      setFeedback({
        type: 'success',
        text: locale === 'km' ? 'បានរក្សាទុកកញ្ចប់ថវិការដ្ឋថ្មីចូល Database!' : 'Grant saved to database!'
      });
      setTimeout(() => setFeedback(null), 3500);
    } else {
      setFeedback({ type: 'error', text: res.error?.message || 'Failed to save grant' });
    }
  };

  const totalAllocatedBudget = grants.reduce((s, g) => s + Number(g.defaultAmount || 0), 0);

  const filteredStudents = students.filter(
    (s) =>
      s.khmerName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (s.englishName || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.admissionNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (s.currentClassName || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (s.currentGradeLevel || '').toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Free Public Education Declaration Banner */}
      <div className="rounded-3xl border-2 border-emerald-300 bg-gradient-to-r from-emerald-50 via-teal-50 to-blue-50 p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-500 text-white font-black text-2xl shadow-lg shadow-emerald-600/30">
              🏛️
            </div>
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 text-white px-3 py-0.5 text-xs font-black uppercase tracking-wider mb-1">
                <ShieldCheck className="h-4 w-4" /> សាលារដ្ឋ • រៀនដោយឥតគិតថ្លៃ ១០០% (Database Live)
              </div>
              <h2 className="text-xl sm:text-2xl font-black text-slate-900">
                {locale === 'km'
                  ? 'សាលារដ្ឋ មិនបង់ថ្លៃសិក្សាឡើយ (Free Public Education)'
                  : 'Public State School — 100% Free of Tuition Fees'}
              </h2>
              <p className="mt-1 text-xs sm:text-sm text-slate-600 max-w-2xl leading-relaxed">
                {locale === 'km'
                  ? 'សិស្សានុសិស្សចាប់ពីថ្នាក់ទី៧ ដល់ ទី១២ ទាំងអស់ត្រូវបានរៀនសូត្រដោយឥតគិតថ្លៃ ព្រមទាំងទទួលបានសៀវភៅពុម្ពពីរដ្ឋ។ ទិន្នន័យថវិកា និងសិស្សផ្ទុកក្នុង Database អចិន្ត្រៃយ៍។'
                  : 'All Grades 7-12 students receive free public education. All records are stored persistently in SQLite.'}
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:items-end gap-2 text-right">
            <span className="rounded-2xl bg-emerald-600 px-4 py-2 text-sm font-black text-white shadow-sm inline-block">
              ថ្លៃសិក្សាសិស្ស៖ $0.00
            </span>
            <span className="text-xs text-slate-500 font-semibold">ឆ្នាំសិក្សា ២០២៥-២០២៦</span>
          </div>
        </div>
      </div>

      {feedback && (
        <div className={`flex items-center gap-2 rounded-xl border p-4 text-sm font-semibold ${
          feedback.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-red-50 border-red-200 text-red-800'
        }`}>
          {feedback.type === 'success' ? <CheckCircle2 className="h-5 w-5" /> : <AlertCircle className="h-5 w-5" />}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Key Public Finance Metrics */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">ស្ថានភាពថ្លៃសិក្សាសិស្ស</span>
          <div className="mt-2 text-2xl font-black text-emerald-600">ឥតគិតថ្លៃ ១០០%</div>
          <span className="text-xs text-emerald-700 font-bold mt-1 inline-flex items-center gap-1">
            <CheckCircle2 className="h-3.5 w-3.5" /> សិស្សសរុបក្នុង DB: {students.length} នាក់
          </span>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">ថវិកាកម្មវិធីរដ្ឋ (MoEYS PB)</span>
          <div className="mt-2 text-2xl font-black text-blue-900">
            ${totalAllocatedBudget.toLocaleString()} USD
          </div>
          <span className="text-xs text-blue-600 font-medium mt-1 inline-block">
            កញ្ចប់ថវិកាសរុបក្នុង Database ({grants.length} គម្រោង)
          </span>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">សៀវភៅពុម្ព & អាហារូបករណ៍</span>
          <div className="mt-2 text-2xl font-black text-indigo-600">ចែកជូនឥតគិតថ្លៃ</div>
          <span className="text-xs text-slate-500 font-medium mt-1 inline-block">
            ឧបត្ថម្ភដោយក្រសួងអប់រំ យុវជន និងកីឡា
          </span>
        </div>
      </div>

      {/* Sub-Navigation Switcher */}
      <div className="flex border-b border-slate-200">
        <button
          onClick={() => setActiveSubTab('students')}
          className={`flex items-center gap-2 border-b-2 px-6 py-3 text-sm font-bold transition-all ${
            activeSubTab === 'students' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Users className="h-4 w-4" />
          <span>បញ្ជីសិស្សានុសិស្ស (ឥតគិតថ្លៃ ១០០%)</span>
        </button>

        <button
          onClick={() => setActiveSubTab('grants')}
          className={`flex items-center gap-2 border-b-2 px-6 py-3 text-sm font-bold transition-all ${
            activeSubTab === 'grants' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Landmark className="h-4 w-4" />
          <span>ថវិកាកម្មវិធីដំណើរការសាលា (MoEYS PB Grants)</span>
        </button>
      </div>

      {loading ? (
        <div className="py-12 text-center text-sm text-slate-400">Loading financial data from database...</div>
      ) : activeSubTab === 'students' ? (
        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
          <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">ស្ថានភាពថ្លៃសិក្សាសិស្សានុសិស្ស (Live Database)</h3>
              <p className="text-xs text-slate-400">សិស្សទាំងអស់ក្នុងមូលដ្ឋានទិន្នន័យត្រូវបានរៀនដោយឥតគិតថ្លៃ</p>
            </div>
            <div className="relative max-w-xs w-full">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                placeholder="ស្វែងរកតាមឈ្មោះ ឬអត្តលេខ..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-4 text-xs focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-600">
              <thead className="border-b border-slate-100 bg-slate-50 text-xs font-bold text-slate-500 uppercase tracking-wider">
                <tr>
                  <th className="px-6 py-4">អត្តលេខ</th>
                  <th className="px-6 py-4">គោត្តនាម-នាម</th>
                  <th className="px-6 py-4">ថ្នាក់រៀន</th>
                  <th className="px-6 py-4">ថ្លៃសិក្សា</th>
                  <th className="px-6 py-4">សៀវភៅពុម្ពរដ្ឋ</th>
                  <th className="px-6 py-4 text-right">ស្ថានភាព</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredStudents.map((st) => (
                  <tr key={st.id} className="hover:bg-slate-50">
                    <td className="px-6 py-4 font-mono font-bold text-blue-600 text-xs">{st.admissionNumber}</td>
                    <td className="px-6 py-4">
                      <div className="font-bold text-slate-900">{st.khmerName}</div>
                      <div className="text-xs text-slate-400">{st.englishName}</div>
                    </td>
                    <td className="px-6 py-4 text-slate-700 text-xs font-semibold">
                      {st.currentGradeLevel || st.currentClassName || '—'}
                    </td>
                    <td className="px-6 py-4 font-black text-emerald-600">$0.00 (ឥតគិតថ្លៃ)</td>
                    <td className="px-6 py-4">
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-blue-700 bg-blue-50 px-2.5 py-0.5 rounded-full">
                        <CheckCircle2 className="h-3 w-3" /> បានបើកជូនគ្រប់មុខ
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <span className="inline-flex rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 px-3 py-1 text-xs font-black">
                        រៀនឥតគិតថ្លៃ ✓
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
          <div className="p-5 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-900">ថវិកាកម្មវិធីរដ្ឋសម្រាប់ដំណើរការសាលា (Live Database)</h3>
              <p className="text-xs text-slate-400">កញ្ចប់ថវិកាពីរាជរដ្ឋាភិបាល និងក្រសួងអប់រំ ផ្ទុកក្នុង SQLite</p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setShowAddGrant(true)}
                className="flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700"
              >
                <Plus className="h-4 w-4" />
                <span>បន្ថែមកញ្ចប់ថវិកា</span>
              </button>
              <button
                onClick={() => window.print()}
                className="flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                <Printer className="h-4 w-4" />
                <span>បោះពុម្ព</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-600">
              <thead className="border-b border-slate-100 bg-slate-50 text-xs font-bold text-slate-500 uppercase tracking-wider">
                <tr>
                  <th className="px-6 py-4">កូដ</th>
                  <th className="px-6 py-4">ឈ្មោះកញ្ចប់ថវិកា & ការពិពណ៌នា</th>
                  <th className="px-6 py-4 text-right">ទំហំថវិកា (USD)</th>
                  <th className="px-6 py-4 text-right">ស្ថានភាព</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {grants.map((g) => (
                  <tr key={g.id} className="hover:bg-slate-50">
                    <td className="px-6 py-4 font-mono font-bold text-blue-600 text-xs">PB-{String(g.id).padStart(3, '0')}</td>
                    <td className="px-6 py-4">
                      <div className="font-bold text-slate-900">{g.name}</div>
                      <div className="text-xs text-slate-400">{g.description || 'MoEYS State Program Budget'}</div>
                    </td>
                    <td className="px-6 py-4 text-right font-black text-slate-900">${Number(g.defaultAmount).toLocaleString()}</td>
                    <td className="px-6 py-4 text-right">
                      <span className="inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold bg-emerald-50 text-emerald-700">
                        {g.isActive ? 'សកម្ម (Database)' : 'Inactive'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ADD GRANT MODAL */}
      {showAddGrant && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-slate-900">បន្ថែមកញ្ចប់ថវិកាកម្មវិធីរដ្ឋ (Save to DB)</h3>
              <button onClick={() => setShowAddGrant(false)} className="text-slate-400 hover:text-slate-600"><X className="h-5 w-5" /></button>
            </div>
            <form onSubmit={handleCreateGrant} className="mt-4 space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-600 block mb-1">ឈ្មោះកញ្ចប់ថវិកា *</label>
                <input required placeholder="ឧ. ថវិកាទិញសម្ភារកីឡា" value={grantForm.name} onChange={e => setGrantForm({ ...grantForm, name: e.target.value })} className="w-full rounded-lg border border-slate-200 px-3 py-2" />
              </div>
              <div>
                <label className="font-bold text-slate-600 block mb-1">ការពិពណ៌នា (Description)</label>
                <input placeholder="ព័ត៌មានលម្អិត..." value={grantForm.description} onChange={e => setGrantForm({ ...grantForm, description: e.target.value })} className="w-full rounded-lg border border-slate-200 px-3 py-2" />
              </div>
              <div>
                <label className="font-bold text-slate-600 block mb-1">ទំហំទឹកប្រាក់អនុម័ត (USD)</label>
                <input type="number" min={0} step="100" value={grantForm.defaultAmount} onChange={e => setGrantForm({ ...grantForm, defaultAmount: Number(e.target.value) })} className="w-full rounded-lg border border-slate-200 px-3 py-2" />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button type="button" onClick={() => setShowAddGrant(false)} className="px-4 py-2 rounded-lg border border-slate-200 font-semibold">Cancel</button>
                <button type="submit" className="px-4 py-2 rounded-lg bg-blue-600 text-white font-bold">Save to DB</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
