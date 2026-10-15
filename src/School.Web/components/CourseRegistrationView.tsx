'use client';

import React, { useState } from 'react';
import { useLanguage } from '@/context/LanguageContext';
import { api } from '@/lib/api';
import {
  BookOpen,
  Plus,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Clock,
  Sparkles,
  QrCode,
  DollarSign,
  Printer,
  ShieldCheck,
  ChevronRight,
  GraduationCap,
  X,
  CreditCard
} from 'lucide-react';

interface AvailableCourse {
  code: string;
  khmerName: string;
  englishName: string;
  faculty: 'Science' | 'Engineering' | 'Business' | 'IFL';
  credits: number;
  lecturer: string;
  schedule: string;
  room: string;
  prerequisites: string[]; // Course codes required
  minEarnedCredits?: number;
  description: string;
}

interface EnrolledCourseItem {
  code: string;
  khmerName: string;
  englishName: string;
  credits: number;
  lecturer: string;
  schedule: string;
  room: string;
}

const catalogCourses: AvailableCourse[] = [
  {
    code: 'CS302',
    khmerName: 'ប្រព័ន្ធប្រតិបត្តិការកម្រិតខ្ពស់ (Advanced OS)',
    englishName: 'Advanced Operating Systems & Kernel Internals',
    faculty: 'Science',
    credits: 3,
    lecturer: 'បណ្ឌិត ឡាយ សុវណ្ណ (Dr. Sovann Lay)',
    schedule: 'Mon, Wed 07:30 - 09:00',
    room: 'Hall-302',
    prerequisites: ['CS101', 'CS201'],
    description: 'Process synchronization, memory management, virtual file systems, and Linux kernel programming.'
  },
  {
    code: 'CS305',
    khmerName: 'បណ្តាញកុំព្យូទ័រ និងក្លោដ (Computer Networks)',
    englishName: 'Computer Networks & Cloud Infrastructure',
    faculty: 'Science',
    credits: 3,
    lecturer: 'បណ្ឌិត ហេង វុទ្ធី (Dr. Vuthy Heng)',
    schedule: 'Tue, Thu 09:15 - 10:45',
    room: 'STEM-201',
    prerequisites: ['CS201'],
    description: 'TCP/IP architecture, routing protocols, SDN, and AWS/GCP cloud networking.'
  },
  {
    code: 'AI401',
    khmerName: 'បញ្ញាសិប្បនិម្មិត និង Deep Learning',
    englishName: 'Artificial Intelligence & Deep Learning',
    faculty: 'Science',
    credits: 4,
    lecturer: 'បណ្ឌិត ឡាយ សុវណ្ណ (Dr. Sovann Lay)',
    schedule: 'Mon, Wed 13:30 - 15:00',
    room: 'Lab-104',
    prerequisites: ['CS201', 'MATH101'],
    description: 'Neural networks, computer vision, natural language processing, and PyTorch model fine-tuning.'
  },
  {
    code: 'SE402',
    khmerName: 'ស្ថាបត្យកម្ម Cloud-Native Microservices',
    englishName: 'Cloud-Native Microservices & DevOps',
    faculty: 'Engineering',
    credits: 4,
    lecturer: 'បណ្ឌិត ហេង វុទ្ធី (Dr. Vuthy Heng)',
    schedule: 'Tue, Thu 13:30 - 15:00',
    room: 'STEM-201',
    prerequisites: ['SE401', 'CS301'],
    description: 'Docker, Kubernetes container orchestration, CI/CD pipelines, and distributed event streaming.'
  },
  {
    code: 'BUS201',
    khmerName: 'សហគ្រិនភាព និងការបង្កើត Tech Startup',
    englishName: 'Entrepreneurship & Tech Startup Venture',
    faculty: 'Business',
    credits: 3,
    lecturer: 'សាស្ត្រាចារ្យរង កែវ ចរិយា (Assoc. Prof. Chariya Keo)',
    schedule: 'Fri 07:30 - 10:45',
    room: 'Biz-405',
    prerequisites: [],
    description: 'Business model canvas, venture capital pitching, intellectual property, and product-market fit.'
  },
  {
    code: 'MATH202',
    khmerName: 'ពីជគណិតលីនេអ៊ែរ និងវិធីសាស្ត្រលេខ',
    englishName: 'Linear Algebra & Numerical Computing',
    faculty: 'Engineering',
    credits: 3,
    lecturer: 'បណ្ឌិត ហេង វុទ្ធី (Dr. Vuthy Heng)',
    schedule: 'Thu 15:15 - 16:45',
    room: 'Hall-105',
    prerequisites: ['MATH101'],
    description: 'Vector spaces, eigenvalues, matrix decompositions, and numerical methods for machine learning.'
  },
  {
    code: 'CS499',
    khmerName: 'និក្ខេបបទបញ្ចប់ការសិក្សាថ្នាក់បរិញ្ញាបត្រ (Senior Thesis)',
    englishName: 'Undergraduate Capstone Research Thesis',
    faculty: 'Science',
    credits: 6,
    lecturer: 'RUPP Capstone Committee',
    schedule: 'Arranged Consultation',
    room: 'Dean Conference Room',
    prerequisites: ['CS301', 'SE401'],
    minEarnedCredits: 90,
    description: 'Independent supervised research project, publication paper, and oral defense before faculty committee.'
  }
];

export default function CourseRegistrationView() {
  const { t, locale } = useLanguage();

  // Active student simulation
  const [selectedStudent, setSelectedStudent] = useState({
    id: 1,
    admissionNumber: 'U-2022-0045',
    khmerName: 'សេង តារា',
    englishName: 'Seng Dara',
    major: 'វិទ្យាសាស្ត្រកុំព្យូទ័រ (Computer Science)',
    degree: 'បរិញ្ញាបត្រវិទ្យាសាស្ត្រ (B.Sc.)',
    cohort: 'CS-Y3-M1',
    earnedCredits: 78,
    gpa: 3.82,
    photoUrl: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&q=80&w=256',
    passedCourseCodes: ['CS101', 'CS102', 'CS105', 'CS201', 'CS301', 'MATH101', 'ENG201']
  });

  // Current registered courses for the new semester
  const [enrolledList, setEnrolledList] = useState<EnrolledCourseItem[]>([
    {
      code: 'CS302',
      khmerName: 'ប្រព័ន្ធប្រតិបត្តិការកម្រិតខ្ពស់ (Advanced OS)',
      englishName: 'Advanced Operating Systems & Kernel Internals',
      credits: 3,
      lecturer: 'បណ្ឌិត ឡាយ សុវណ្ណ',
      schedule: 'Mon, Wed 07:30 - 09:00',
      room: 'Hall-302'
    },
    {
      code: 'CS305',
      khmerName: 'បណ្តាញកុំព្យូទ័រ និងក្លោដ (Computer Networks)',
      englishName: 'Computer Networks & Cloud Infrastructure',
      credits: 3,
      lecturer: 'បណ្ឌិត ហេង វុទ្ធី',
      schedule: 'Tue, Thu 09:15 - 10:45',
      room: 'STEM-201'
    },
    {
      code: 'AI401',
      khmerName: 'បញ្ញាសិប្បនិម្មិត និង Deep Learning',
      englishName: 'Artificial Intelligence & Deep Learning',
      credits: 4,
      lecturer: 'បណ្ឌិត ឡាយ សុវណ្ណ',
      schedule: 'Mon, Wed 13:30 - 15:00',
      room: 'Lab-104'
    }
  ]);

  const [filterFaculty, setFilterFaculty] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [registrationMessage, setRegistrationMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [showSlipModal, setShowSlipModal] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [generatedInvoiceNo, setGeneratedInvoiceNo] = useState<string>('');

  const CREDIT_RATE_USD = 30; // $30 per credit hour
  const MIN_CREDITS = 12;
  const MAX_CREDITS = 21;

  const totalRegisteredCredits = enrolledList.reduce((sum, c) => sum + c.credits, 0);
  const calculatedTuitionUSD = totalRegisteredCredits * CREDIT_RATE_USD;
  const calculatedTuitionKHR = calculatedTuitionUSD * 4100;

  // Prerequisite check helper
  const checkCourseEligibility = (course: AvailableCourse): { eligible: boolean; reason?: string } => {
    // Check if already in enrolled list
    if (enrolledList.some(c => c.code === course.code)) {
      return { eligible: false, reason: 'Already in Registration Basket' };
    }

    // Check if previously passed
    if (selectedStudent.passedCourseCodes.includes(course.code)) {
      return { eligible: false, reason: 'Already Completed in Prior Term' };
    }

    // Check minimum earned credits requirement
    if (course.minEarnedCredits && selectedStudent.earnedCredits < course.minEarnedCredits) {
      return {
        eligible: false,
        reason: `Requires ${course.minEarnedCredits}+ Credits (You have ${selectedStudent.earnedCredits})`
      };
    }

    // Check prerequisite courses
    for (const prereq of course.prerequisites) {
      if (!selectedStudent.passedCourseCodes.includes(prereq)) {
        return { eligible: false, reason: `Missing Prerequisite: ${prereq}` };
      }
    }

    // Check maximum credit ceiling
    if (totalRegisteredCredits + course.credits > MAX_CREDITS) {
      return { eligible: false, reason: `Exceeds Maximum Credit Limit (${MAX_CREDITS} Cr Max)` };
    }

    return { eligible: true };
  };

  const handleAddCourse = (course: AvailableCourse) => {
    const check = checkCourseEligibility(course);
    if (!check.eligible) {
      setRegistrationMessage({ type: 'error', text: check.reason || 'Cannot register for course' });
      return;
    }

    const newItem: EnrolledCourseItem = {
      code: course.code,
      khmerName: course.khmerName,
      englishName: course.englishName,
      credits: course.credits,
      lecturer: course.lecturer.split('(')[0],
      schedule: course.schedule,
      room: course.room
    };

    setEnrolledList([...enrolledList, newItem]);
    setRegistrationMessage({
      type: 'success',
      text: `${course.code} (${course.credits} Credits) added to registration basket!`
    });
    setTimeout(() => setRegistrationMessage(null), 3500);
  };

  const handleDropCourse = (courseCode: string) => {
    setEnrolledList(enrolledList.filter(c => c.code !== courseCode));
    setRegistrationMessage({
      type: 'success',
      text: `Course ${courseCode} removed from registration basket.`
    });
    setTimeout(() => setRegistrationMessage(null), 3500);
  };

  const handleConfirmAndBill = async () => {
    if (totalRegisteredCredits < MIN_CREDITS) {
      setRegistrationMessage({
        type: 'error',
        text: `Minimum requirement is ${MIN_CREDITS} credits per semester. Current: ${totalRegisteredCredits} credits.`
      });
      return;
    }

    const invNo = `INV-2025-${Math.floor(1000 + Math.random() * 9000)}`;
    setGeneratedInvoiceNo(invNo);
    setShowPaymentModal(true);
  };

  const filteredCatalog = catalogCourses.filter(c => {
    const matchesFaculty = filterFaculty === 'All' || c.faculty === filterFaculty;
    const matchesQuery =
      c.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.khmerName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.englishName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.lecturer.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesFaculty && matchesQuery;
  });

  return (
    <div className="space-y-6">
      {/* Student Self-Service Header Profile */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-blue-900 via-indigo-900 to-slate-900 p-6 sm:p-8 text-white shadow-xl shadow-blue-950/20">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            {selectedStudent.photoUrl ? (
              <img
                src={selectedStudent.photoUrl}
                alt={selectedStudent.englishName}
                className="h-16 w-16 sm:h-20 sm:w-20 rounded-2xl object-cover ring-4 ring-white/20 shadow-xl"
              />
            ) : (
              <div className="flex h-16 w-16 sm:h-20 sm:w-20 items-center justify-center rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-500 text-white font-black text-2xl sm:text-3xl shadow-lg shadow-blue-500/30">
                {selectedStudent.khmerName.charAt(0)}
              </div>
            )}
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-blue-500/20 px-3 py-0.5 text-xs font-bold text-blue-300 border border-blue-400/30 mb-1">
                <span>{selectedStudent.degree}</span> • <span>{selectedStudent.cohort}</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-black">{selectedStudent.khmerName}</h2>
              <p className="text-xs sm:text-sm text-slate-300 font-semibold">
                {selectedStudent.englishName} • <span className="font-mono text-sky-400">{selectedStudent.admissionNumber}</span>
              </p>
              <p className="text-xs text-blue-200 mt-0.5">{selectedStudent.major}</p>
            </div>
          </div>

          {/* Quick Academic Standing Badges */}
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <div className="rounded-2xl bg-white/10 backdrop-blur-md p-3.5 border border-white/15 min-w-[120px] text-center">
              <span className="text-slate-300 block text-[11px] font-medium">Earned Credits</span>
              <span className="text-xl font-black text-white">{selectedStudent.earnedCredits} / 120</span>
            </div>
            <div className="rounded-2xl bg-white/10 backdrop-blur-md p-3.5 border border-white/15 min-w-[100px] text-center">
              <span className="text-slate-300 block text-[11px] font-medium">Cumulative GPA</span>
              <span className="text-xl font-black text-emerald-400">{selectedStudent.gpa.toFixed(2)}</span>
            </div>
            <div className="rounded-2xl bg-white/10 backdrop-blur-md p-3.5 border border-white/15 min-w-[110px] text-center">
              <span className="text-slate-300 block text-[11px] font-medium">Standing</span>
              <span className="text-xs font-black text-amber-300">Dean's List</span>
            </div>
          </div>
        </div>
      </div>

      {/* Notification Toast */}
      {registrationMessage && (
        <div
          className={`flex items-center gap-2 rounded-2xl p-4 text-sm font-bold border transition-all animate-fade-in ${
            registrationMessage.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-red-50 text-red-800 border-red-200'
          }`}
        >
          {registrationMessage.type === 'success' ? (
            <CheckCircle2 className="h-5 w-5 text-emerald-600" />
          ) : (
            <AlertCircle className="h-5 w-5 text-red-600" />
          )}
          <span>{registrationMessage.text}</span>
        </div>
      )}

      {/* SECTION 1: Current Registration Basket & Live Credit Billing Summary */}
      <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700 mb-1">
              <Sparkles className="h-3.5 w-3.5" /> Semester 2 Add/Drop Window Active
            </div>
            <h3 className="text-lg font-black text-slate-900">
              {locale === 'km' ? 'កន្ត្រកមុខវិជ្ជាចុះឈ្មោះ (Course Registration Basket)' : 'Course Registration & Add/Drop Basket'}
            </h3>
            <p className="text-xs text-slate-500">
              RUPP Credit Policy: Min {MIN_CREDITS} Cr • Max {MAX_CREDITS} Cr per semester • ${CREDIT_RATE_USD}/Credit
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowSlipModal(true)}
              disabled={enrolledList.length === 0}
              className="flex items-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <Printer className="h-4 w-4" />
              <span>{locale === 'km' ? 'បោះពុម្ពប័ណ្ណចុះឈ្មោះ' : 'Print Course Slip'}</span>
            </button>
            <button
              onClick={handleConfirmAndBill}
              disabled={enrolledList.length === 0}
              className="flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-black text-white shadow-md shadow-blue-600/20 hover:bg-blue-700 active:scale-95 transition-all disabled:opacity-50"
            >
              <CreditCard className="h-4 w-4" />
              <span>{locale === 'km' ? 'បញ្ជាក់ចុះឈ្មោះ & បង់ KHQR' : 'Confirm & Pay KHQR'}</span>
            </button>
          </div>
        </div>

        {/* Live Credit & Fee Metrics */}
        <div className="mt-5 grid grid-cols-1 sm:grid-cols-4 gap-4">
          <div className="rounded-2xl bg-slate-50 p-4 border border-slate-100">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Registered Credits</span>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-2xl font-black text-blue-900">{totalRegisteredCredits}</span>
              <span className="text-xs font-bold text-slate-500">/ {MAX_CREDITS} Cr Max</span>
            </div>
            <div className="mt-2 h-2 w-full rounded-full bg-slate-200 overflow-hidden">
              <div
                style={{ width: `${Math.min(100, (totalRegisteredCredits / MAX_CREDITS) * 100)}%` }}
                className={`h-full rounded-full ${
                  totalRegisteredCredits < MIN_CREDITS
                    ? 'bg-amber-500'
                    : totalRegisteredCredits <= MAX_CREDITS
                    ? 'bg-blue-600'
                    : 'bg-red-500'
                }`}
              />
            </div>
          </div>

          <div className="rounded-2xl bg-slate-50 p-4 border border-slate-100">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Credit Tuition Rate</span>
            <div className="mt-1 text-2xl font-black text-slate-800">
              ${CREDIT_RATE_USD}.00 <span className="text-xs font-normal text-slate-500">/ credit</span>
            </div>
            <span className="text-[11px] text-slate-400 font-medium mt-1 block">Standard Undergrad Rate</span>
          </div>

          <div className="rounded-2xl bg-emerald-50/70 p-4 border border-emerald-100 sm:col-span-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-emerald-800 uppercase tracking-wider">
                {locale === 'km' ? 'ថ្លៃសិក្សាគណនាតាមក្រេឌីត (Tuition Fee Due)' : 'Credit Tuition Total Due'}
              </span>
              <span className="rounded-full bg-emerald-600 text-white px-2 py-0.5 text-[10px] font-bold">
                Auto-Calculated
              </span>
            </div>
            <div className="mt-1 text-3xl font-black text-emerald-950">
              ${calculatedTuitionUSD.toFixed(2)} USD
            </div>
            <span className="text-xs font-semibold text-emerald-700">
              ≈ {calculatedTuitionKHR.toLocaleString()} KHR (@ 4,100 KHR/$)
            </span>
          </div>
        </div>

        {/* Enrolled Courses Table */}
        <div className="mt-6 overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-600">
            <thead className="border-b border-slate-200 bg-slate-50 font-bold text-slate-700 uppercase">
              <tr>
                <th className="px-4 py-3">Course Code</th>
                <th className="px-4 py-3">Course Name</th>
                <th className="px-4 py-3 text-center">Credits</th>
                <th className="px-4 py-3">Lecturer</th>
                <th className="px-4 py-3">Lecture Schedule</th>
                <th className="px-4 py-3">Hall</th>
                <th className="px-4 py-3 text-right">Fee ($)</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {enrolledList.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400 font-medium">
                    No courses registered yet. Please select courses from the catalog below.
                  </td>
                </tr>
              ) : (
                enrolledList.map((c) => (
                  <tr key={c.code} className="hover:bg-slate-50/80">
                    <td className="px-4 py-3 font-mono font-bold text-blue-700">{c.code}</td>
                    <td className="px-4 py-3">
                      <div className="font-bold text-slate-900">{c.khmerName}</div>
                      <div className="text-[11px] text-slate-400">{c.englishName}</div>
                    </td>
                    <td className="px-4 py-3 text-center font-bold text-slate-800">{c.credits} Cr</td>
                    <td className="px-4 py-3 font-semibold text-slate-700">{c.lecturer}</td>
                    <td className="px-4 py-3 font-medium text-slate-600">{c.schedule}</td>
                    <td className="px-4 py-3 font-bold text-blue-600">{c.room}</td>
                    <td className="px-4 py-3 text-right font-black text-slate-900">${c.credits * CREDIT_RATE_USD}.00</td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => handleDropCourse(c.code)}
                        className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold text-red-600 hover:bg-red-50 transition-colors"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Drop</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* SECTION 2: Course Catalog & Prerequisite Validation Engine */}
      <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100">
          <div>
            <h3 className="text-lg font-black text-slate-900">
              {locale === 'km' ? 'បញ្ជីមុខវិជ្ជាអាចចុះឈ្មោះបាន (Available Course Catalog)' : 'Semester Course Catalog & Prerequisites'}
            </h3>
            <p className="text-xs text-slate-500">
              Prerequisite verification active • Click "Add Course" to register
            </p>
          </div>

          {/* Search bar */}
          <div className="relative max-w-xs w-full">
            <input
              type="text"
              placeholder="Filter courses..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-xl border border-slate-200 py-1.5 pl-3 pr-8 text-xs focus:border-blue-500 focus:outline-none"
            />
          </div>
        </div>

        {/* Faculty Filter Pills */}
        <div className="mt-4 flex flex-wrap gap-2">
          {['All', 'Science', 'Engineering', 'Business'].map((fac) => (
            <button
              key={fac}
              onClick={() => setFilterFaculty(fac)}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-all ${
                filterFaculty === fac
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {fac === 'All' ? 'All Departments' : `Faculty of ${fac}`}
            </button>
          ))}
        </div>

        {/* Catalog Course Cards Grid */}
        <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredCatalog.map((course) => {
            const eligibility = checkCourseEligibility(course);
            const isEnrolled = enrolledList.some(c => c.code === course.code);

            return (
              <div
                key={course.code}
                className={`rounded-2xl border p-5 transition-all flex flex-col justify-between ${
                  isEnrolled
                    ? 'border-blue-300 bg-blue-50/30'
                    : eligibility.eligible
                    ? 'border-slate-200 bg-white hover:border-blue-400 hover:shadow-md'
                    : 'border-slate-200/60 bg-slate-50/60 opacity-80'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-black text-blue-700 bg-blue-100/60 px-2 py-0.5 rounded-lg">
                        {course.code}
                      </span>
                      <span className="text-xs font-bold text-slate-600">
                        {course.credits} Credits (${course.credits * CREDIT_RATE_USD})
                      </span>
                    </div>

                    {isEnrolled ? (
                      <span className="rounded-full bg-blue-600 text-white px-2.5 py-0.5 text-[10px] font-bold">
                        In Basket
                      </span>
                    ) : eligibility.eligible ? (
                      <span className="rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold">
                        Eligible ✓
                      </span>
                    ) : (
                      <span className="rounded-full bg-amber-50 text-amber-800 border border-amber-200 px-2 py-0.5 text-[10px] font-bold">
                        Locked
                      </span>
                    )}
                  </div>

                  <div className="mt-3">
                    <h4 className="text-sm font-bold text-slate-900">{course.khmerName}</h4>
                    <p className="text-xs text-slate-500 font-medium">{course.englishName}</p>
                    <p className="mt-2 text-xs text-slate-600 line-clamp-2 leading-relaxed">
                      {course.description}
                    </p>
                  </div>

                  {/* Prerequisites and schedule details */}
                  <div className="mt-3 space-y-1.5 text-[11px] text-slate-500">
                    <div className="flex items-center justify-between">
                      <span className="font-medium">Prerequisites:</span>
                      <span className="font-bold text-slate-800">
                        {course.prerequisites.length > 0 ? course.prerequisites.join(', ') : 'None (Open)'}
                        {course.minEarnedCredits ? ` • ${course.minEarnedCredits}+ Cr` : ''}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="font-medium">Lecturer & Hall:</span>
                      <span className="font-semibold text-slate-800">
                        {course.lecturer.split('(')[0]} ({course.room})
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="font-medium">Time:</span>
                      <span className="font-mono text-slate-700">{course.schedule}</span>
                    </div>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                  <div className="text-[11px] font-semibold text-slate-400">
                    {!eligibility.eligible && (
                      <span className="text-amber-700">{eligibility.reason}</span>
                    )}
                  </div>

                  {isEnrolled ? (
                    <button
                      onClick={() => handleDropCourse(course.code)}
                      className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-1.5 text-xs font-bold text-red-600 hover:bg-red-100 transition-colors"
                    >
                      Remove
                    </button>
                  ) : (
                    <button
                      onClick={() => handleAddCourse(course)}
                      disabled={!eligibility.eligible}
                      className="flex items-center gap-1 rounded-xl bg-blue-600 px-4 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-blue-700 transition-all active:scale-95 disabled:bg-slate-300 disabled:shadow-none"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Add Course</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* POPUP 1: OFFICIAL PRINTABLE COURSE REGISTRATION SLIP */}
      {showSlipModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="relative w-full max-w-2xl rounded-3xl bg-white p-8 shadow-2xl border-4 border-double border-slate-300">
            <button
              onClick={() => setShowSlipModal(false)}
              className="absolute right-4 top-4 rounded-xl p-1 text-slate-400 hover:bg-slate-100"
            >
              <X className="h-5 w-5" />
            </button>

            {/* Official Header */}
            <div className="text-center pb-4 border-b border-slate-200">
              <div className="font-bold text-slate-900 text-sm">ព្រះរាជាណាចក្រកម្ពុជា • ជាតិ សាសនា ព្រះមហាក្សត្រ</div>
              <div className="mt-1 text-lg font-black text-blue-950 uppercase tracking-wide">
                សាកលវិទ្យាល័យភូមិន្ទភ្នំពេញ (RUPP)
              </div>
              <div className="text-xs text-slate-500">ការិយាល័យសិក្សា & ចុះឈ្មោះមុខវិជ្ជា (Academic Affairs Office)</div>
              <div className="mt-3 inline-block rounded-md bg-blue-950 px-4 py-1 text-xs font-bold text-white uppercase tracking-wider">
                ប័ណ្ណចុះឈ្មោះមុខវិជ្ជាផ្លូវការ • OFFICIAL COURSE REGISTRATION SLIP
              </div>
            </div>

            {/* Student details */}
            <div className="mt-4 rounded-xl bg-slate-50 p-4 border border-slate-200 grid grid-cols-2 gap-2 text-xs">
              <div>
                <span className="text-slate-500 font-medium">ឈ្មោះនិស្សិត (Name):</span>
                <span className="ml-2 font-bold text-slate-900">{selectedStudent.khmerName} ({selectedStudent.englishName})</span>
              </div>
              <div>
                <span className="text-slate-500 font-medium">អត្តលេខ (Student ID):</span>
                <span className="ml-2 font-mono font-bold text-blue-700">{selectedStudent.admissionNumber}</span>
              </div>
              <div>
                <span className="text-slate-500 font-medium">ជំនាញ (Major):</span>
                <span className="ml-2 font-bold text-slate-800">{selectedStudent.major}</span>
              </div>
              <div>
                <span className="text-slate-500 font-medium">ជំនាន់ (Cohort):</span>
                <span className="ml-2 font-bold text-slate-800">{selectedStudent.cohort}</span>
              </div>
            </div>

            {/* Registered Courses table */}
            <div className="mt-4 border border-slate-200 rounded-xl overflow-hidden">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-100 font-bold text-slate-800 border-b border-slate-200">
                  <tr>
                    <th className="p-2.5">Code</th>
                    <th className="p-2.5">Course Title</th>
                    <th className="p-2.5 text-center">Cr</th>
                    <th className="p-2.5">Schedule</th>
                    <th className="p-2.5">Hall</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {enrolledList.map((c) => (
                    <tr key={c.code}>
                      <td className="p-2.5 font-mono font-bold text-blue-800">{c.code}</td>
                      <td className="p-2.5 font-semibold text-slate-800">{c.khmerName}</td>
                      <td className="p-2.5 text-center font-bold text-slate-900">{c.credits}</td>
                      <td className="p-2.5 text-slate-600">{c.schedule}</td>
                      <td className="p-2.5 font-bold text-blue-600">{c.room}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Total summary */}
            <div className="mt-4 flex items-center justify-between rounded-xl bg-blue-50 p-3.5 border border-blue-100 text-xs font-bold text-blue-900">
              <span>Total Registered: {totalRegisteredCredits} Credits</span>
              <span>Credit Tuition Due: ${calculatedTuitionUSD.toFixed(2)} USD</span>
            </div>

            {/* Signatures */}
            <div className="mt-6 grid grid-cols-2 text-center text-xs pt-4 border-t border-slate-200">
              <div>
                <div className="font-bold text-slate-800">ហត្ថលេខានិស្សិត</div>
                <div className="text-slate-400 text-[10px]">Student Signature</div>
                <div className="h-12" />
                <div className="text-slate-700 font-bold">{selectedStudent.englishName}</div>
              </div>
              <div>
                <div className="font-bold text-slate-800">ការិយាល័យសិក្សា RUPP</div>
                <div className="text-slate-400 text-[10px]">Academic Affairs Registrar</div>
                <div className="h-12 flex items-center justify-center">
                  <span className="text-[10px] font-mono text-red-600 border border-red-400 px-2 py-0.5 rounded font-bold rotate-[-6deg]">
                    RUPP-REG-APPROVED
                  </span>
                </div>
                <div className="text-slate-700 font-bold">Academic Registrar</div>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-3 pt-4 border-t border-slate-100">
              <button
                onClick={() => window.print()}
                className="flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2 text-xs font-bold text-white shadow-md hover:bg-blue-700"
              >
                <Printer className="h-4 w-4" />
                <span>{locale === 'km' ? 'បោះពុម្ពប័ណ្ណចុះឈ្មោះ' : 'Print Official Slip'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* POPUP 2: INSTANT ABA KHQR CREDIT TUITION CHECKOUT MODAL */}
      {showPaymentModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="relative w-full max-w-md rounded-3xl bg-white p-6 sm:p-8 shadow-2xl">
            <button
              onClick={() => setShowPaymentModal(false)}
              className="absolute right-4 top-4 rounded-xl p-1.5 text-slate-400 hover:bg-slate-100"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="text-center">
              <span className="inline-block rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700 border border-emerald-200">
                Invoice Generated: {generatedInvoiceNo}
              </span>
              <h3 className="text-xl font-black text-slate-900 mt-2">
                {locale === 'km' ? 'ទូទាត់ថ្លៃក្រេឌីតជាមួយ KHQR' : 'Pay Credit Tuition with KHQR'}
              </h3>
              <p className="text-xs text-slate-500">
                {totalRegisteredCredits} Credits Registered • ${CREDIT_RATE_USD}/Credit
              </p>
            </div>

            {/* ABA / Bakong Card */}
            <div className="mt-5 rounded-3xl bg-gradient-to-b from-[#003B5C] to-[#012235] p-6 text-white shadow-xl text-center">
              <div className="flex items-center justify-between">
                <span className="rounded-lg bg-red-600 px-2 py-0.5 text-[10px] font-black text-white">
                  KHQR
                </span>
                <span className="text-xs font-bold text-sky-300">ABA Bank Merchant</span>
              </div>

              <div className="mt-3">
                <div className="text-3xl font-black text-white">
                  ${calculatedTuitionUSD.toFixed(2)} USD
                </div>
                <div className="text-xs font-semibold text-sky-300 mt-0.5">
                  ≈ {calculatedTuitionKHR.toLocaleString()} KHR
                </div>
              </div>

              <div className="mt-4 flex flex-col items-center justify-center">
                <div className="rounded-2xl bg-white p-3.5 border-4 border-red-600 shadow-lg">
                  <QrCode className="h-40 w-40 text-slate-900" />
                </div>
                <span className="mt-2 text-[10px] font-mono text-slate-300">
                  RUPP-BURSAR-{selectedStudent.admissionNumber}-{generatedInvoiceNo}
                </span>
              </div>

              <button
                type="button"
                onClick={async () => {
                  await api.recordPayment(1, calculatedTuitionUSD, 'ABA', `KHQR-REG-${Date.now().toString().slice(-6)}`);
                  setShowPaymentModal(false);
                  setRegistrationMessage({
                    type: 'success',
                    text: `Payment of $${calculatedTuitionUSD.toFixed(2)} verified! Course registration fully finalized.`
                  });
                }}
                className="mt-5 w-full flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-red-600 to-rose-600 py-3 text-xs font-black text-white shadow-lg shadow-red-600/30 hover:brightness-110 active:scale-98 transition-all"
              >
                <Sparkles className="h-4 w-4" />
                <span>Simulate Instant KHQR Scan & Pay</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
