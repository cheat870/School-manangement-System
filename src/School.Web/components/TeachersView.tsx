'use client';

import React, { useEffect, useState } from 'react';
import { useLanguage } from '@/context/LanguageContext';
import { api } from '@/lib/api';
import { Teacher } from '@/lib/types';
import { GraduationCap, BookOpen, Clock, Plus, X, Mail, Phone } from 'lucide-react';

export default function TeachersView() {
  const { t, locale } = useLanguage();
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [loading, setLoading] = useState(true);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  const [formData, setFormData] = useState({
    khmerName: '',
    englishName: '',
    email: '',
    phone: '',
    department: 'គណិតវិទ្យា (Mathematics)',
    specialization: 'Mathematics'
  });

  useEffect(() => {
    async function load() {
      const res = await api.getTeachers();
      if (res.success && res.data) {
        setTeachers(res.data);
      }
      setLoading(false);
    }
    load();
  }, []);

  const handleAddTeacher = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.khmerName.trim()) return;

    const newTeacher: Teacher = {
      id: teachers.length + 1,
      employeeNumber: `PROF-2025-000${teachers.length + 1}`,
      khmerName: formData.khmerName,
      englishName: formData.englishName,
      email: formData.email,
      phone: formData.phone,
      department: formData.department,
      specialization: formData.specialization,
      status: 'Active',
      statusName: 'Active',
      assignedClasses: ['CS-Y3-M1', 'CS-Y3-M2'],
      assignedSubjects: [formData.department],
      activeWorkloadHours: 16
    };

    setTeachers([...teachers, newTeacher]);
    setIsAddModalOpen(false);
    setFormData({
      khmerName: '',
      englishName: '',
      email: '',
      phone: '',
      department: 'មហាវិទ្យាល័យវិទ្យាសាស្ត្រ (Computer Science)',
      specialization: 'Artificial Intelligence'
    });
  };

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-slate-900">{t.teacherDirectory}</h2>
          <p className="text-xs text-slate-500">
            {locale === 'km' ? 'បញ្ជីឈ្មោះសាស្ត្រាចារ្យ និងបន្ទុកបង្រៀន' : 'Faculty members and workload distribution'}
          </p>
        </div>

        <button
          onClick={() => setIsAddModalOpen(true)}
          className="flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-blue-600/20 hover:bg-blue-700 transition-all active:scale-95"
        >
          <Plus className="h-4 w-4" />
          <span>{t.addTeacher}</span>
        </button>
      </div>

      {/* Teacher Cards Grid */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {teachers.map((teacher) => (
          <div
            key={teacher.id}
            className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm hover:shadow-md transition-shadow"
          >
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-4">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-tr from-indigo-600 to-blue-500 text-white font-bold text-xl shadow-md shadow-indigo-500/20">
                  {teacher.khmerName.charAt(0)}
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">{teacher.khmerName}</h3>
                  <p className="text-xs text-slate-500 font-medium">{teacher.englishName || '—'}</p>
                  <span className="mt-1 inline-block font-mono text-xs font-semibold text-blue-600">
                    {teacher.employeeNumber}
                  </span>
                </div>
              </div>

              <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
                {teacher.status}
              </span>
            </div>

            <div className="mt-5 space-y-2 border-t border-slate-100 pt-4 text-xs text-slate-600">
              <div className="flex items-center justify-between">
                <span className="text-slate-400 font-medium">{t.department}:</span>
                <span className="font-semibold text-slate-800">{teacher.department || '—'}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400 font-medium">{t.workloadHours}:</span>
                <span className="inline-flex items-center gap-1 font-bold text-blue-600">
                  <Clock className="h-3.5 w-3.5" /> {teacher.activeWorkloadHours}h / week
                </span>
              </div>
            </div>

            {/* Assigned Classes Tags */}
            <div className="mt-4 pt-3 border-t border-slate-100">
              <span className="text-xs font-semibold text-slate-500 block mb-2">{t.classesAndSections}:</span>
              <div className="flex flex-wrap gap-1.5">
                {teacher.assignedClasses.map((cls, idx) => (
                  <span
                    key={idx}
                    className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700"
                  >
                    {cls}
                  </span>
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* ADD TEACHER MODAL */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="relative w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <h3 className="text-lg font-bold text-slate-900">{t.addTeacher}</h3>
              <button onClick={() => setIsAddModalOpen(false)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleAddTeacher} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">{t.khmerName} *</label>
                <input
                  type="text"
                  required
                  placeholder="ឧ. សុខ សំណាង"
                  value={formData.khmerName}
                  onChange={(e) => setFormData({ ...formData, khmerName: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">{t.englishName}</label>
                <input
                  type="text"
                  placeholder="e.g. Sok Samnang"
                  value={formData.englishName}
                  onChange={(e) => setFormData({ ...formData, englishName: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">{t.department}</label>
                  <input
                    type="text"
                    value={formData.department}
                    onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">{t.phone}</label>
                  <input
                    type="text"
                    placeholder="012 111 222"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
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
    </div>
  );
}
