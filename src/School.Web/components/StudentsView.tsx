'use client';

import React, { useEffect, useState } from 'react';
import { useLanguage } from '@/context/LanguageContext';
import { api } from '@/lib/api';
import { Student } from '@/lib/types';
import { Search, Plus, User, Phone, MapPin, Printer, X, Eye, GraduationCap, ShieldCheck } from 'lucide-react';

export default function StudentsView() {
  const { t, locale } = useLanguage();
  const [students, setStudents] = useState<Student[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);

  // New Student Form State
  const [formData, setFormData] = useState({
    khmerName: '',
    englishName: '',
    gender: 'Male' as 'Male' | 'Female',
    dateOfBirth: '2003-01-01',
    phone: '',
    address: 'រាជធានីភ្នំពេញ (Phnom Penh)',
    guardianName: '',
    guardianPhone: '',
    guardianRelationship: 'ឪពុក (Father)',
    cohortName: 'CS-Y3-M1',
    classId: 1
  });

  const loadStudents = async () => {
    setLoading(true);
    const res = await api.getStudents(search);
    if (res.success && res.data) {
      setStudents(res.data.items);
    }
    setLoading(false);
  };

  useEffect(() => {
    loadStudents();
  }, [search]);

  const handleCreateStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.khmerName.trim()) return;

    await api.createStudent({
      ...formData,
      currentClassName: formData.cohortName
    });
    setIsAddModalOpen(false);
    setFormData({
      khmerName: '',
      englishName: '',
      gender: 'Male',
      dateOfBirth: '2003-01-01',
      phone: '',
      address: 'រាជធានីភ្នំពេញ (Phnom Penh)',
      guardianName: '',
      guardianPhone: '',
      guardianRelationship: 'ឪពុក (Father)',
      cohortName: 'CS-Y3-M1',
      classId: 1
    });
    loadStudents();
  };

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder={locale === 'km' ? 'ស្វែងរកតាមឈ្មោះ ឬអត្តលេខនិស្សិត...' : 'Search student by name or ID...'}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-800 placeholder-slate-400 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          />
        </div>

        <button
          onClick={() => setIsAddModalOpen(true)}
          className="flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-blue-600/20 hover:bg-blue-700 transition-all active:scale-95"
        >
          <Plus className="h-4 w-4" />
          <span>{locale === 'km' ? 'ចុះឈ្មោះនិស្សិតថ្មី' : 'Enroll Undergrad Student'}</span>
        </button>
      </div>

      {/* Students Data Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-600">
            <thead className="border-b border-slate-100 bg-slate-50/75 text-xs font-semibold text-slate-500 uppercase tracking-wider">
              <tr>
                <th className="px-6 py-4">{t.admissionNumber}</th>
                <th className="px-6 py-4">{t.khmerName}</th>
                <th className="px-6 py-4">{t.englishName}</th>
                <th className="px-6 py-4">{t.gender}</th>
                <th className="px-6 py-4">{locale === 'km' ? 'ជំនាន់ / ក្រុម' : 'Cohort / Major'}</th>
                <th className="px-6 py-4">{t.phone}</th>
                <th className="px-6 py-4">{t.status}</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    Loading student records...
                  </td>
                </tr>
              ) : students.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    No students found.
                  </td>
                </tr>
              ) : (
                students.map((student) => (
                  <tr key={student.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-6 py-4 font-mono font-bold text-blue-600 text-xs">
                      {student.admissionNumber}
                    </td>
                    <td className="px-6 py-4 font-bold text-slate-900">
                      {student.khmerName}
                    </td>
                    <td className="px-6 py-4 text-slate-600 font-medium">
                      {student.englishName || '—'}
                    </td>
                    <td className="px-6 py-4">
                      <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold ${
                        student.gender === 'Female' ? 'bg-pink-50 text-pink-700' : 'bg-blue-50 text-blue-700'
                      }`}>
                        {student.gender}
                      </span>
                    </td>
                    <td className="px-6 py-4 font-bold text-slate-800">
                      <span className="rounded-lg bg-slate-100 px-2 py-1 text-xs">
                        {student.currentClassName || 'CS-Y3-M1'}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-slate-500 font-mono text-xs">
                      {student.phone || '—'}
                    </td>
                    <td className="px-6 py-4">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                        {student.status}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button
                        onClick={() => setSelectedStudent(student)}
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 shadow-sm hover:bg-slate-50 transition-all"
                      >
                        <Eye className="h-3.5 w-3.5 text-blue-600" />
                        <span>{t.view}</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ADD STUDENT MODAL */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="relative w-full max-w-xl rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <h3 className="text-lg font-bold text-slate-900">
                {locale === 'km' ? 'ចុះឈ្មោះនិស្សិតថ្មី (New Undergraduate Admission)' : 'Undergraduate Student Admission'}
              </h3>
              <button onClick={() => setIsAddModalOpen(false)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateStudent} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">{t.khmerName} *</label>
                  <input
                    type="text"
                    required
                    placeholder="ឧ. សេង តារា"
                    value={formData.khmerName}
                    onChange={(e) => setFormData({ ...formData, khmerName: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">{t.englishName}</label>
                  <input
                    type="text"
                    placeholder="e.g. Seng Dara"
                    value={formData.englishName}
                    onChange={(e) => setFormData({ ...formData, englishName: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">{t.gender}</label>
                  <select
                    value={formData.gender}
                    onChange={(e) => setFormData({ ...formData, gender: e.target.value as any })}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  >
                    <option value="Male">ប្រុស (Male)</option>
                    <option value="Female">ស្រី (Female)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">{t.dateOfBirth}</label>
                  <input
                    type="date"
                    value={formData.dateOfBirth}
                    onChange={(e) => setFormData({ ...formData, dateOfBirth: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">{t.phone}</label>
                  <input
                    type="text"
                    placeholder="012 345 678"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {locale === 'km' ? 'ជំនាន់ / ក្រុមសិក្សា (Cohort & Major)' : 'Cohort & Major'}
                  </label>
                  <select
                    value={formData.cohortName}
                    onChange={(e) => setFormData({ ...formData, cohortName: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  >
                    <option value="CS-Y3-M1">CS-Y3-M1 (B.Sc. Computer Science Year 3)</option>
                    <option value="CS-Y3-M2">CS-Y3-M2 (B.Sc. Computer Science Year 3)</option>
                    <option value="IT-Y2-A">IT-Y2-A (B.Sc. Information Tech Year 2)</option>
                    <option value="BA-Y4-Grad">BA-Y4-Grad (B.B.A. Business Year 4)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">{t.address}</label>
                  <input
                    type="text"
                    placeholder="រាជធានីភ្នំពេញ (Phnom Penh)"
                    value={formData.address}
                    onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {locale === 'km' ? 'អាណាព្យាបាល / បន្ទាន់ (Emergency Contact)' : 'Emergency Contact'}
                  </label>
                  <input
                    type="text"
                    placeholder="ឈ្មោះឪពុក ឬម្តាយ"
                    value={formData.guardianName}
                    onChange={(e) => setFormData({ ...formData, guardianName: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">{t.guardianPhone}</label>
                  <input
                    type="text"
                    placeholder="លេខទូរស័ព្ទទំនាក់ទំនង"
                    value={formData.guardianPhone}
                    onChange={(e) => setFormData({ ...formData, guardianPhone: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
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

      {/* STUDENT PROFILE VIEW MODAL */}
      {selectedStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="relative w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <h3 className="text-lg font-bold text-slate-900">
                {locale === 'km' ? 'ព័ត៌មានលម្អិតនិស្សិត (Undergraduate Profile)' : 'Student Profile'}
              </h3>
              <button onClick={() => setSelectedStudent(null)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <div className="flex items-center gap-4 rounded-2xl bg-gradient-to-r from-blue-50 to-indigo-50 p-4 border border-blue-100">
                <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-tr from-blue-700 to-indigo-600 text-white font-black text-2xl shadow-md">
                  {selectedStudent.khmerName.charAt(0)}
                </div>
                <div>
                  <h4 className="text-lg font-black text-slate-900">{selectedStudent.khmerName}</h4>
                  <p className="text-xs text-slate-600 font-semibold">{selectedStudent.englishName || '—'}</p>
                  <div className="mt-1 flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-blue-700 bg-white px-2 py-0.5 rounded-md border border-blue-200">
                      {selectedStudent.admissionNumber}
                    </span>
                    <span className="text-[11px] font-semibold text-slate-500">
                      RUPP Undergrad
                    </span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl border border-slate-100 p-3 bg-slate-50">
                  <span className="text-slate-400 font-medium">{t.gender}</span>
                  <div className="mt-1 font-bold text-slate-800">{selectedStudent.gender}</div>
                </div>
                <div className="rounded-xl border border-slate-100 p-3 bg-slate-50">
                  <span className="text-slate-400 font-medium">{locale === 'km' ? 'ជំនាន់ / ក្រុម' : 'Cohort'}</span>
                  <div className="mt-1 font-bold text-blue-700">{selectedStudent.currentClassName || 'CS-Y3-M1'}</div>
                </div>
                <div className="rounded-xl border border-slate-100 p-3 bg-slate-50">
                  <span className="text-slate-400 font-medium">{t.phone}</span>
                  <div className="mt-1 font-bold text-slate-800 font-mono">{selectedStudent.phone || '—'}</div>
                </div>
                <div className="rounded-xl border border-slate-100 p-3 bg-slate-50">
                  <span className="text-slate-400 font-medium">{t.status}</span>
                  <div className="mt-1 font-bold text-emerald-600">{selectedStudent.status}</div>
                </div>
              </div>

              <div className="rounded-xl border border-slate-100 p-3 text-xs bg-slate-50">
                <span className="text-slate-400 font-medium">{locale === 'km' ? 'អាសយដ្ឋានបច្ចុប្បន្ន' : 'Residential Address'}</span>
                <div className="mt-1 font-bold text-slate-800">
                  {selectedStudent.address || 'រាជធានីភ្នំពេញ (Phnom Penh)'}
                </div>
              </div>

              <div className="rounded-xl border border-slate-100 p-3 text-xs bg-slate-50">
                <span className="text-slate-400 font-medium">{t.guardianName}</span>
                <div className="mt-1 font-bold text-slate-800">
                  {selectedStudent.guardianName || 'សេង សុខុម'} ({selectedStudent.guardianPhone || '012 998 877'})
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-3">
                <button
                  onClick={() => window.print()}
                  className="flex items-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                >
                  <Printer className="h-4 w-4" />
                  <span>{t.print}</span>
                </button>
                <button
                  onClick={() => setSelectedStudent(null)}
                  className="rounded-xl bg-blue-600 px-5 py-2 text-xs font-bold text-white hover:bg-blue-700"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
