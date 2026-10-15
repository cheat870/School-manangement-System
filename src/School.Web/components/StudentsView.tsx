'use client';

import React, { useEffect, useState, useRef } from 'react';
import { useLanguage } from '@/context/LanguageContext';
import { api } from '@/lib/api';
import { Student } from '@/lib/types';
import {
  Search,
  Plus,
  User,
  Phone,
  MapPin,
  Printer,
  X,
  Eye,
  GraduationCap,
  ShieldCheck,
  Camera,
  Upload,
  Image as ImageIcon,
  CheckCircle2,
  Trash2
} from 'lucide-react';

export default function StudentsView() {
  const { t, locale } = useLanguage();
  const [students, setStudents] = useState<Student[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);

  // File upload refs
  const addFileInputRef = useRef<HTMLInputElement>(null);
  const editFileInputRef = useRef<HTMLInputElement>(null);
  const [uploadSuccessToast, setUploadSuccessToast] = useState('');

  // Sample avatar presets
  const avatarPresets = [
    { label: 'Male 1', url: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&q=80&w=256' },
    { label: 'Female 1', url: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=256' },
    { label: 'Male 2', url: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=256' },
    { label: 'Female 2', url: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&q=80&w=256' }
  ];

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
    photoUrl: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&q=80&w=256',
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

  // Handle local image file upload in Add Modal
  const handleAddPhotoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setFormData(prev => ({ ...prev, photoUrl: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  // Handle image upload directly in Student Profile View Modal
  const handleEditPhotoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedStudent) return;

    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result === 'string') {
        const newPhotoUrl = reader.result;
        // Call API
        await api.uploadStudentPhoto(selectedStudent.id, newPhotoUrl);

        // Update selected student
        const updated = { ...selectedStudent, photoUrl: newPhotoUrl };
        setSelectedStudent(updated);

        // Update students table list
        setStudents(prev => prev.map(s => s.id === selectedStudent.id ? updated : s));

        setUploadSuccessToast('រូបថតនិស្សិតត្រូវបានផ្លាស់ប្តូរដោយជោគជ័យ! (Photo updated successfully)');
        setTimeout(() => setUploadSuccessToast(''), 3500);
      }
    };
    reader.readAsDataURL(file);
  };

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
      photoUrl: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&q=80&w=256',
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

      {uploadSuccessToast && (
        <div className="flex items-center gap-2 rounded-2xl bg-emerald-50 border border-emerald-200 p-4 text-sm font-bold text-emerald-800 animate-fade-in">
          <CheckCircle2 className="h-5 w-5 text-emerald-600" />
          <span>{uploadSuccessToast}</span>
        </div>
      )}

      {/* Students Data Table with Student Photos */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-600">
            <thead className="border-b border-slate-100 bg-slate-50/75 text-xs font-semibold text-slate-500 uppercase tracking-wider">
              <tr>
                <th className="px-6 py-4">{t.admissionNumber}</th>
                <th className="px-6 py-4">{locale === 'km' ? 'រូបថត & ឈ្មោះនិស្សិត' : 'Student Photo & Name'}</th>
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
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    Loading student records...
                  </td>
                </tr>
              ) : students.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    No students found.
                  </td>
                </tr>
              ) : (
                students.map((student) => (
                  <tr key={student.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-6 py-4 font-mono font-bold text-blue-600 text-xs">
                      {student.admissionNumber}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        {student.photoUrl ? (
                          <img
                            src={student.photoUrl}
                            alt={student.englishName || student.khmerName}
                            className="h-11 w-11 rounded-xl object-cover ring-2 ring-slate-100 shadow-sm"
                          />
                        ) : (
                          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-tr from-blue-700 to-indigo-600 text-white font-black text-sm shadow-sm">
                            {student.khmerName.charAt(0)}
                          </div>
                        )}
                        <div>
                          <div className="font-bold text-slate-900 leading-tight">{student.khmerName}</div>
                          <div className="text-xs text-slate-400 font-medium">{student.englishName || '—'}</div>
                        </div>
                      </div>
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

      {/* ADD STUDENT MODAL (WITH PHOTO UPLOAD) */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm overflow-y-auto">
          <div className="relative w-full max-w-xl rounded-3xl bg-white p-6 sm:p-8 shadow-2xl my-8">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <h3 className="text-lg font-bold text-slate-900">
                {locale === 'km' ? 'ចុះឈ្មោះនិស្សិតថ្មី (New Undergraduate Admission)' : 'Undergraduate Student Admission'}
              </h3>
              <button onClick={() => setIsAddModalOpen(false)} className="rounded-xl p-1 text-slate-400 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateStudent} className="mt-4 space-y-4">
              {/* Photo Upload Area */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-2">
                  {locale === 'km' ? 'រូបថតនិស្សិត (Student Photo)' : 'Student Portrait Photo'}
                </label>
                <div className="flex items-center gap-4 rounded-2xl border border-dashed border-slate-300 p-4 bg-slate-50">
                  <div className="relative">
                    {formData.photoUrl ? (
                      <img
                        src={formData.photoUrl}
                        alt="Preview"
                        className="h-20 w-20 rounded-2xl object-cover ring-2 ring-blue-500 shadow-md"
                      />
                    ) : (
                      <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-slate-200 text-slate-400">
                        <ImageIcon className="h-8 w-8" />
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => addFileInputRef.current?.click()}
                      className="absolute -bottom-2 -right-2 flex h-8 w-8 items-center justify-center rounded-full bg-blue-600 text-white shadow-md hover:bg-blue-700 transition-all"
                      title="Upload custom image"
                    >
                      <Camera className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="flex-1">
                    <input
                      ref={addFileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleAddPhotoFileChange}
                      className="hidden"
                    />
                    <div className="flex flex-wrap items-center gap-2 mb-2">
                      <button
                        type="button"
                        onClick={() => addFileInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 shadow-sm hover:bg-slate-100 transition-all"
                      >
                        <Upload className="h-3.5 w-3.5 text-blue-600" />
                        <span>{locale === 'km' ? 'ផ្ទុកឡើងរូបថត' : 'Upload Image'}</span>
                      </button>
                      {formData.photoUrl && (
                        <button
                          type="button"
                          onClick={() => setFormData(prev => ({ ...prev, photoUrl: '' }))}
                          className="inline-flex items-center gap-1 rounded-xl bg-red-50 border border-red-200 px-2.5 py-1.5 text-xs font-bold text-red-600 hover:bg-red-100"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Clear</span>
                        </button>
                      )}
                    </div>
                    <span className="text-[11px] text-slate-400 block mb-1">
                      Or select quick sample avatar:
                    </span>
                    <div className="flex items-center gap-1.5">
                      {avatarPresets.map((preset, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setFormData(prev => ({ ...prev, photoUrl: preset.url }))}
                          className={`rounded-lg overflow-hidden border-2 transition-all ${
                            formData.photoUrl === preset.url ? 'border-blue-600 ring-2 ring-blue-500/30' : 'border-transparent'
                          }`}
                        >
                          <img src={preset.url} alt={preset.label} className="h-7 w-7 object-cover" />
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">{t.khmerName} *</label>
                  <input
                    type="text"
                    required
                    placeholder="ឧ. សេង តារា"
                    value={formData.khmerName}
                    onChange={(e) => setFormData({ ...formData, khmerName: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">{t.englishName}</label>
                  <input
                    type="text"
                    placeholder="e.g. Seng Dara"
                    value={formData.englishName}
                    onChange={(e) => setFormData({ ...formData, englishName: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">{t.gender}</label>
                  <select
                    value={formData.gender}
                    onChange={(e) => setFormData({ ...formData, gender: e.target.value as any })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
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
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">{t.phone}</label>
                  <input
                    type="text"
                    placeholder="012 345 678"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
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
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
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
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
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
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">{t.guardianPhone}</label>
                  <input
                    type="text"
                    placeholder="លេខទូរស័ព្ទទំនាក់ទំនង"
                    value={formData.guardianPhone}
                    onChange={(e) => setFormData({ ...formData, guardianPhone: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-blue-600 px-5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-blue-700"
                >
                  {t.save}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* STUDENT PROFILE VIEW MODAL (WITH LIVE PHOTO CHANGE) */}
      {selectedStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm overflow-y-auto">
          <div className="relative w-full max-w-lg rounded-3xl bg-white p-6 sm:p-8 shadow-2xl my-8">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <h3 className="text-lg font-bold text-slate-900">
                {locale === 'km' ? 'ព័ត៌មានលម្អិតនិស្សិត (Undergraduate Profile)' : 'Student Profile'}
              </h3>
              <button onClick={() => setSelectedStudent(null)} className="rounded-xl p-1 text-slate-400 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              {/* Profile Card with Photo and Change Photo Button */}
              <div className="flex items-center gap-5 rounded-2xl bg-gradient-to-r from-blue-50 via-indigo-50 to-slate-50 p-5 border border-blue-100">
                <div className="relative group">
                  {selectedStudent.photoUrl ? (
                    <img
                      src={selectedStudent.photoUrl}
                      alt={selectedStudent.englishName || selectedStudent.khmerName}
                      className="h-20 w-20 rounded-2xl object-cover ring-4 ring-white shadow-lg"
                    />
                  ) : (
                    <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-gradient-to-tr from-blue-700 to-indigo-600 text-white font-black text-2xl shadow-md">
                      {selectedStudent.khmerName.charAt(0)}
                    </div>
                  )}

                  {/* Hidden file input for photo change */}
                  <input
                    ref={editFileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleEditPhotoFileChange}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => editFileInputRef.current?.click()}
                    className="absolute -bottom-2 -right-2 flex h-8 w-8 items-center justify-center rounded-full bg-blue-600 text-white shadow-md hover:bg-blue-700 transition-all"
                    title={locale === 'km' ? 'ផ្លាស់ប្តូររូបថត' : 'Change student photo'}
                  >
                    <Camera className="h-4 w-4" />
                  </button>
                </div>

                <div className="flex-1 min-w-0">
                  <h4 className="text-xl font-black text-slate-900 leading-tight">{selectedStudent.khmerName}</h4>
                  <p className="text-xs text-slate-600 font-semibold">{selectedStudent.englishName || '—'}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-blue-700 bg-white px-2.5 py-0.5 rounded-lg border border-blue-200 shadow-sm">
                      {selectedStudent.admissionNumber}
                    </span>
                    <button
                      type="button"
                      onClick={() => editFileInputRef.current?.click()}
                      className="text-[11px] font-bold text-blue-600 hover:text-blue-700 hover:underline inline-flex items-center gap-1"
                    >
                      <Upload className="h-3 w-3" />
                      <span>{locale === 'km' ? 'ប្តូររូបថត' : 'Change Photo'}</span>
                    </button>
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
