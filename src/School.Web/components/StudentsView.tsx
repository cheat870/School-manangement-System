'use client';

import React, { useEffect, useState, useRef } from 'react';
import { useLanguage } from '@/context/LanguageContext';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import { Student, SchoolClass, Teacher } from '@/lib/types';
import { getHomeroomClassesForUser, isStudentInClasses } from '@/lib/imageUtils';
import { formatStudentCode } from '@/lib/studentUtils';
import StudentPromotionModal from './StudentPromotionModal';
import StudentExcelImportModal from './StudentExcelImportModal';
import {
  CAMBODIA_PROVINCES,
  COMMON_VILLAGES,
  getDistrictsForProvince,
  getCommunesForDistrict,
  parseCambodiaAddress
} from '@/lib/cambodiaAddresses';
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
  Trash2,
  Edit2,
  AlertCircle,
  FileSpreadsheet
} from 'lucide-react';

export default function StudentsView() {
  const { t, locale } = useLanguage();
  const { user } = useAuth();
  const canManageStudents = user?.role !== 'Teacher';
  const canDeleteAllStudents = user?.role === 'SuperAdmin' || user?.role === 'SchoolAdmin';
  const [students, setStudents] = useState<Student[]>([]);
  const [totalStudentCount, setTotalStudentCount] = useState<number>(0);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [selectedHomeroomClassId, setSelectedHomeroomClassId] = useState<number>(0);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingAll, setDeletingAll] = useState(false);
  const [showDeleteAllModal, setShowDeleteAllModal] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [levelFilter, setLevelFilter] = useState<'ALL' | 'LOWER_SEC' | 'UPPER_SEC' | 'GRADE_12_SC' | 'GRADE_12_SOC' | 'GRADUATED'>('ALL');
  const [showPromotionModal, setShowPromotionModal] = useState(false);
  const [showExcelImportModal, setShowExcelImportModal] = useState(false);

  // File upload refs
  const addFileInputRef = useRef<HTMLInputElement>(null);
  const editFileInputRef = useRef<HTMLInputElement>(null);
  const [uploadSuccessToast, setUploadSuccessToast] = useState('');
  const [errorToast, setErrorToast] = useState('');

  // Sample avatar presets
  const avatarPresets = [
    { label: 'Male 1', url: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&q=80&w=256' },
    { label: 'Female 1', url: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=256' },
    { label: 'Male 2', url: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=256' },
    { label: 'Female 2', url: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&q=80&w=256' }
  ];

  const defaultAddressDetails = {
    province: 'រាជធានីភ្នំពេញ',
    district: 'ខណ្ឌដូនពេញ',
    commune: 'សង្កាត់ជ័យជំនះ',
    village: 'ភូមិ១',
    houseStreet: ''
  };

  // New / Edit Student Form State
  const [formData, setFormData] = useState({
    khmerName: '',
    englishName: '',
    gender: 'Male' as 'Male' | 'Female',
    dateOfBirth: '2008-01-01',
    phone: '',
    address: 'ភូមិ១ សង្កាត់ជ័យជំនះ ខណ្ឌដូនពេញ រាជធានីភ្នំពេញ',
    guardianName: '',
    guardianPhone: '',
    guardianRelationship: 'ឪពុក (Father)',
    cohortName: '12Sc-A',
    photoUrl: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&q=80&w=256',
    classId: 1
  });

  // Cambodian administrative address components: ភូមិ, ឃុំ/សង្កាត់, ស្រុក/ខណ្ឌ, រាជធានី/ខេត្ត
  const [addressDetails, setAddressDetails] = useState(defaultAddressDetails);
  const [customDistrict, setCustomDistrict] = useState(false);
  const [customCommune, setCustomCommune] = useState(false);
  const [customVillage, setCustomVillage] = useState(false);

  const showError = (msg: string) => {
    setErrorToast(msg);
    setTimeout(() => setErrorToast(''), 5000);
  };

  const composeAddress = (next: typeof addressDetails) => {
    const parts = [
      next.houseStreet?.trim(),
      next.village?.trim() ? (next.village.trim().startsWith('ភូមិ') ? next.village.trim() : `ភូមិ${next.village.trim()}`) : '',
      next.commune?.trim() ? (next.commune.trim().startsWith('សង្កាត់') || next.commune.trim().startsWith('ឃុំ') ? next.commune.trim() : `សង្កាត់${next.commune.trim()}`) : '',
      next.district?.trim() ? (next.district.trim().startsWith('ខណ្ឌ') || next.district.trim().startsWith('ស្រុក') || next.district.trim().startsWith('ក្រុង') ? next.district.trim() : `ស្រុក${next.district.trim()}`) : '',
      next.province?.trim()
    ].filter(Boolean);
    return parts.join(' ');
  };

  const handleAddressChange = (field: 'province' | 'district' | 'commune' | 'village' | 'houseStreet', value: string) => {
    const next = { ...addressDetails, [field]: value };

    // Auto adapt sub-levels when province or district changes
    if (field === 'province') {
      const newDistricts = getDistrictsForProvince(value);
      if (!customDistrict && newDistricts.length > 0) {
        next.district = newDistricts[0];
        const newCommunes = getCommunesForDistrict(value, newDistricts[0]);
        if (!customCommune && newCommunes.length > 0) {
          next.commune = newCommunes[0];
        }
      }
    } else if (field === 'district') {
      const newCommunes = getCommunesForDistrict(next.province, value);
      if (!customCommune && newCommunes.length > 0) {
        next.commune = newCommunes[0];
      }
    }

    setAddressDetails(next);
    setFormData(prev => ({
      ...prev,
      address: composeAddress(next)
    }));
  };

  const loadClasses = async () => {
    const cached = api.cached.getClasses();
    if (cached?.success && cached.data && cached.data.length > 0) {
      const classList = cached.data;
      setClasses(classList);
      setFormData(prev => {
        if (classList.some(c => c.id === prev.classId)) return prev;
        return { ...prev, classId: classList[0].id, cohortName: classList[0].name };
      });
    }
    const res = await api.getClasses();
    if (res.success && res.data && res.data.length > 0) {
      const classList = res.data;
      setClasses(classList);
      setFormData(prev => {
        if (classList.some(c => c.id === prev.classId)) return prev;
        return { ...prev, classId: classList[0].id, cohortName: classList[0].name };
      });
    }
    if (user?.role === 'Teacher') {
      const cTch = api.cached.getTeachers();
      if (cTch?.success && cTch.data) setTeachers(cTch.data);
      const tRes = await api.getTeachers();
      if (tRes.success && tRes.data) setTeachers(tRes.data);
    }
  };

  const loadStudents = async () => {
    const cached = api.cached.getStudents(search);
    if (cached?.success && cached.data) {
      setStudents(cached.data.items);
      setTotalStudentCount(cached.data.totalCount ?? cached.data.items.length);
      setLoading(false);
    } else if (students.length === 0) {
      setLoading(true);
    }
    const res = await api.getStudents(search);
    if (res.success && res.data) {
      setStudents(res.data.items);
      setTotalStudentCount(res.data.totalCount ?? res.data.items.length);
    } else if (!cached?.data) {
      showError(res.message || 'មិនអាចទាញយកបញ្ជីសិស្សពីមូលដ្ឋានទិន្នន័យ (Failed to load students from DB)');
    }
    setLoading(false);
  };

  useEffect(() => {
    loadClasses();
  }, []);

  useEffect(() => {
    // Filter cached student list immediately, debounce remote search queries
    const cached = api.cached.getStudents(search);
    if (cached?.success && cached.data) {
      setStudents(cached.data.items);
      setLoading(false);
    }
    if (!search) {
      loadStudents();
      return;
    }
    const timer = setTimeout(() => {
      loadStudents();
    }, 220);
    return () => clearTimeout(timer);
  }, [search]);

  const resetForm = () => {
    const defaultClass = classes[0];
    setEditingStudent(null);
    setAddressDetails(defaultAddressDetails);
    setCustomDistrict(false);
    setCustomCommune(false);
    setCustomVillage(false);
    setFormData({
      khmerName: '',
      englishName: '',
      gender: 'Male',
      dateOfBirth: '2008-01-01',
      phone: '',
      address: 'ភូមិ១ សង្កាត់ជ័យជំនះ ខណ្ឌដូនពេញ រាជធានីភ្នំពេញ',
      guardianName: '',
      guardianPhone: '',
      guardianRelationship: 'ឪពុក (Father)',
      cohortName: defaultClass?.name || '12Sc-A',
      photoUrl: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&q=80&w=256',
      classId: defaultClass?.id || 1
    });
  };

  const openAddModal = () => {
    resetForm();
    setIsAddModalOpen(true);
  };

  const openEditModal = (student: Student) => {
    const matchedClass =
      classes.find(c => c.id === student.currentClassId) ||
      classes.find(c => c.name === student.currentClassName) ||
      classes[0];
    setEditingStudent(student);

    const parsedAddr = parseCambodiaAddress(student.address || '');
    setAddressDetails(parsedAddr);
    const availDistricts = getDistrictsForProvince(parsedAddr.province);
    setCustomDistrict(!availDistricts.includes(parsedAddr.district));
    const availCommunes = getCommunesForDistrict(parsedAddr.province, parsedAddr.district);
    setCustomCommune(!availCommunes.includes(parsedAddr.commune));
    setCustomVillage(!COMMON_VILLAGES.includes(parsedAddr.village));

    setFormData({
      khmerName: student.khmerName,
      englishName: student.englishName || '',
      gender: (student.gender === 'Female' ? 'Female' : 'Male'),
      dateOfBirth: student.dateOfBirth ? student.dateOfBirth.slice(0, 10) : '2008-01-01',
      phone: student.phone || '',
      address: student.address || 'ភូមិ១ សង្កាត់ជ័យជំនះ ខណ្ឌដូនពេញ រាជធានីភ្នំពេញ',
      guardianName: student.guardianName || '',
      guardianPhone: student.guardianPhone || '',
      guardianRelationship: student.guardianRelationship || 'ឪពុក (Father)',
      cohortName: matchedClass?.name || student.currentClassName || '12Sc-A',
      photoUrl: student.photoUrl || 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&q=80&w=256',
      classId: matchedClass?.id || student.currentClassId || 1
    });
    setIsAddModalOpen(true);
  };

  // Handle local image file upload in Add/Edit Modal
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
        const res = await api.uploadStudentPhoto(selectedStudent.id, newPhotoUrl);
        if (res.success) {
          const updated = { ...selectedStudent, photoUrl: newPhotoUrl };
          setSelectedStudent(updated);
          setStudents(prev => prev.map(s => s.id === selectedStudent.id ? updated : s));
          setUploadSuccessToast('រូបថតសិស្សត្រូវបានរក្សាទុកក្នុងមូលដ្ឋានទិន្នន័យដោយជោគជ័យ! (Photo saved to DB)');
          setTimeout(() => setUploadSuccessToast(''), 3500);
        } else {
          showError(res.message || 'មិនអាចរក្សាទុករូបថតសិស្សទៅក្នុងមូលដ្ឋានទិន្នន័យ (Failed to save photo)');
        }
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.khmerName.trim()) return;

    setSaving(true);
    const chosenClass = classes.find(c => c.id === Number(formData.classId));
    const payload = {
      ...formData,
      classId: chosenClass ? chosenClass.id : (formData.classId || null),
      currentClassName: chosenClass?.name || formData.cohortName
    };

    const res = editingStudent
      ? await api.updateStudent(editingStudent.id, payload)
      : await api.createStudent(payload);

    setSaving(false);

    if (!res.success) {
      showError(res.message || 'មិនអាចរក្សាទុកទិន្នន័យសិស្សទៅក្នុងមូលដ្ឋានទិន្នន័យ (Failed to save student to DB)');
      return;
    }

    setIsAddModalOpen(false);
    setUploadSuccessToast(
      editingStudent
        ? (locale === 'km' ? 'បានកែប្រែ និងរក្សាទុកទិន្នន័យសិស្សក្នុងមូលដ្ឋានទិន្នន័យ! (Updated in DB)' : 'Student updated in database!')
        : (locale === 'km' ? 'បានចុះឈ្មោះ និងរក្សាទុកសិស្សថ្មីក្នុងមូលដ្ឋានទិន្នន័យ! (Saved to DB)' : 'Student enrolled & saved to database!')
    );
    setTimeout(() => setUploadSuccessToast(''), 3500);
    resetForm();
    await loadStudents();
  };

  const handleDeleteStudent = async (student: Student) => {
    const confirmMsg = locale === 'km'
      ? `តើអ្នកពិតជាចង់ដកឈ្មោះសិស្ស ${student.khmerName} (${formatStudentCode(student.admissionNumber)}) ចេញមែនទេ?`
      : `Remove student ${student.englishName || student.khmerName} (${formatStudentCode(student.admissionNumber)})?`;
    if (!window.confirm(confirmMsg)) return;

    const res = await api.deleteStudent(student.id);
    if (res.success) {
      setUploadSuccessToast(locale === 'km' ? 'បានលុបទិន្នន័យសិស្សចេញពីបញ្ជីសកម្ម!' : 'Student deactivated in database!');
      setTimeout(() => setUploadSuccessToast(''), 3500);
      await loadStudents();
    } else {
      showError(res.message || 'Failed to delete student');
    }
  };

  const handleConfirmDeleteAllStudents = async () => {
    setDeletingAll(true);
    let fallbackIds = students.map((s) => s.id);
    if (search.trim()) {
      const allRes = await api.getStudents('');
      if (allRes.success && allRes.data) {
        fallbackIds = allRes.data.items.map((s) => s.id);
      }
    }

    const res = await api.deleteAllStudents(fallbackIds);
    setDeletingAll(false);
    setShowDeleteAllModal(false);

    if (res.success) {
      setStudents([]);
      setTotalStudentCount(0);
      setUploadSuccessToast(
        res.message ||
          (locale === 'km'
            ? `បានលុបសិស្សទាំងអស់ (${res.data ?? 0} នាក់) ចេញពីប្រព័ន្ធដោយជោគជ័យ!`
            : `Deleted all ${res.data ?? 0} student(s) successfully!`)
      );
      setTimeout(() => setUploadSuccessToast(''), 4500);
      await loadStudents();
    } else {
      showError(res.error?.message || res.message || 'មិនអាចលុបសិស្សទាំងអស់បានទេ');
    }
  };

  const homeroomClasses = getHomeroomClassesForUser(classes, user, teachers);
  const isHomeroomScoped = user?.role === 'Teacher' && homeroomClasses.length > 0;
  const activeHomeroomScopeClasses =
    selectedHomeroomClassId > 0 && homeroomClasses.some((c) => c.id === selectedHomeroomClassId)
      ? homeroomClasses.filter((c) => c.id === selectedHomeroomClassId)
      : homeroomClasses;

  const filteredStudents = students.filter(student => {
    if (isHomeroomScoped) {
      return isStudentInClasses(student, activeHomeroomScopeClasses);
    }
    if (levelFilter === 'GRADUATED') {
      return student.status === 'Graduated';
    }
    const label = `${student.currentClassName || ''} ${student.currentGradeLevel || ''}`;
    if (levelFilter === 'LOWER_SEC') {
      return (
        label.includes('អនុវិទ្យាល័យ') ||
        label.includes('Lower Secondary') ||
        label.includes('ថ្នាក់ទី៧') ||
        label.includes('ថ្នាក់ទី៨') ||
        label.includes('ថ្នាក់ទី៩') ||
        /\b[789][A-Z]?/i.test(label)
      );
    }
    if (levelFilter === 'UPPER_SEC') {
      return (
        label.includes('Upper Secondary') ||
        label.includes('ថ្នាក់ទី១០') ||
        label.includes('ថ្នាក់ទី១១') ||
        label.includes('ថ្នាក់ទី១២') ||
        /\b1[012](Sc|Soc)?/i.test(label)
      );
    }
    if (levelFilter === 'GRADE_12_SC') {
      return label.includes('12Sc') || (label.includes('១២') && (label.includes('វិទ្យាសាស្ត្រ') || label.includes('Science')));
    }
    if (levelFilter === 'GRADE_12_SOC') {
      return label.includes('12Soc') || (label.includes('១២') && (label.includes('សង្គម') || label.includes('Social')));
    }
    return true;
  });

  const lowerSecondaryClasses = classes.filter(c =>
    c.gradeLevel.includes('៧') || c.gradeLevel.includes('៨') || c.gradeLevel.includes('៩') ||
    c.gradeLevel.includes('7') || c.gradeLevel.includes('8') || c.gradeLevel.includes('9') ||
    /^[789]/i.test(c.name)
  );
  const upperSecondaryClasses = classes.filter(c => !lowerSecondaryClasses.some(l => l.id === c.id));

  return (
    <div className="space-y-4">
      {/* Top Action Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder={locale === 'km' ? 'ស្វែងរកតាមឈ្មោះ ឬអត្តលេខសិស្ស...' : 'Search student by name or ID...'}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-10 pr-4 text-xs sm:text-sm text-slate-800 placeholder-slate-400 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          />
        </div>

        {canManageStudents && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowExcelImportModal(true)}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-800 shadow-xs hover:bg-emerald-100 transition-all active:scale-95"
            >
              <FileSpreadsheet className="h-4 w-4 text-emerald-700" />
              <span>{locale === 'km' ? 'បន្ថែមពី Excel' : 'Import Excel'}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowPromotionModal(true)}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-indigo-300 bg-indigo-50 px-3.5 py-2 text-xs font-bold text-indigo-800 shadow-xs hover:bg-indigo-100 transition-all active:scale-95"
            >
              <GraduationCap className="h-4 w-4 text-indigo-700" />
              <span>{locale === 'km' ? 'តម្លើងថ្នាក់ប្រចាំឆ្នាំ' : 'Promote'}</span>
            </button>
            <button
              onClick={openAddModal}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow-md shadow-blue-600/20 hover:bg-blue-700 transition-all active:scale-95"
            >
              <Plus className="h-4 w-4" />
              <span>{locale === 'km' ? 'ចុះឈ្មោះសិស្សថ្មី' : 'Enroll Student'}</span>
            </button>
            {canDeleteAllStudents && (
              <button
                type="button"
                disabled={deletingAll || (students.length === 0 && totalStudentCount === 0)}
                onClick={() => setShowDeleteAllModal(true)}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-700 shadow-xs hover:bg-rose-100 transition-all active:scale-95 disabled:opacity-45 disabled:cursor-not-allowed"
                title={locale === 'km' ? 'លុបសិស្សទាំងអស់ចេញពីប្រព័ន្ធ' : 'Delete all students'}
              >
                <Trash2 className="h-4 w-4 text-rose-600" />
                <span>{locale === 'km' ? 'លុបសិស្សទាំងអស់' : 'Delete All'}</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Secondary Level Filter Tabs (or Homeroom Class Scope for Homeroom Teachers) */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
        {isHomeroomScoped ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-blue-50 px-3 py-1 text-xs font-bold text-blue-800 border border-blue-200">
              <span>
                {locale === 'km'
                  ? `🏠 គ្រូបន្ទុកថ្នាក់៖ ${homeroomClasses.map((c) => c.name).join(', ')}`
                  : `🏠 Homeroom Class: ${homeroomClasses.map((c) => c.name).join(', ')}`}
              </span>
            </span>
            {homeroomClasses.length > 1 && (
              <>
                <button
                  onClick={() => setSelectedHomeroomClassId(0)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-bold transition-all ${
                    selectedHomeroomClassId === 0
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {locale === 'km' ? 'ថ្នាក់បន្ទុកទាំងអស់' : 'All My Classes'}
                </button>
                {homeroomClasses.map((cls) => (
                  <button
                    key={cls.id}
                    onClick={() => setSelectedHomeroomClassId(cls.id)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-bold transition-all ${
                      selectedHomeroomClassId === cls.id
                        ? 'bg-blue-600 text-white shadow-sm'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {cls.name}
                  </button>
                ))}
              </>
            )}
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              onClick={() => setLevelFilter('ALL')}
              className={`rounded-lg px-3 py-1 text-xs font-bold transition-all ${
                levelFilter === 'ALL'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {locale === 'km' ? 'ទាំងអស់ (៧-១២)' : 'All (7-12)'}
            </button>
            <button
              onClick={() => setLevelFilter('LOWER_SEC')}
              className={`rounded-lg px-3 py-1 text-xs font-bold transition-all ${
                levelFilter === 'LOWER_SEC'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {locale === 'km' ? '🏫 អនុវិទ្យាល័យ (៧-៩)' : '🏫 Lower Sec (7-9)'}
            </button>
            <button
              onClick={() => setLevelFilter('UPPER_SEC')}
              className={`rounded-lg px-3 py-1 text-xs font-bold transition-all ${
                levelFilter === 'UPPER_SEC'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {locale === 'km' ? '🎓 វិទ្យាល័យ (១០-១២)' : '🎓 Upper Sec (10-12)'}
            </button>
            <button
              onClick={() => setLevelFilter('GRADE_12_SC')}
              className={`rounded-lg px-3 py-1 text-xs font-bold transition-all ${
                levelFilter === 'GRADE_12_SC'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
              }`}
            >
              {locale === 'km' ? '🔬 ទី១២ វិទ្យាសាស្ត្រ' : '🔬 G12 Science'}
            </button>
            <button
              onClick={() => setLevelFilter('GRADE_12_SOC')}
              className={`rounded-lg px-3 py-1 text-xs font-bold transition-all ${
                levelFilter === 'GRADE_12_SOC'
                  ? 'bg-amber-600 text-white shadow-sm'
                  : 'bg-amber-50 text-amber-800 hover:bg-amber-100'
              }`}
            >
              {locale === 'km' ? '📚 ទី១២ សង្គម' : '📚 G12 Social'}
            </button>
            <button
              onClick={() => setLevelFilter('GRADUATED')}
              className={`rounded-lg px-3 py-1 text-xs font-bold transition-all ${
                levelFilter === 'GRADUATED'
                  ? 'bg-purple-600 text-white shadow-sm'
                  : 'bg-purple-50 text-purple-800 hover:bg-purple-100'
              }`}
            >
              {locale === 'km' ? '🎓 បញ្ចប់ការសិក្សា' : '🎓 Graduated'}
            </button>
          </div>
        )}
        <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-600">
          {locale === 'km' ? `សរុប ${filteredStudents.length} នាក់` : `${filteredStudents.length} students`}
        </span>
      </div>

      {uploadSuccessToast && (
        <div className="flex items-center gap-2 rounded-2xl bg-emerald-50 border border-emerald-200 p-4 text-sm font-bold text-emerald-800 animate-fade-in">
          <CheckCircle2 className="h-5 w-5 text-emerald-600" />
          <span>{uploadSuccessToast}</span>
        </div>
      )}

      {errorToast && (
        <div className="flex items-center gap-2 rounded-2xl bg-rose-50 border border-rose-200 p-4 text-sm font-bold text-rose-800 animate-fade-in">
          <AlertCircle className="h-5 w-5 text-rose-600" />
          <span>{errorToast}</span>
        </div>
      )}

      {/* Compact Students Data Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-600">
            <thead className="border-b border-slate-200 bg-slate-50/90 text-[11px] font-bold text-slate-500">
              <tr>
                <th className="px-3 py-2.5 whitespace-nowrap">{locale === 'km' ? 'អត្តលេខ' : 'ID'}</th>
                <th className="px-3 py-2.5 whitespace-nowrap">{locale === 'km' ? 'សិស្សានុសិស្ស' : 'Student'}</th>
                <th className="px-2.5 py-2.5 whitespace-nowrap text-center">{locale === 'km' ? 'ភេទ' : 'Gender'}</th>
                <th className="px-3 py-2.5 whitespace-nowrap">{locale === 'km' ? 'ថ្នាក់រៀន' : 'Class'}</th>
                <th className="px-2.5 py-2.5 whitespace-nowrap">{locale === 'km' ? 'ទូរស័ព្ទ' : 'Phone'}</th>
                <th className="px-2.5 py-2.5 whitespace-nowrap text-center">{locale === 'km' ? 'ស្ថានភាព' : 'Status'}</th>
                <th className="px-3 py-2.5 whitespace-nowrap text-right">{locale === 'km' ? 'សកម្មភាព' : 'Actions'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-400">
                    Loading student records...
                  </td>
                </tr>
              ) : filteredStudents.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-400">
                    {locale === 'km' ? 'មិនមានសិស្សក្នុងកម្រិតនេះទេ។' : 'No students found in this level.'}
                  </td>
                </tr>
              ) : (
                filteredStudents.map((student) => (
                  <tr key={student.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-3 py-2 font-mono font-bold text-blue-600 text-[11px] whitespace-nowrap">
                      {formatStudentCode(student.admissionNumber)}
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-2.5">
                        {student.photoUrl ? (
                          <img
                            src={student.photoUrl}
                            alt={student.englishName || student.khmerName}
                            className="h-8 w-8 rounded-lg object-cover ring-1 ring-slate-200 shrink-0"
                          />
                        ) : (
                          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-tr from-blue-700 to-indigo-600 text-white font-black text-xs shrink-0">
                            {student.khmerName.charAt(0)}
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="font-bold text-[13px] text-slate-900 leading-tight whitespace-nowrap">
                            {student.khmerName}
                          </div>
                          {student.englishName && (
                            <div className="text-[11px] text-slate-400 font-medium truncate max-w-[165px]">
                              {student.englishName}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-2.5 py-2 text-center whitespace-nowrap">
                      <span className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-bold ${
                        student.gender === 'Female' ? 'bg-pink-50 text-pink-700' : 'bg-blue-50 text-blue-700'
                      }`}>
                        {locale === 'km' ? (student.gender === 'Female' ? 'ស្រី' : 'ប្រុស') : student.gender}
                      </span>
                    </td>
                    <td className="px-3 py-2" title={student.currentGradeLevel || ''}>
                      <span className="inline-block rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-800 whitespace-nowrap">
                        {student.currentClassName || '—'}
                      </span>
                      {student.currentGradeLevel && (
                        <div className="text-[10px] text-slate-400 truncate max-w-[140px] mt-0.5">
                          {student.currentGradeLevel}
                        </div>
                      )}
                    </td>
                    <td className="px-2.5 py-2 text-slate-600 font-mono text-[11px] whitespace-nowrap">
                      {student.phone || '—'}
                    </td>
                    <td className="px-2.5 py-2 text-center whitespace-nowrap">
                      {student.status === 'Graduated' ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-purple-50 px-2 py-0.5 text-[11px] font-bold text-purple-700 border border-purple-200">
                          🎓 {locale === 'km' ? 'បញ្ចប់សិក្សា' : 'Graduated'}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                          {student.status}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => setSelectedStudent(student)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-50 transition-all"
                          title={t.view}
                        >
                          <Eye className="h-3.5 w-3.5 text-blue-600" />
                          <span>{locale === 'km' ? 'មើល' : 'View'}</span>
                        </button>
                        {canManageStudents && (
                          <>
                            <button
                              onClick={() => openEditModal(student)}
                              className="inline-flex items-center justify-center rounded-lg border border-blue-200 bg-blue-50/70 p-1.5 text-blue-700 hover:bg-blue-100 transition-all"
                              title={locale === 'km' ? 'កែប្រែ' : 'Edit'}
                            >
                              <Edit2 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              onClick={() => handleDeleteStudent(student)}
                              className="inline-flex items-center justify-center rounded-lg border border-rose-200 bg-rose-50/70 p-1.5 text-rose-700 hover:bg-rose-100 transition-all"
                              title={locale === 'km' ? 'លុប' : 'Delete'}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ADD / EDIT STUDENT MODAL (WITH PHOTO UPLOAD) */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm overflow-y-auto">
          <div className="relative w-full max-w-xl rounded-3xl bg-white p-6 sm:p-8 shadow-2xl my-8">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-100">
              <h3 className="text-lg font-bold text-slate-900">
                {editingStudent
                  ? (locale === 'km' ? 'កែប្រែព័ត៌មានសិស្ស (Edit Student Record)' : 'Edit Student Record')
                  : (locale === 'km' ? 'ចុះឈ្មោះសិស្សថ្មី (Enroll Secondary Student)' : 'Enroll New Secondary Student')}
              </h3>
              <div className="flex items-center gap-2">
                {!editingStudent && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsAddModalOpen(false);
                      setShowExcelImportModal(true);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800 hover:bg-emerald-100 transition-all"
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5" />
                    <span>{locale === 'km' ? 'បញ្ចូលតាម File Excel' : 'Import Excel'}</span>
                  </button>
                )}
                <button
                  onClick={() => {
                    setIsAddModalOpen(false);
                    setEditingStudent(null);
                  }}
                  className="rounded-xl p-1 text-slate-400 hover:bg-slate-100"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <form onSubmit={handleSaveStudent} className="mt-4 space-y-4">
              {/* Photo Upload Area */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-2">
                  {locale === 'km' ? 'រូបថតសិស្ស (Student Photo)' : 'Student Portrait Photo'}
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

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  {locale === 'km' ? 'ថ្នាក់ និងកម្រិតសិក្សា (Class & Grade)' : 'Class & Grade Level'}
                </label>
                <select
                  value={formData.classId}
                  onChange={(e) => {
                    const selectedId = Number(e.target.value);
                    const matched = classes.find(c => c.id === selectedId);
                    setFormData({
                      ...formData,
                      classId: selectedId,
                      cohortName: matched?.name || formData.cohortName
                    });
                  }}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                >
                  {classes.length > 0 ? (
                    <>
                      {lowerSecondaryClasses.length > 0 && (
                        <optgroup label={locale === 'km' ? 'អនុវិទ្យាល័យ (ថ្នាក់ទី ៧-៩)' : 'Lower Secondary (Grades 7-9)'}>
                          {lowerSecondaryClasses.map(c => (
                            <option key={c.id} value={c.id}>
                              {c.name} — {c.gradeLevel}
                            </option>
                          ))}
                        </optgroup>
                      )}
                      {upperSecondaryClasses.length > 0 && (
                        <optgroup label={locale === 'km' ? 'វិទ្យាល័យ (ថ្នាក់ទី ១០-១២)' : 'Upper Secondary (Grades 10-12)'}>
                          {upperSecondaryClasses.map(c => (
                            <option key={c.id} value={c.id}>
                              {c.name} — {c.gradeLevel}
                            </option>
                          ))}
                        </optgroup>
                      )}
                    </>
                  ) : (
                    <option value={formData.classId}>
                      {formData.cohortName || (locale === 'km' ? 'កំពុងទាញយកថ្នាក់រៀន...' : 'Loading classes...')}
                    </option>
                  )}
                </select>
              </div>

              {/* Cambodian Administrative Address Block: ភូមិ ឃុំ/សង្កាត់ ស្រុក/ខណ្ឌ រាជធានី/ខេត្ត */}
              <div className="rounded-2xl border border-blue-100 bg-slate-50/70 p-4 space-y-3">
                <div className="flex items-center justify-between pb-1 border-b border-slate-200/60">
                  <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-blue-600" />
                    <span>{locale === 'km' ? 'អាសយដ្ឋានបច្ចុប្បន្ន (ភូមិ ឃុំ/សង្កាត់ ស្រុក/ខណ្ឌ រាជធានី/ខេត្ត)' : 'Residential Address (Village, Commune, District, Province)'}</span>
                  </span>
                  <span className="text-[10px] font-bold text-blue-700 bg-blue-100/70 px-2 py-0.5 rounded-full">
                    រដ្ឋបាលកម្ពុជា
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {/* រាជធានី / ខេត្ត (Province / Capital) */}
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      {locale === 'km' ? 'រាជធានី / ខេត្ត' : 'Capital / Province'} <span className="text-red-500">*</span>
                    </label>
                    <select
                      value={addressDetails.province}
                      onChange={(e) => handleAddressChange('province', e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold focus:border-blue-500 focus:outline-none"
                    >
                      {CAMBODIA_PROVINCES.map((p) => (
                        <option key={p.nameKm} value={p.nameKm}>
                          {p.nameKm} ({p.nameEn})
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* ខណ្ឌ / ស្រុក (District / Khan) */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] font-bold text-slate-600">
                        {locale === 'km' ? 'ខណ្ឌ / ស្រុក' : 'District / Khan'} <span className="text-red-500">*</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => setCustomDistrict(!customDistrict)}
                        className="text-[10px] font-bold text-blue-600 hover:text-blue-800 transition-colors"
                      >
                        {customDistrict
                          ? (locale === 'km' ? '📋 ជ្រើស Option' : '📋 Select Option')
                          : (locale === 'km' ? '✍️ វាយដោយខ្លួនឯង' : '✍️ Custom Type')}
                      </button>
                    </div>

                    {!customDistrict ? (
                      <select
                        value={getDistrictsForProvince(addressDetails.province).includes(addressDetails.district) ? addressDetails.district : '__custom__'}
                        onChange={(e) => {
                          if (e.target.value === '__custom__') {
                            setCustomDistrict(true);
                          } else {
                            handleAddressChange('district', e.target.value);
                          }
                        }}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold focus:border-blue-500 focus:outline-none"
                      >
                        <option value="">-- {locale === 'km' ? 'ជ្រើសរើសខណ្ឌ/ស្រុក' : 'Select District'} --</option>
                        {getDistrictsForProvince(addressDetails.province).map((d) => (
                          <option key={d} value={d}>{d}</option>
                        ))}
                        <option value="__custom__">✍️ {locale === 'km' ? 'ផ្សេងៗ (វាយបញ្ចូលដោយខ្លួនឯង...)' : 'Other (Type Custom)...'}</option>
                      </select>
                    ) : (
                      <div className="relative">
                        <input
                          type="text"
                          list="district-datalist"
                          placeholder={locale === 'km' ? 'ឧ. ខណ្ឌដូនពេញ, ស្រុកកៀនស្វាយ...' : 'e.g. Doun Penh...'}
                          value={addressDetails.district}
                          onChange={(e) => handleAddressChange('district', e.target.value)}
                          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs focus:border-blue-500 focus:outline-none"
                        />
                        <datalist id="district-datalist">
                          {getDistrictsForProvince(addressDetails.province).map((d) => (
                            <option key={d} value={d} />
                          ))}
                        </datalist>
                      </div>
                    )}
                  </div>

                  {/* សង្កាត់ / ឃុំ (Commune / Sangkat) */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] font-bold text-slate-600">
                        {locale === 'km' ? 'សង្កាត់ / ឃុំ' : 'Commune / Sangkat'} <span className="text-red-500">*</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => setCustomCommune(!customCommune)}
                        className="text-[10px] font-bold text-blue-600 hover:text-blue-800 transition-colors"
                      >
                        {customCommune
                          ? (locale === 'km' ? '📋 ជ្រើស Option' : '📋 Select Option')
                          : (locale === 'km' ? '✍️ វាយដោយខ្លួនឯង' : '✍️ Custom Type')}
                      </button>
                    </div>

                    {!customCommune ? (
                      <select
                        value={getCommunesForDistrict(addressDetails.province, addressDetails.district).includes(addressDetails.commune) ? addressDetails.commune : '__custom__'}
                        onChange={(e) => {
                          if (e.target.value === '__custom__') {
                            setCustomCommune(true);
                          } else {
                            handleAddressChange('commune', e.target.value);
                          }
                        }}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold focus:border-blue-500 focus:outline-none"
                      >
                        <option value="">-- {locale === 'km' ? 'ជ្រើសរើសសង្កាត់/ឃុំ' : 'Select Commune'} --</option>
                        {getCommunesForDistrict(addressDetails.province, addressDetails.district).map((c) => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                        <option value="__custom__">✍️ {locale === 'km' ? 'ផ្សេងៗ (វាយបញ្ចូលដោយខ្លួនឯង...)' : 'Other (Type Custom)...'}</option>
                      </select>
                    ) : (
                      <div className="relative">
                        <input
                          type="text"
                          list="commune-datalist"
                          placeholder={locale === 'km' ? 'ឧ. សង្កាត់ជ័យជំនះ, ឃុំគគីរ...' : 'e.g. Chey Chumneah...'}
                          value={addressDetails.commune}
                          onChange={(e) => handleAddressChange('commune', e.target.value)}
                          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs focus:border-blue-500 focus:outline-none"
                        />
                        <datalist id="commune-datalist">
                          {getCommunesForDistrict(addressDetails.province, addressDetails.district).map((c) => (
                            <option key={c} value={c} />
                          ))}
                        </datalist>
                      </div>
                    )}
                  </div>

                  {/* ភូមិ (Village / Phum) */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] font-bold text-slate-600">
                        {locale === 'km' ? 'ភូមិ' : 'Village (Phum)'} <span className="text-red-500">*</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => setCustomVillage(!customVillage)}
                        className="text-[10px] font-bold text-blue-600 hover:text-blue-800 transition-colors"
                      >
                        {customVillage
                          ? (locale === 'km' ? '📋 ជ្រើស Option' : '📋 Select Option')
                          : (locale === 'km' ? '✍️ វាយដោយខ្លួនឯង' : '✍️ Custom Type')}
                      </button>
                    </div>

                    {!customVillage ? (
                      <select
                        value={COMMON_VILLAGES.includes(addressDetails.village) ? addressDetails.village : '__custom__'}
                        onChange={(e) => {
                          if (e.target.value === '__custom__') {
                            setCustomVillage(true);
                          } else {
                            handleAddressChange('village', e.target.value);
                          }
                        }}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold focus:border-blue-500 focus:outline-none"
                      >
                        <option value="">-- {locale === 'km' ? 'ជ្រើសរើសភូមិ' : 'Select Village'} --</option>
                        {COMMON_VILLAGES.map((v) => (
                          <option key={v} value={v}>{v}</option>
                        ))}
                        <option value="__custom__">✍️ {locale === 'km' ? 'ផ្សេងៗ (វាយបញ្ចូលដោយខ្លួនឯង...)' : 'Other (Type Custom)...'}</option>
                      </select>
                    ) : (
                      <div className="relative">
                        <input
                          type="text"
                          list="village-datalist"
                          placeholder={locale === 'km' ? 'ឧ. ភូមិ១, ភូមិព្រែក...' : 'e.g. Phum 1...'}
                          value={addressDetails.village}
                          onChange={(e) => handleAddressChange('village', e.target.value)}
                          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs focus:border-blue-500 focus:outline-none"
                        />
                        <datalist id="village-datalist">
                          {COMMON_VILLAGES.map((v) => (
                            <option key={v} value={v} />
                          ))}
                        </datalist>
                      </div>
                    )}
                  </div>
                </div>

                {/* ផ្ទះលេខ និងផ្លូវ (House No. & Street - Optional) */}
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    {locale === 'km' ? 'ផ្ទះលេខ និងផ្លូវ (ប្រសិនបើមាន)' : 'House No. & Street (Optional)'}
                  </label>
                  <input
                    type="text"
                    placeholder="ឧ. ផ្ទះលេខ 12A ផ្លូវ 184"
                    value={addressDetails.houseStreet}
                    onChange={(e) => handleAddressChange('houseStreet', e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs focus:border-blue-500 focus:outline-none"
                  />
                </div>

                {/* Live Compiled Address Display */}
                <div className="rounded-xl bg-blue-50/80 p-3 border border-blue-200/80 text-xs">
                  <div className="text-[11px] font-semibold text-blue-700 mb-0.5">អាសយដ្ឋានពេញលេញដែលត្រូវបានចងក្រង៖</div>
                  <div className="font-bold text-blue-950">
                    📍 {formData.address || 'សូមបញ្ចូលព័ត៌មានភូមិ ឃុំ ស្រុក ខេត្ត'}
                  </div>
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
                  onClick={() => {
                    setIsAddModalOpen(false);
                    setEditingStudent(null);
                  }}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-blue-600 px-5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-50"
                >
                  {saving ? (locale === 'km' ? 'កំពុងរក្សាទុក...' : 'Saving...') : t.save}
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
                {locale === 'km' ? 'ព័ត៌មានលម្អិតសិស្ស (Student Profile)' : 'Student Profile'}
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
                      {formatStudentCode(selectedStudent.admissionNumber)}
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
                  <span className="text-slate-400 font-medium">{locale === 'km' ? 'ថ្នាក់ / បន្ទប់រៀន' : 'Class'}</span>
                  <div className="mt-1 font-bold text-blue-700">{selectedStudent.currentClassName || '12Sc-A'}</div>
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

              <div className="rounded-2xl border border-blue-100 p-4 text-xs bg-slate-50 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 font-bold flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-blue-600" />
                    <span>{locale === 'km' ? 'អាសយដ្ឋានបច្ចុប្បន្ន (ភូមិ ឃុំ/សង្កាត់ ស្រុក/ខណ្ឌ រាជធានី/ខេត្ត)' : 'Residential Address (Village, Commune, District, Province)'}</span>
                  </span>
                  <span className="text-[10px] font-bold text-blue-700 bg-white px-2 py-0.5 rounded-full border border-blue-200 shadow-xs">
                    រដ្ឋបាលកម្ពុជា
                  </span>
                </div>
                <div className="text-sm font-bold text-slate-900 leading-snug">
                  {selectedStudent.address || 'ភូមិ១ សង្កាត់ជ័យជំនះ ខណ្ឌដូនពេញ រាជធានីភ្នំពេញ'}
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

      <StudentPromotionModal
        isOpen={showPromotionModal}
        onClose={() => setShowPromotionModal(false)}
        initialClassId={classes[0]?.id}
        locale={locale}
        onPromoted={(summary) => {
          setUploadSuccessToast(`បានតម្លើងថ្នាក់សិស្សជោគជ័យ៖ ${summary}`);
          setTimeout(() => setUploadSuccessToast(''), 5000);
          loadClasses();
          loadStudents();
        }}
      />

      <StudentExcelImportModal
        isOpen={showExcelImportModal}
        onClose={() => setShowExcelImportModal(false)}
        classes={classes}
        locale={locale}
        onImported={(summary) => {
          setUploadSuccessToast(summary);
          setTimeout(() => setUploadSuccessToast(''), 5000);
          loadClasses();
          loadStudents();
        }}
      />

      {/* DELETE ALL STUDENTS CONFIRMATION MODAL */}
      {showDeleteAllModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="relative w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl border border-rose-200">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-rose-100 text-rose-600">
                  <AlertCircle className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">
                    {locale === 'km' ? 'បញ្ជាក់ការលុបសិស្សទាំងអស់' : 'Delete All Students'}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {locale === 'km' ? 'សកម្មភាពនេះមិនអាចត្រឡប់ក្រោយបានទេ' : 'This action cannot be undone'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={deletingAll}
                onClick={() => setShowDeleteAllModal(false)}
                className="rounded-xl p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50/80 p-3.5 text-xs text-rose-900 space-y-1.5">
              <p className="font-bold">
                {locale === 'km'
                  ? `តើអ្នកពិតជាចង់លុបសិស្សទាំងអស់ (ប្រមាណ ${Math.max(students.length, totalStudentCount)} នាក់) ចេញពីប្រព័ន្ធមែនទេ?`
                  : `Are you sure you want to delete all ${Math.max(students.length, totalStudentCount)} student(s) from the system?`}
              </p>
              <p className="text-[11px] text-rose-700 leading-relaxed">
                {locale === 'km'
                  ? 'ទិន្នន័យសិស្សទាំងអស់ រួមទាំងការចុះឈ្មោះថ្នាក់ វត្តមាន ពិន្ទុប្រឡង និងវិក្កយបត្រពាក់ព័ន្ធ នឹងត្រូវលុបចេញពីមូលដ្ឋានទិន្នន័យទាំងស្រុង។'
                  : 'All student profiles along with their enrollments, attendance, grades, and billing records will be permanently removed.'}
              </p>
            </div>

            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={deletingAll}
                onClick={() => setShowDeleteAllModal(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
              >
                {locale === 'km' ? 'បោះបង់' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={deletingAll}
                onClick={handleConfirmDeleteAllStudents}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white shadow-md shadow-rose-600/20 hover:bg-rose-700 disabled:opacity-50 active:scale-95 transition-all"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>
                  {deletingAll
                    ? (locale === 'km' ? 'កំពុងលុបសិស្សទាំងអស់...' : 'Deleting all...')
                    : (locale === 'km' ? 'បាទ/ចាស លុបទាំងអស់' : 'Yes, Delete All')}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
