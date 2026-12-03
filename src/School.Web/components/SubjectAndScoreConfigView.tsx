'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useLanguage } from '@/context/LanguageContext';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import { usePersistedTab } from '@/lib/usePersistedTab';
import {
  ClassSubjectScoreRule,
  GradingScaleRule,
  SchoolClass,
  Subject
} from '@/lib/types';
import {
  AlertCircle,
  Award,
  BookOpen,
  CheckCircle2,
  Edit2,
  Plus,
  RotateCcw,
  Save,
  Search,
  SlidersHorizontal,
  Trash2,
  X
} from 'lucide-react';

type ConfigTab = 'subjects' | 'score-rules' | 'grading-scales';
const SUBJECT_CONFIG_TABS: readonly ConfigTab[] = ['subjects', 'score-rules', 'grading-scales'];

export default function SubjectAndScoreConfigView() {
  const { locale } = useLanguage();
  const { user } = useAuth();
  const canEditConfig =
    user?.role === 'SuperAdmin' ||
    user?.role === 'SchoolAdmin' ||
    user?.role === 'Principal';
  const canDeleteSubject = user?.role === 'SuperAdmin' || user?.role === 'SchoolAdmin';

  const [activeTab, setActiveTab] = usePersistedTab<ConfigTab>('sms_subtab_subject_config', SUBJECT_CONFIG_TABS, 'subjects');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [selectedClassId, setSelectedClassId] = useState<number>(0);
  const [classRules, setClassRules] = useState<ClassSubjectScoreRule[]>([]);
  const [rulesLoading, setRulesLoading] = useState(false);
  const [extraSubjectToAdd, setExtraSubjectToAdd] = useState<string>('');
  const [gradingScales, setGradingScales] = useState<GradingScaleRule[]>([]);

  const [subjectSearch, setSubjectSearch] = useState('');
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Subject create / edit modal
  const [isSubjectModalOpen, setIsSubjectModalOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);
  const [subjectForm, setSubjectForm] = useState({
    code: '',
    khmerName: '',
    englishName: '',
    creditHours: 3,
    isActive: true
  });

  const showToast = useCallback((type: 'success' | 'error', text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4000);
  }, []);

  const loadClassRules = useCallback(
    async (clsId: number) => {
      if (!clsId) {
        setClassRules([]);
        return;
      }
      setRulesLoading(true);
      const res = await api.getClassSubjectRules(clsId);
      setRulesLoading(false);
      if (res.success && res.data) {
        setClassRules(res.data);
      } else {
        showToast('error', res.error?.message || 'មិនអាចទាញយកការកំណត់ពិន្ទុថ្នាក់បានទេ');
      }
    },
    [showToast]
  );

  useEffect(() => {
    let active = true;
    const loadInitial = async () => {
      const [subRes, clsRes, scaleRes] = await Promise.all([
        api.getSubjects(),
        api.getClasses(),
        api.getGradingScales()
      ]);
      if (!active) return;

      if (subRes.success && subRes.data) setSubjects(subRes.data);
      if (scaleRes.success && scaleRes.data) setGradingScales(scaleRes.data);
      if (clsRes.success && clsRes.data && clsRes.data.length > 0) {
        setClasses(clsRes.data);
        const firstClassId = clsRes.data[0].id;
        setSelectedClassId(firstClassId);
        const ruleRes = await api.getClassSubjectRules(firstClassId);
        if (active && ruleRes.success && ruleRes.data) {
          setClassRules(ruleRes.data);
        }
      }
      setLoading(false);
    };
    void loadInitial();
    return () => {
      active = false;
    };
  }, []);

  const refreshSubjects = async () => {
    const res = await api.getSubjects();
    if (res.success && res.data) {
      setSubjects(res.data);
    }
  };

  const openCreateSubjectModal = () => {
    setEditingSubject(null);
    setSubjectForm({
      code: '',
      khmerName: '',
      englishName: '',
      creditHours: 3,
      isActive: true
    });
    setIsSubjectModalOpen(true);
  };

  const openEditSubjectModal = (subj: Subject) => {
    setEditingSubject(subj);
    setSubjectForm({
      code: subj.code,
      khmerName: subj.khmerName,
      englishName: subj.englishName || '',
      creditHours: subj.creditHours,
      isActive: subj.isActive
    });
    setIsSubjectModalOpen(true);
  };

  const handleSaveSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subjectForm.code.trim() || !subjectForm.khmerName.trim()) {
      showToast('error', 'សូមបញ្ចូលកូដ និងឈ្មោះមុខវិជ្ជាជាភាសាខ្មែរ។');
      return;
    }

    setSaving(true);
    const res = editingSubject
      ? await api.updateSubject(editingSubject.id, subjectForm)
      : await api.createSubject(subjectForm);
    setSaving(false);

    if (res.success) {
      setIsSubjectModalOpen(false);
      await refreshSubjects();
      if (selectedClassId > 0) {
        await loadClassRules(selectedClassId);
      }
      showToast(
        'success',
        editingSubject
          ? locale === 'km'
            ? 'បានកែប្រែព័ត៌មានមុខវិជ្ជាជោគជ័យ!'
            : 'Subject updated successfully!'
          : locale === 'km'
            ? 'បានបង្កើតមុខវិជ្ជាថ្មីជោគជ័យ!'
            : 'Subject created successfully!'
      );
    } else {
      showToast('error', res.error?.message || res.message || 'មិនអាចរក្សាទុកមុខវិជ្ជាបានទេ');
    }
  };

  const handleToggleSubjectActive = async (subj: Subject) => {
    const res = await api.updateSubject(subj.id, {
      code: subj.code,
      khmerName: subj.khmerName,
      englishName: subj.englishName,
      creditHours: subj.creditHours,
      isActive: !subj.isActive
    });
    if (res.success) {
      await refreshSubjects();
      showToast('success', `${subj.code}: ${!subj.isActive ? 'បើកដំណើរការ (Active)' : 'ផ្អាកដំណើរការ (Inactive)'}`);
    } else {
      showToast('error', res.error?.message || 'បរាជ័យក្នុងការកែស្ថានភាព');
    }
  };

  const handleDeleteSubject = async (subj: Subject) => {
    const msg =
      locale === 'km'
        ? `តើអ្នកចង់លុបមុខវិជ្ជា ${subj.code} (${subj.khmerName}) ចេញមែនទេ?`
        : `Delete subject ${subj.code} (${subj.englishName || subj.khmerName})?`;
    if (!window.confirm(msg)) return;

    const res = await api.deleteSubject(subj.id);
    if (res.success) {
      await refreshSubjects();
      if (selectedClassId > 0) {
        await loadClassRules(selectedClassId);
      }
      showToast('success', locale === 'km' ? `បានលុបមុខវិជ្ជា ${subj.code} រួចរាល់!` : `Deleted subject ${subj.code}!`);
    } else {
      showToast('error', res.error?.message || 'មិនអាចលុបមុខវិជ្ជានេះបានទេ');
    }
  };

  const handleClassSelectionChange = async (nextClassId: number) => {
    setSelectedClassId(nextClassId);
    setExtraSubjectToAdd('');
    await loadClassRules(nextClassId);
  };

  const handleRuleMaxScoreChange = (subjectId: number, rawVal: string) => {
    const parsed = Number(rawVal);
    setClassRules((prev) =>
      prev.map((rule) =>
        rule.subjectId === subjectId
          ? {
              ...rule,
              maxScore: Number.isFinite(parsed) && parsed >= 0 ? parsed : 0,
              isCustomOverride:
                Number.isFinite(parsed) && parsed > 0 && parsed !== rule.defaultMoeysMaxScore
            }
          : rule
      )
    );
  };

  const handleAddSubjectToClassRules = () => {
    const subjId = Number(extraSubjectToAdd);
    if (!subjId || classRules.some((r) => r.subjectId === subjId)) return;
    const subj = subjects.find((s) => s.id === subjId);
    if (!subj) return;

    setClassRules((prev) => [
      ...prev,
      {
        classId: selectedClassId,
        subjectId: subj.id,
        code: subj.code,
        khmerName: subj.khmerName,
        englishName: subj.englishName,
        creditHours: subj.creditHours,
        defaultMoeysMaxScore: 50,
        maxScore: 50,
        isCustomOverride: true
      }
    ]);
    setExtraSubjectToAdd('');
  };

  const handleSaveClassRules = async () => {
    if (!selectedClassId) return;
    const invalid = classRules.find((r) => !r.maxScore || r.maxScore <= 0 || r.maxScore > 1000);
    if (invalid) {
      showToast('error', `ពិន្ទុអតិបរមាសម្រាប់ ${invalid.khmerName} ត្រូវតែនៅចន្លោះ 1 ដល់ 1000។`);
      return;
    }

    setSaving(true);
    const res = await api.saveClassSubjectRules(
      selectedClassId,
      classRules.map((r) => ({ subjectId: r.subjectId, maxScore: r.maxScore }))
    );
    setSaving(false);

    if (res.success && res.data) {
      setClassRules(res.data);
      showToast('success', locale === 'km' ? 'បានរក្សាទុកពិន្ទុអតិបរមាតាមមុខវិជ្ជាក្នុងថ្នាក់ជោគជ័យ!' : 'Saved class subject max scores!');
    } else {
      showToast('error', res.error?.message || 'មិនអាចរក្សាទុកការកំណត់ពិន្ទុបានទេ');
    }
  };

  const handleResetClassRules = async () => {
    if (!selectedClassId) return;
    if (
      !window.confirm(
        locale === 'km'
          ? 'តើអ្នកចង់កំណត់ពិន្ទុអតិបរមាថ្នាក់នេះត្រឡប់ទៅតាមគោលការណ៍ MoEYS ដើមវិញមែនទេ?'
          : 'Reset all subject max scores for this class back to MoEYS defaults?'
      )
    ) {
      return;
    }

    setSaving(true);
    const res = await api.resetClassSubjectRules(selectedClassId);
    setSaving(false);
    if (res.success && res.data) {
      setClassRules(res.data);
      showToast('success', locale === 'km' ? 'បានកំណត់ពិន្ទុតាមគោលការណ៍ MoEYS ដើមវិញរួចរាល់!' : 'Reset to MoEYS defaults!');
    } else {
      showToast('error', res.error?.message || 'បរាជ័យក្នុងការកំណត់ឡើងវិញ');
    }
  };

  const handleScaleFieldChange = (
    idx: number,
    field: keyof GradingScaleRule,
    rawValue: string
  ) => {
    setGradingScales((prev) =>
      prev.map((row, i) => {
        if (i !== idx) return row;
        if (field === 'minScore' || field === 'maxScore' || field === 'gradePoint') {
          const num = Number(rawValue);
          return { ...row, [field]: Number.isFinite(num) ? num : 0 };
        }
        return { ...row, [field]: rawValue };
      })
    );
  };

  const handleSaveGradingScales = async () => {
    setSaving(true);
    const res = await api.updateGradingScales(gradingScales);
    setSaving(false);
    if (res.success && res.data) {
      setGradingScales(res.data);
      showToast('success', locale === 'km' ? 'បានរក្សាទុកកម្រិតនិទ្ទេស A–F ចូល Database ជោគជ័យ!' : 'Grading scale saved!');
    } else {
      showToast('error', res.error?.message || 'មិនអាចរក្សាទុកកម្រិតនិទ្ទេសបានទេ');
    }
  };

  const filteredSubjects = useMemo(() => {
    const q = subjectSearch.trim().toLowerCase();
    if (!q) return subjects;
    return subjects.filter(
      (s) =>
        s.code.toLowerCase().includes(q) ||
        s.khmerName.toLowerCase().includes(q) ||
        (s.englishName || '').toLowerCase().includes(q)
    );
  }, [subjects, subjectSearch]);

  const unlinkedSubjectsForClass = useMemo(() => {
    const existingIds = new Set(classRules.map((r) => r.subjectId));
    return subjects.filter((s) => s.isActive && !existingIds.has(s.id));
  }, [subjects, classRules]);

  const totalClassMaxScore = useMemo(
    () => classRules.reduce((sum, r) => sum + (Number(r.maxScore) || 0), 0),
    [classRules]
  );

  const selectedClassObj = classes.find((c) => c.id === selectedClassId);

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="rounded-3xl bg-gradient-to-br from-slate-900 via-blue-950 to-indigo-950 p-6 text-white shadow-lg">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-500/20 border border-blue-400/30 text-blue-300">
              <SlidersHorizontal className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-black tracking-tight">
                {locale === 'km' ? 'ការកំណត់មុខវិជ្ជា និងពិន្ទុប្រឡង' : 'Subjects & Score Rules Configuration'}
              </h1>
              <p className="mt-1 text-xs sm:text-sm text-slate-300">
                {locale === 'km'
                  ? 'គ្រប់គ្រងបញ្ជីមុខវិជ្ជា កែសម្រួលពិន្ទុអតិបរមាតាមថ្នាក់រៀននីមួយៗ និងកំណត់កម្រិតនិទ្ទេស A – F ផ្ទាល់ក្នុង Database'
                  : 'Configure subjects, per-class maximum scores, and A–F grading thresholds directly in the database'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 text-xs">
            <div className="rounded-xl bg-white/10 border border-white/15 px-3.5 py-2">
              <span className="text-slate-300 block text-[10px]">
                {locale === 'km' ? 'មុខវិជ្ជាសកម្ម' : 'Active Subjects'}
              </span>
              <span className="font-black text-base text-white">
                {subjects.filter((s) => s.isActive).length} / {subjects.length}
              </span>
            </div>
            <div className="rounded-xl bg-white/10 border border-white/15 px-3.5 py-2">
              <span className="text-slate-300 block text-[10px]">
                {locale === 'km' ? 'កម្រិតនិទ្ទេស' : 'Grade Levels'}
              </span>
              <span className="font-black text-base text-emerald-300">{gradingScales.length} (A – F)</span>
            </div>
          </div>
        </div>

        {/* Sub-navigation Pills */}
        <div className="mt-5 flex flex-wrap gap-2 pt-4 border-t border-white/10">
          <button
            type="button"
            onClick={() => setActiveTab('subjects')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-all ${
              activeTab === 'subjects'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-500/30'
                : 'bg-white/10 text-slate-200 hover:bg-white/20'
            }`}
          >
            <BookOpen className="h-4 w-4" />
            <span>{locale === 'km' ? '១. បញ្ជីមុខវិជ្ជា (Subjects)' : '1. Subjects Master'}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('score-rules')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-all ${
              activeTab === 'score-rules'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-500/30'
                : 'bg-white/10 text-slate-200 hover:bg-white/20'
            }`}
          >
            <SlidersHorizontal className="h-4 w-4" />
            <span>{locale === 'km' ? '២. កំណត់ពិន្ទុតាមថ្នាក់ (Max Score)' : '2. Max Score by Class'}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('grading-scales')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-all ${
              activeTab === 'grading-scales'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-500/30'
                : 'bg-white/10 text-slate-200 hover:bg-white/20'
            }`}
          >
            <Award className="h-4 w-4" />
            <span>{locale === 'km' ? '៣. កម្រិតនិទ្ទេស (Grading Scale A–F)' : '3. Grading Scale (A–F)'}</span>
          </button>
        </div>
      </div>

      {toast && (
        <div
          className={`flex items-center gap-2 rounded-2xl border p-3.5 text-xs font-bold shadow-sm ${
            toast.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-800'
          }`}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{toast.text}</span>
        </div>
      )}

      {/* TAB 1: SUBJECTS MASTER CRUD */}
      {activeTab === 'subjects' && (
        <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={subjectSearch}
                onChange={(e) => setSubjectSearch(e.target.value)}
                placeholder={locale === 'km' ? 'ស្វែងរកតាមកូដ ឬឈ្មោះមុខវិជ្ជា...' : 'Search by code or name...'}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-10 pr-4 text-xs sm:text-sm text-slate-800 focus:border-blue-500 focus:bg-white focus:outline-none"
              />
            </div>
            {canEditConfig && (
              <button
                type="button"
                onClick={openCreateSubjectModal}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow-md shadow-blue-600/20 hover:bg-blue-700 active:scale-95 transition-all"
              >
                <Plus className="h-4 w-4" />
                <span>{locale === 'km' ? 'បង្កើតមុខវិជ្ជាថ្មី' : 'Add Subject'}</span>
              </button>
            )}
          </div>

          <div className="overflow-x-auto rounded-2xl border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-900 text-white font-bold">
                <tr>
                  <th className="p-3">កូដ (Code)</th>
                  <th className="p-3">ឈ្មោះមុខវិជ្ជាខ្មែរ</th>
                  <th className="p-3">ឈ្មោះអង់គ្លេស</th>
                  <th className="p-3 text-center">ម៉ោង/សប្តាហ៍</th>
                  <th className="p-3 text-center">ស្ថានភាព</th>
                  {canEditConfig && <th className="p-3 text-right">សកម្មភាព</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={canEditConfig ? 6 : 5} className="p-8 text-center text-slate-400">
                      កំពុងទាញយកបញ្ជីមុខវិជ្ជា...
                    </td>
                  </tr>
                ) : filteredSubjects.length === 0 ? (
                  <tr>
                    <td colSpan={canEditConfig ? 6 : 5} className="p-8 text-center text-slate-400">
                      មិនមានមុខវិជ្ជាត្រូវតាមការស្វែងរកទេ។
                    </td>
                  </tr>
                ) : (
                  filteredSubjects.map((subj) => (
                    <tr key={subj.id} className="hover:bg-slate-50/80">
                      <td className="p-3 font-mono font-black text-blue-700">{subj.code}</td>
                      <td className="p-3 font-bold text-slate-900">{subj.khmerName}</td>
                      <td className="p-3 text-slate-500">{subj.englishName || '—'}</td>
                      <td className="p-3 text-center font-bold text-slate-700">{subj.creditHours} ម៉ោង</td>
                      <td className="p-3 text-center">
                        <button
                          type="button"
                          disabled={!canEditConfig}
                          onClick={() => handleToggleSubjectActive(subj)}
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold border ${
                            subj.isActive
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                              : 'border-slate-200 bg-slate-100 text-slate-500'
                          }`}
                        >
                          {subj.isActive ? '● Active' : '○ Inactive'}
                        </button>
                      </td>
                      {canEditConfig && (
                        <td className="p-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditSubjectModal(subj)}
                              className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-blue-700 hover:bg-blue-100"
                            >
                              <Edit2 className="h-3 w-3" />
                              <span>កែប្រែ</span>
                            </button>
                            {canDeleteSubject && (
                              <button
                                type="button"
                                onClick={() => handleDeleteSubject(subj)}
                                className="inline-flex items-center justify-center rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-700 hover:bg-rose-100"
                                title="លុបមុខវិជ្ជា"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: CLASS & SUBJECT MAX SCORE CONFIGURATION */}
      {activeTab === 'score-rules' && (
        <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 rounded-2xl bg-slate-50 p-4 border border-slate-200/70">
            <div className="flex flex-wrap items-end gap-3 flex-1">
              <div className="min-w-[240px]">
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  {locale === 'km' ? 'ជ្រើសរើសថ្នាក់រៀនដើម្បីកំណត់ពិន្ទុ' : 'Select Class'}
                </label>
                <select
                  value={selectedClassId}
                  onChange={(e) => handleClassSelectionChange(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-900 focus:border-blue-500 focus:outline-none"
                >
                  {classes.map((cls) => (
                    <option key={cls.id} value={cls.id}>
                      {cls.name} ({cls.gradeLevel})
                    </option>
                  ))}
                </select>
              </div>

              {canEditConfig && unlinkedSubjectsForClass.length > 0 && (
                <div className="flex items-end gap-2">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      {locale === 'km' ? 'បន្ថែមមុខវិជ្ជាផ្សេងទៀតចូលថ្នាក់នេះ' : 'Add Extra Subject'}
                    </label>
                    <select
                      value={extraSubjectToAdd}
                      onChange={(e) => setExtraSubjectToAdd(e.target.value)}
                      className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 focus:border-blue-500 focus:outline-none"
                    >
                      <option value="">— ជ្រើសមុខវិជ្ជា —</option>
                      {unlinkedSubjectsForClass.map((s) => (
                        <option key={s.id} value={String(s.id)}>
                          {s.code} — {s.khmerName}
                        </option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="button"
                    disabled={!extraSubjectToAdd}
                    onClick={handleAddSubjectToClassRules}
                    className="rounded-xl border border-blue-300 bg-blue-50 px-3 py-2 text-xs font-bold text-blue-800 hover:bg-blue-100 disabled:opacity-45"
                  >
                    + បន្ថែម
                  </button>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-extrabold text-indigo-800">
                {locale === 'km'
                  ? `ពិន្ទុសរុបប្រចាំថ្នាក់ ${selectedClassObj?.name || ''}៖ ${totalClassMaxScore} ពិន្ទុ`
                  : `Total Max Score: ${totalClassMaxScore} pts`}
              </div>
              {canEditConfig && (
                <>
                  <button
                    type="button"
                    disabled={saving || !selectedClassId}
                    onClick={handleResetClassRules}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>{locale === 'km' ? 'តាម MoEYS ដើម' : 'Reset MoEYS'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={saving || !selectedClassId || classRules.length === 0}
                    onClick={handleSaveClassRules}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-md shadow-emerald-600/20 hover:bg-emerald-700 disabled:opacity-50"
                  >
                    <Save className="h-4 w-4" />
                    <span>{saving ? 'កំពុងរក្សាទុក...' : 'រក្សាទុកពិន្ទុថ្នាក់'}</span>
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-900 text-white font-bold">
                <tr>
                  <th className="p-3">កូដ</th>
                  <th className="p-3">មុខវិជ្ជា</th>
                  <th className="p-3 text-center">ពិន្ទុដើម MoEYS</th>
                  <th className="p-3 text-center">ពិន្ទុអតិបរមាកំណត់ (Max Score)</th>
                  <th className="p-3 text-center">ប្រភពកំណត់</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rulesLoading ? (
                  <tr>
                    <td colSpan={5} className="p-8 text-center text-slate-400">
                      កំពុងទាញយកពិន្ទុតាមមុខវិជ្ជា...
                    </td>
                  </tr>
                ) : classRules.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-8 text-center text-slate-400">
                      មិនទាន់មានមុខវិជ្ជាសម្រាប់ថ្នាក់នេះទេ។
                    </td>
                  </tr>
                ) : (
                  classRules.map((rule) => (
                    <tr key={rule.subjectId} className="hover:bg-slate-50/70">
                      <td className="p-3 font-mono font-black text-blue-700">{rule.code}</td>
                      <td className="p-3">
                        <div className="font-bold text-slate-900">{rule.khmerName}</div>
                        {rule.englishName && (
                          <div className="text-[11px] text-slate-400">{rule.englishName}</div>
                        )}
                      </td>
                      <td className="p-3 text-center font-bold text-slate-500">
                        {rule.defaultMoeysMaxScore}
                      </td>
                      <td className="p-3 text-center">
                        <input
                          type="number"
                          min={1}
                          max={1000}
                          step="1"
                          disabled={!canEditConfig}
                          value={rule.maxScore}
                          onChange={(e) => handleRuleMaxScoreChange(rule.subjectId, e.target.value)}
                          className={`w-24 rounded-lg border px-2.5 py-1.5 text-center font-black focus:outline-none ${
                            rule.isCustomOverride
                              ? 'border-blue-400 bg-blue-50 text-blue-900'
                              : 'border-slate-200 bg-white text-slate-800'
                          }`}
                        />
                      </td>
                      <td className="p-3 text-center">
                        {rule.isCustomOverride ? (
                          <span className="inline-flex items-center rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-[11px] font-bold text-blue-700">
                            កែសម្រួលផ្ទាល់ (Custom)
                          </span>
                        ) : (
                          <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                            គោលការណ៍ MoEYS
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: GRADING SCALES A-F */}
      {activeTab === 'grading-scales' && (
        <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-black text-slate-900">
                {locale === 'km' ? 'កំណត់ភាគរយសម្រាប់និទ្ទេស A – F' : 'Percentage Thresholds for Grades A – F'}
              </h2>
              <p className="text-xs text-slate-500">
                {locale === 'km'
                  ? 'ប្រើសម្រាប់គណនានិទ្ទេសប្រចាំមុខវិជ្ជា និងនិទ្ទេសរួមលើតារាងពិន្ទុ (Report Card)'
                  : 'Used to compute subject grades and overall student report card letter grades'}
              </p>
            </div>
            {canEditConfig && (
              <button
                type="button"
                disabled={saving || gradingScales.length === 0}
                onClick={handleSaveGradingScales}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-md shadow-emerald-600/20 hover:bg-emerald-700 disabled:opacity-50"
              >
                <Save className="h-4 w-4" />
                <span>{saving ? 'កំពុងរក្សាទុក...' : 'រក្សាទុកកម្រិតនិទ្ទេស'}</span>
              </button>
            )}
          </div>

          <div className="overflow-x-auto rounded-2xl border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-900 text-white font-bold">
                <tr>
                  <th className="p-3 text-center">និទ្ទេស</th>
                  <th className="p-3 text-center">ពិន្ទុអប្បបរមា (%)</th>
                  <th className="p-3 text-center">ពិន្ទុអតិបរមា (%)</th>
                  <th className="p-3 text-center">GPA</th>
                  <th className="p-3">ការពិពណ៌នាខ្មែរ</th>
                  <th className="p-3">ការពិពណ៌នាអង់គ្លេស</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {gradingScales.map((scale, idx) => (
                  <tr key={scale.id || idx} className="hover:bg-slate-50/70">
                    <td className="p-3 text-center">
                      <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-blue-100 font-black text-blue-800">
                        {scale.gradeLetter}
                      </span>
                    </td>
                    <td className="p-3 text-center">
                      <input
                        type="number"
                        step="0.01"
                        min={0}
                        max={100}
                        disabled={!canEditConfig}
                        value={scale.minScore}
                        onChange={(e) => handleScaleFieldChange(idx, 'minScore', e.target.value)}
                        className="w-24 rounded-lg border border-slate-200 px-2 py-1.5 text-center font-bold text-slate-900 focus:border-blue-500 focus:outline-none"
                      />
                    </td>
                    <td className="p-3 text-center">
                      <input
                        type="number"
                        step="0.01"
                        min={0}
                        max={100}
                        disabled={!canEditConfig}
                        value={scale.maxScore}
                        onChange={(e) => handleScaleFieldChange(idx, 'maxScore', e.target.value)}
                        className="w-24 rounded-lg border border-slate-200 px-2 py-1.5 text-center font-bold text-slate-900 focus:border-blue-500 focus:outline-none"
                      />
                    </td>
                    <td className="p-3 text-center">
                      <input
                        type="number"
                        step="0.1"
                        min={0}
                        max={5}
                        disabled={!canEditConfig}
                        value={scale.gradePoint}
                        onChange={(e) => handleScaleFieldChange(idx, 'gradePoint', e.target.value)}
                        className="w-20 rounded-lg border border-slate-200 px-2 py-1.5 text-center font-bold text-slate-700 focus:border-blue-500 focus:outline-none"
                      />
                    </td>
                    <td className="p-3">
                      <input
                        type="text"
                        disabled={!canEditConfig}
                        value={scale.descriptionKhmer}
                        onChange={(e) => handleScaleFieldChange(idx, 'descriptionKhmer', e.target.value)}
                        className="w-full min-w-[200px] rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-blue-500 focus:outline-none"
                      />
                    </td>
                    <td className="p-3">
                      <input
                        type="text"
                        disabled={!canEditConfig}
                        value={scale.descriptionEnglish}
                        onChange={(e) => handleScaleFieldChange(idx, 'descriptionEnglish', e.target.value)}
                        className="w-full min-w-[120px] rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 focus:border-blue-500 focus:outline-none"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* CREATE / EDIT SUBJECT MODAL */}
      {isSubjectModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-black text-slate-900">
                {editingSubject
                  ? locale === 'km'
                    ? 'កែប្រែមុខវិជ្ជា'
                    : 'Edit Subject'
                  : locale === 'km'
                    ? 'បង្កើតមុខវិជ្ជាថ្មី'
                    : 'Create Subject'}
              </h3>
              <button
                type="button"
                onClick={() => setIsSubjectModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveSubject} className="mt-4 space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">កូដមុខវិជ្ជា (Code) *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. COMP10"
                    value={subjectForm.code}
                    onChange={(e) => setSubjectForm((p) => ({ ...p, code: e.target.value.toUpperCase() }))}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono font-bold text-slate-900 focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">ម៉ោង/សប្តាហ៍ (Credit Hours)</label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={subjectForm.creditHours}
                    onChange={(e) =>
                      setSubjectForm((p) => ({ ...p, creditHours: Math.max(1, Number(e.target.value) || 1) }))
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 font-bold text-slate-900 focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">ឈ្មោះមុខវិជ្ជាខ្មែរ (Khmer Name) *</label>
                <input
                  type="text"
                  required
                  placeholder="ឧ. គណិតវិទ្យា"
                  value={subjectForm.khmerName}
                  onChange={(e) => setSubjectForm((p) => ({ ...p, khmerName: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 font-semibold text-slate-900 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">ឈ្មោះអង់គ្លេស (English Name)</label>
                <input
                  type="text"
                  placeholder="e.g. Mathematics"
                  value={subjectForm.englishName}
                  onChange={(e) => setSubjectForm((p) => ({ ...p, englishName: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-800 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <label className="flex items-center gap-2 font-bold text-slate-700 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={subjectForm.isActive}
                  onChange={(e) => setSubjectForm((p) => ({ ...p, isActive: e.target.checked }))}
                  className="h-4 w-4 rounded border-slate-300 text-blue-600"
                />
                <span>បើកដំណើរការមុខវិជ្ជានេះ (Active)</span>
              </label>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsSubjectModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 font-bold text-slate-600 hover:bg-slate-50"
                >
                  បោះបង់
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-blue-600 px-4 py-2 font-bold text-white shadow-sm hover:bg-blue-700 disabled:opacity-50"
                >
                  {saving ? 'កំពុងរក្សាទុក...' : 'រក្សាទុក'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
