'use client';

import React, { useEffect, useState } from 'react';
import { useLanguage } from '@/context/LanguageContext';
import { api } from '@/lib/api';
import { Teacher, PasswordResetNotification, ResetTeacherPasswordResult } from '@/lib/types';
import { compressImageToDataUrl } from '@/lib/imageUtils';
import { Clock, Plus, X, Trash2, Edit2, CheckCircle2, AlertCircle, GraduationCap, Camera, Upload, KeyRound, Copy, Check } from 'lucide-react';

export default function TeachersView() {
  const { t, locale } = useLanguage();
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [loading, setLoading] = useState(true);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingTeacher, setEditingTeacher] = useState<Teacher | null>(null);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [resetRequests, setResetRequests] = useState<PasswordResetNotification[]>([]);
  const [resetModalTeacher, setResetModalTeacher] = useState<Teacher | null>(null);
  const [customResetPassword, setCustomResetPassword] = useState('');
  const [resetResult, setResetResult] = useState<ResetTeacherPasswordResult | null>(null);
  const [resetting, setResetting] = useState(false);
  const [copiedTempPwd, setCopiedTempPwd] = useState(false);

  const [formData, setFormData] = useState({
    khmerName: '',
    englishName: '',
    email: '',
    password: '',
    phone: '',
    department: 'ក្រុមបច្ចេកទេសគណិតវិទ្យា',
    specialization: 'គណិតវិទ្យាថ្នាក់ទី៧-១២',
    photoUrl: ''
  });

  const loadResetRequests = async () => {
    const reqRes = await api.getPasswordResetRequests();
    if (reqRes.success && reqRes.data) {
      setResetRequests(reqRes.data);
    }
  };

  const loadTeachers = async () => {
    const cached = api.cached.getTeachers();
    if (cached?.success && cached.data) {
      setTeachers(cached.data);
      setLoading(false);
    } else if (teachers.length === 0) {
      setLoading(true);
    }
    const [res] = await Promise.all([api.getTeachers(), loadResetRequests()]);
    if (res.success && res.data) {
      setTeachers(res.data);
    } else if (!res.success && !cached?.data) {
      setFeedback({ type: 'error', text: res.error?.message || 'Failed to load teachers' });
    }
    setLoading(false);
  };

  useEffect(() => {
    Promise.resolve().then(() => {
      loadTeachers();
    });
  }, []);

  const openResetPasswordModal = (teacher: Teacher) => {
    setResetModalTeacher(teacher);
    setCustomResetPassword('');
    setResetResult(null);
    setCopiedTempPwd(false);
  };

  const handleConfirmResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetModalTeacher) return;
    setResetting(true);
    const res = await api.resetTeacherPassword(resetModalTeacher.id, customResetPassword);
    setResetting(false);
    if (res.success && res.data) {
      setResetResult(res.data);
      await loadResetRequests();
      showNotice(
        'success',
        locale === 'km'
          ? `កំណត់ពាក្យសម្ងាត់ថ្មីជូន ${resetModalTeacher.khmerName} ជោគជ័យ!`
          : `Reset password for ${resetModalTeacher.khmerName}`
      );
    } else {
      showNotice('error', res.error?.message || res.message || 'Failed to reset teacher password');
    }
  };

  const handleDismissResetRequest = async (notificationId: number) => {
    const res = await api.dismissPasswordResetRequest(notificationId);
    if (res.success) {
      setResetRequests((prev) => prev.filter((r) => r.notificationId !== notificationId));
    }
  };

  const handleCopyTempPassword = async (pwd: string) => {
    try {
      await navigator.clipboard.writeText(pwd);
      setCopiedTempPwd(true);
      setTimeout(() => setCopiedTempPwd(false), 2500);
    } catch {}
  };

  const showNotice = (type: 'success' | 'error', text: string) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback(null), 6000);
  };

  const openAddModal = () => {
    setEditingTeacher(null);
    setFormData({
      khmerName: '',
      englishName: '',
      email: '',
      password: '',
      phone: '',
      department: 'ក្រុមបច្ចេកទេសគណិតវិទ្យា',
      specialization: 'គណិតវិទ្យាថ្នាក់ទី៧-១២',
      photoUrl: ''
    });
    setIsAddModalOpen(true);
  };

  const openEditModal = (teacher: Teacher) => {
    setEditingTeacher(teacher);
    setFormData({
      khmerName: teacher.khmerName,
      englishName: teacher.englishName || '',
      email: teacher.email || '',
      password: '',
      phone: teacher.phone || '',
      department: teacher.department || '',
      specialization: teacher.specialization || '',
      photoUrl: teacher.photoUrl || ''
    });
    setIsAddModalOpen(true);
  };

  const handleFormPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await compressImageToDataUrl(file, 256, 0.85);
    setFormData((prev) => ({ ...prev, photoUrl: dataUrl }));
    e.target.value = '';
  };

  const handleQuickPhotoUpload = async (
    teacher: Teacher,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file, 256, 0.85);
      const res = await api.uploadTeacherPhoto(teacher.id, dataUrl);
      if (res.success && res.data) {
        setTeachers((prev) => prev.map((t) => (t.id === teacher.id ? res.data! : t)));
        setFeedback({
          type: 'success',
          text:
            locale === 'km'
              ? `រក្សាទុករូបភាពលោកគ្រូ/អ្នកគ្រូ ${teacher.khmerName} ជោគជ័យ!`
              : `Updated photo for ${teacher.khmerName}`
        });
      }
    } finally {
      e.target.value = '';
    }
  };

  const handleSaveTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.khmerName.trim()) return;
    setSaving(true);

    const res = editingTeacher
      ? await api.updateTeacher(editingTeacher.id, { ...formData, status: editingTeacher.status, hireDate: editingTeacher.hireDate })
      : await api.createTeacher(formData);

    setSaving(false);

    if (res.success) {
      setIsAddModalOpen(false);
      await loadTeachers();
      showNotice(
        'success',
        editingTeacher
          ? (locale === 'km' ? 'បានកែប្រែព័ត៌មានគ្រូបង្រៀនក្នុងមូលដ្ឋានទិន្នន័យ!' : 'Teacher updated in database!')
          : (locale === 'km' 
              ? `បានបន្ថែមគ្រូជោគជ័យ! Gmail Login: ${formData.email || '(គ្មាន)'} | Pass: ${formData.password || 'Teacher@123'}`
              : `Teacher created! Gmail: ${formData.email || '(none)'} | Pass: ${formData.password || 'Teacher@123'}`)
      );
    } else {
      showNotice('error', res.error?.message || 'Failed to save teacher to database');
    }
  };

  const handleDeleteTeacher = async (teacher: Teacher) => {
    const res = await api.deleteTeacher(teacher.id);
    if (res.success) {
      await loadTeachers();
      showNotice('success', locale === 'km' ? `បានលុបឈ្មោះ ${teacher.khmerName} ចេញពីបញ្ជីសកម្ម` : `Removed ${teacher.englishName || teacher.khmerName}`);
    } else {
      showNotice('error', res.error?.message || 'Failed to delete teacher');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-slate-900">{t.teacherDirectory}</h2>
          <p className="text-xs text-slate-500">
            {locale === 'km' ? 'បញ្ជីឈ្មោះលោកគ្រូ-អ្នកគ្រូ និងបន្ទុកម៉ោងបង្រៀន (ផ្ទុកក្នុង Database)' : 'Teachers directory and workload distribution (Database synced)'}
          </p>
        </div>

        <button
          onClick={openAddModal}
          className="flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-blue-600/20 hover:bg-blue-700 transition-all active:scale-95"
        >
          <Plus className="h-4 w-4" />
          <span>{t.addTeacher}</span>
        </button>
      </div>

      {feedback && (
        <div className={`flex items-center gap-2 rounded-xl border p-4 text-sm font-semibold ${
          feedback.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-red-50 border-red-200 text-red-800'
        }`}>
          {feedback.type === 'success' ? <CheckCircle2 className="h-5 w-5" /> : <AlertCircle className="h-5 w-5" />}
          <span>{feedback.text}</span>
        </div>
      )}

      {resetRequests.length > 0 && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50/90 p-4 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-amber-950 font-black text-sm">
              <KeyRound className="h-4 w-4 text-amber-600" />
              <span>
                {locale === 'km'
                  ? `សំណើ Reset ពាក្យសម្ងាត់ពីលោកគ្រូ-អ្នកគ្រូ (${resetRequests.length})`
                  : `Pending Teacher Password Reset Requests (${resetRequests.length})`}
              </span>
            </div>
          </div>
          <div className="space-y-2">
            {resetRequests.map((req) => {
              const matchedTch =
                teachers.find((t) => req.teacherId && t.id === req.teacherId) ||
                teachers.find((t) => req.email && t.email?.toLowerCase() === req.email.toLowerCase());
              return (
                <div
                  key={req.notificationId}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-amber-200 bg-white px-4 py-3 text-xs"
                >
                  <div>
                    <div className="font-bold text-slate-900">{req.khmerName}</div>
                    <div className="text-slate-600 mt-0.5">{req.message}</div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {matchedTch && (
                      <button
                        type="button"
                        onClick={() => openResetPasswordModal(matchedTch)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400 transition-colors"
                      >
                        <KeyRound className="h-3.5 w-3.5" />
                        <span>{locale === 'km' ? 'Reset Password ភ្លាម' : 'Reset Now'}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDismissResetRequest(req.notificationId)}
                      className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-500 hover:bg-slate-100"
                    >
                      {locale === 'km' ? 'បិទ' : 'Dismiss'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Teacher Cards Grid */}
      {loading ? (
        <div className="py-12 text-center text-sm text-slate-400">Loading teachers from database...</div>
      ) : teachers.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 mb-3">
            <GraduationCap className="h-7 w-7" />
          </div>
          <h3 className="text-base font-bold text-slate-800">
            {locale === 'km' ? 'មិនទាន់មានគ្រូបង្រៀននៅក្នុងប្រព័ន្ធនៅឡើយទេ' : 'No Teachers in the System'}
          </h3>
          <p className="mt-1 text-xs text-slate-500 max-w-sm mx-auto">
            {locale === 'km'
              ? 'ទិន្នន័យគំរូត្រូវបានសម្អាតអស់ហើយ។ សូមចុចប៊ូតុងខាងក្រោមដើម្បីចាប់ផ្តើមបញ្ចូលគ្រូបង្រៀន។'
              : 'All sample records are cleared. Click the button below to add your first teacher.'}
          </p>
          <button
            onClick={openAddModal}
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white shadow-md hover:bg-blue-700 transition-all"
          >
            <Plus className="h-4 w-4" />
            <span>{t.addTeacher}</span>
          </button>
        </div>
      ) : (
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {teachers.map((teacher) => (
          <div
            key={teacher.id}
            className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm hover:shadow-md transition-shadow"
          >
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-4">
                <div className="relative group shrink-0">
                  {teacher.photoUrl ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={teacher.photoUrl}
                      alt={teacher.khmerName}
                      className="h-14 w-14 rounded-2xl object-cover border border-slate-200 shadow-md"
                    />
                  ) : (
                    <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-tr from-indigo-600 to-blue-500 text-white font-bold text-xl shadow-md shadow-indigo-500/20">
                      {teacher.khmerName.charAt(0)}
                    </div>
                  )}
                  <label
                    title={locale === 'km' ? 'ប្តូររូបភាពគ្រូ' : 'Upload Photo'}
                    className="absolute -bottom-1 -right-1 flex h-6 w-6 cursor-pointer items-center justify-center rounded-lg bg-white text-blue-600 shadow border border-slate-200 hover:bg-blue-50 transition-colors"
                  >
                    <Camera className="h-3.5 w-3.5" />
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleQuickPhotoUpload(teacher, e)}
                    />
                  </label>
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">{teacher.khmerName}</h3>
                  <p className="text-xs text-slate-500 font-medium">{teacher.englishName || '—'}</p>
                  <span className="mt-1 inline-block font-mono text-xs font-semibold text-blue-600">
                    {teacher.employeeNumber}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
                  {teacher.status}
                </span>
                <button
                  type="button"
                  onClick={() => openResetPasswordModal(teacher)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-amber-50 hover:text-amber-600"
                  title={locale === 'km' ? 'Reset ពាក្យសម្ងាត់គ្រូ' : 'Reset Password'}
                >
                  <KeyRound className="h-4 w-4" />
                </button>
                <button
                  onClick={() => openEditModal(teacher)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-blue-50 hover:text-blue-600"
                  title="Edit"
                >
                  <Edit2 className="h-4 w-4" />
                </button>
                <button
                  onClick={() => handleDeleteTeacher(teacher)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                  title="Delete"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="mt-5 space-y-2 border-t border-slate-100 pt-4 text-xs text-slate-600">
              <div className="flex items-center justify-between">
                <span className="text-slate-400 font-medium">Gmail Login:</span>
                <span className="font-mono font-bold text-blue-700 bg-blue-50 border border-blue-200/60 px-2 py-0.5 rounded-md text-[11px]">
                  {teacher.email || '—'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400 font-medium">{t.department}:</span>
                <span className="font-semibold text-slate-800">{teacher.department || '—'}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400 font-medium">{t.phone}:</span>
                <span className="font-mono font-semibold text-slate-700">{teacher.phone || '—'}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400 font-medium">{t.workloadHours}:</span>
                <div className="flex items-center gap-1.5">
                  <span className={`inline-flex items-center gap-1 font-bold ${
                    teacher.activeWorkloadHours > (teacher.standardWorkloadHours || 18)
                      ? 'text-amber-600'
                      : 'text-blue-600'
                  }`}>
                    <Clock className="h-3.5 w-3.5" /> {teacher.activeWorkloadHours} / {teacher.standardWorkloadHours || 18}{' '}
                    {locale === 'km' ? 'ម៉ោង/សប្តាហ៍' : 'h / week'}
                  </span>
                  {teacher.activeWorkloadHours > (teacher.standardWorkloadHours || 18) && (
                    <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                      +{teacher.activeWorkloadHours - (teacher.standardWorkloadHours || 18)}h
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Assigned Classes Tags */}
            <div className="mt-4 pt-3 border-t border-slate-100">
              <span className="text-xs font-semibold text-slate-500 block mb-2">{t.classesAndSections}:</span>
              <div className="flex flex-wrap gap-1.5">
                {teacher.assignedClasses.length > 0 ? teacher.assignedClasses.map((cls, idx) => (
                  <span
                    key={idx}
                    className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700"
                  >
                    {cls}
                  </span>
                )) : (
                  <span className="text-xs text-slate-400">{teacher.specialization || 'General Teaching'}</span>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
      )}

      {/* ADD / EDIT TEACHER MODAL */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="relative w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <h3 className="text-lg font-bold text-slate-900">
                {editingTeacher ? (locale === 'km' ? 'កែប្រែព័ត៌មានគ្រូបង្រៀន' : 'Edit Teacher') : t.addTeacher}
              </h3>
              <button onClick={() => setIsAddModalOpen(false)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveTeacher} className="mt-4 space-y-4">
              {/* Teacher Photo Upload */}
              <div className="flex items-center gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                {formData.photoUrl ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={formData.photoUrl}
                    alt="Teacher Preview"
                    className="h-16 w-16 rounded-2xl object-cover border border-slate-300 shadow-sm shrink-0"
                  />
                ) : (
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-700 font-black text-xl">
                    {formData.khmerName ? formData.khmerName.charAt(0) : <Camera className="h-6 w-6" />}
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-bold text-slate-800">
                    {locale === 'km' ? 'រូបភាពលោកគ្រូ / អ្នកគ្រូ (Teacher Photo)' : 'Teacher Portrait Photo'}
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {locale === 'km'
                      ? 'បង្ហាញលើទំព័រកាលវិភាគបង្រៀន និងបញ្ជីគ្រូ (បង្រួមទំហំដោយស្វ័យប្រវត្តិ)'
                      : 'Displayed on Teacher Schedule & directory (auto-compressed)'}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-blue-700 transition-colors">
                      <Upload className="h-3.5 w-3.5" />
                      <span>{locale === 'km' ? 'ជ្រើសរើសរូបភាព' : 'Upload Photo'}</span>
                      <input type="file" accept="image/*" className="hidden" onChange={handleFormPhotoUpload} />
                    </label>
                    {formData.photoUrl && (
                      <button
                        type="button"
                        onClick={() => setFormData((prev) => ({ ...prev, photoUrl: '' }))}
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-rose-50 hover:text-rose-600"
                      >
                        {locale === 'km' ? 'លុបរូប' : 'Remove'}
                      </button>
                    )}
                  </div>
                </div>
              </div>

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

              {/* Teacher Portal Login Section */}
              <div className="rounded-xl bg-gradient-to-r from-blue-50 to-indigo-50 p-4 border border-blue-200/70 space-y-3">
                <div className="flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-blue-600 text-white text-xs font-bold">
                    🔑
                  </span>
                  <div>
                    <div className="text-xs font-bold text-blue-900">
                      {locale === 'km' ? 'គណនីសម្រាប់គ្រូ Login ចូល Webpage (Teacher Account)' : 'Teacher Portal Login Credentials'}
                    </div>
                    <div className="text-[11px] text-blue-700">
                      {locale === 'km'
                        ? 'គ្រូអាចប្រើប្រាស់ Gmail និង Password នេះដើម្បី Login ចូលទំព័រគ្រូបានដោយផ្ទាល់'
                        : 'Teacher will use this Gmail and Password to sign in to their dedicated portal.'}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      {locale === 'km' ? 'Gmail / អ៊ីមែលគ្រូ' : 'Gmail / Email'} <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="email"
                      required
                      placeholder="e.g. socheat@gmail.com"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      {locale === 'km' ? 'លេខសម្ងាត់ (Password)' : 'Password'} <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      required={!editingTeacher}
                      placeholder="Teacher@123"
                      value={formData.password}
                      onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none font-mono"
                    />
                    {!editingTeacher && (
                      <span className="text-[10px] text-slate-500 mt-1 block">Default: Teacher@123</span>
                    )}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  {t.specialization}{' '}
                  <span className="text-[11px] font-normal text-blue-600">
                    ({locale === 'km' ? 'គ្រូម្នាក់បង្រៀនតែមួយមុខវិជ្ជា • ≤ ១៨ ម៉ោង/សប្តាហ៍' : '1 subject per teacher • max 18h/week'})
                  </span>
                </label>
                <input
                  type="text"
                  placeholder={locale === 'km' ? 'ឧ. គណិតវិទ្យា ថ្នាក់ទី១០-១២' : 'e.g. Mathematics'}
                  value={formData.specialization}
                  onChange={(e) => setFormData({ ...formData, specialization: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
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
                  disabled={saving}
                  className="rounded-lg bg-blue-600 px-5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-50"
                >
                  {saving ? '...' : t.save}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Quick Reset Teacher Password Modal */}
      {resetModalTeacher && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                  <KeyRound className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    {locale === 'km' ? 'Reset ពាក្យសម្ងាត់គ្រូ' : 'Reset Teacher Password'}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {resetModalTeacher.khmerName} ({resetModalTeacher.email || resetModalTeacher.employeeNumber})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setResetModalTeacher(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {resetResult ? (
              <div className="mt-4 space-y-4">
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-800">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    <span>
                      {locale === 'km'
                        ? 'ពាក្យសម្ងាត់បណ្តោះអាសន្នត្រូវបានបង្កើតរួចរាល់!'
                        : 'Temporary password created successfully!'}
                    </span>
                  </div>
                  <div className="text-xs text-slate-600">
                    Gmail / Username: <strong className="font-mono text-slate-900">{resetResult.email || resetResult.username}</strong>
                  </div>
                  <div className="flex items-center justify-between rounded-xl bg-white border border-emerald-200 px-3 py-2">
                    <span className="font-mono text-base font-black text-emerald-700 tracking-wider">
                      {resetResult.temporaryPassword}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopyTempPassword(resetResult.temporaryPassword)}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                    >
                      {copiedTempPwd ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      <span>{copiedTempPwd ? (locale === 'km' ? 'បានចម្លង!' : 'Copied!') : 'Copy'}</span>
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    {locale === 'km'
                      ? 'សូមផ្ញើពាក្យសម្ងាត់បណ្តោះអាសន្ននេះទៅលោកគ្រូ-អ្នកគ្រូ រួចគាត់អាចប្តូរពាក្យសម្ងាត់ផ្ទាល់ខ្លួនវិញក្រោយ Login។'
                      : 'Share this temporary password with the teacher so they can log in and change it.'}
                  </p>
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setResetModalTeacher(null)}
                    className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800"
                  >
                    {locale === 'km' ? 'បិទ' : 'Done'}
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleConfirmResetPassword} className="mt-4 space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {locale === 'km'
                      ? 'ពាក្យសម្ងាត់ថ្មី (ទុកទទេដើម្បីបង្កើតកូដស្វ័យប្រវត្តិ)'
                      : 'Custom Password (leave blank to auto-generate)'}
                  </label>
                  <input
                    type="text"
                    value={customResetPassword}
                    onChange={(e) => setCustomResetPassword(e.target.value)}
                    placeholder={locale === 'km' ? 'ឧ. Tea@4829 (ស្រេចចិត្ត យ៉ាងតិច ៦ តួ)' : 'Leave blank for Tea@XXXX'}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm font-mono focus:border-amber-500 focus:outline-none"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setResetModalTeacher(null)}
                    className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50"
                  >
                    {t.cancel}
                  </button>
                  <button
                    type="submit"
                    disabled={resetting}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    <span>
                      {resetting
                        ? locale === 'km'
                          ? 'កំពុង Reset...'
                          : 'Resetting...'
                        : locale === 'km'
                          ? 'បញ្ជាក់ Reset Password'
                          : 'Confirm Reset'}
                    </span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
