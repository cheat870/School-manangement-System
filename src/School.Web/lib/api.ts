import { Student, Teacher, SchoolClass, Subject, AttendanceRecord, Exam, GradeRecord, StudentInvoice, Payment, Announcement, DashboardStats, User } from './types';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api/v1';

// Initial state data for immediate client-side demo if server is offline
let mockStudents: Student[] = [
  {
    id: 1,
    admissionNumber: 'U-2022-0045',
    khmerName: 'សេង តារា',
    englishName: 'Seng Dara',
    dateOfBirth: '2003-05-12',
    gender: 'Male',
    genderName: 'Male',
    phone: '011223344',
    address: 'ខណ្ឌដូនពេញ រាជធានីភ្នំពេញ (Daun Penh)',
    guardianName: 'សេង សុខុម',
    guardianPhone: '012998877',
    guardianRelationship: 'ឪពុក (Father)',
    photoUrl: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&q=80&w=256',
    status: 'Active',
    statusName: 'Active',
    currentClassName: 'CS-Y3-M1',
    currentClassId: 1,
    createdAtUtc: new Date().toISOString()
  },
  {
    id: 2,
    admissionNumber: 'U-2022-0078',
    khmerName: 'រ័ត្ន ធីតា',
    englishName: 'Roth Thida',
    dateOfBirth: '2003-08-20',
    gender: 'Female',
    genderName: 'Female',
    phone: '011556677',
    address: 'ខណ្ឌទួលគោក រាជធានីភ្នំពេញ (Toul Kork)',
    guardianName: 'រ័ត្ន វិសាល',
    guardianPhone: '012445566',
    guardianRelationship: 'ឪពុក (Father)',
    photoUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=256',
    status: 'Active',
    statusName: 'Active',
    currentClassName: 'CS-Y3-M1',
    currentClassId: 1,
    createdAtUtc: new Date().toISOString()
  },
  {
    id: 3,
    admissionNumber: 'U-2022-0102',
    khmerName: 'ម៉ៅ វីរៈ',
    englishName: 'Mao Virak',
    dateOfBirth: '2003-03-15',
    gender: 'Male',
    genderName: 'Male',
    phone: '011889900',
    address: 'ខណ្ឌចំការមន រាជធានីភ្នំពេញ (Chamkarmon)',
    guardianName: 'ម៉ៅ សុផល',
    guardianPhone: '012223311',
    guardianRelationship: 'ឪពុក (Father)',
    photoUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=256',
    status: 'Active',
    statusName: 'Active',
    currentClassName: 'CS-Y3-M1',
    currentClassId: 1,
    createdAtUtc: new Date().toISOString()
  },
  {
    id: 4,
    admissionNumber: 'U-2023-0019',
    khmerName: 'ហេង ចិន្តា',
    englishName: 'Heng Chenda',
    dateOfBirth: '2004-11-02',
    gender: 'Female',
    genderName: 'Female',
    phone: '011334455',
    address: 'ខណ្ឌបឹងកេងកង រាជធានីភ្នំពេញ (BKK)',
    guardianName: 'ហេង សំបូរ',
    guardianPhone: '012332211',
    guardianRelationship: 'ម្តាយ (Mother)',
    photoUrl: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&q=80&w=256',
    status: 'Active',
    statusName: 'Active',
    currentClassName: 'CS-Y3-M2',
    currentClassId: 2,
    createdAtUtc: new Date().toISOString()
  },
  {
    id: 5,
    admissionNumber: 'U-2021-0067',
    khmerName: 'ស៊ុន សុភា',
    englishName: 'Sun Sophear',
    dateOfBirth: '2002-04-18',
    gender: 'Female',
    genderName: 'Female',
    phone: '011778899',
    address: 'ខណ្ឌសែនសុខ រាជធានីភ្នំពេញ (Sen Sok)',
    guardianName: 'ស៊ុន សុភាព',
    guardianPhone: '012776655',
    guardianRelationship: 'ឪពុក (Father)',
    photoUrl: 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&q=80&w=256',
    status: 'Active',
    statusName: 'Active',
    currentClassName: 'IT-Y2-A',
    currentClassId: 3,
    createdAtUtc: new Date().toISOString()
  },
  {
    id: 6,
    admissionNumber: 'U-2022-0215',
    khmerName: 'ជា សុភ័ក្ត្រ',
    englishName: 'Chea Sopheak',
    dateOfBirth: '2003-01-25',
    gender: 'Male',
    genderName: 'Male',
    phone: '011990011',
    address: 'ខណ្ឌជ្រោយចង្វារ រាជធានីភ្នំពេញ (Chroy Changvar)',
    guardianName: 'ជា វ៉ាន់នី',
    guardianPhone: '012990088',
    guardianRelationship: 'ម្តាយ (Mother)',
    photoUrl: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&q=80&w=256',
    status: 'Active',
    statusName: 'Active',
    currentClassName: 'BA-Y4-Grad',
    currentClassId: 4,
    createdAtUtc: new Date().toISOString()
  }
];

let mockTeachers: Teacher[] = [
  {
    id: 1,
    employeeNumber: 'PROF-2025-001',
    khmerName: 'បណ្ឌិត ឡាយ សុវណ្ណ',
    englishName: 'Dr. Sovann Lay (Ph.D.)',
    email: 'lay.sovann@rupp.edu.kh',
    phone: '012111222',
    department: 'មហាវិទ្យាល័យវិទ្យាសាស្ត្រ (Computer Science)',
    specialization: 'Artificial Intelligence & Distributed Systems',
    status: 'Active',
    statusName: 'Active',
    hireDate: '2018-09-01',
    assignedClasses: ['CS-Y3-M1 (Advisor)', 'CS-Y3-M2'],
    assignedSubjects: ['រចនាសម្ព័ន្ធទិន្នន័យ (CS201)', 'មូលដ្ឋានទិន្នន័យ (CS301)'],
    activeWorkloadHours: 18
  },
  {
    id: 2,
    employeeNumber: 'PROF-2025-002',
    khmerName: 'សាស្ត្រាចារ្យរង កែវ ចរិយា',
    englishName: 'Assoc. Prof. Chariya Keo',
    email: 'keo.chariya@rupp.edu.kh',
    phone: '012333444',
    department: 'មហាវិទ្យាល័យពាណិជ្ជកម្ម និងសេដ្ឋកិច្ច (Finance)',
    specialization: 'Corporate Finance & Auditing',
    status: 'Active',
    statusName: 'Active',
    hireDate: '2016-10-01',
    assignedClasses: ['BA-Y4-Grad (Advisor)'],
    assignedSubjects: ['គោលការណ៍គណនេយ្យ (BUS102)'],
    activeWorkloadHours: 16
  },
  {
    id: 3,
    employeeNumber: 'PROF-2025-003',
    khmerName: 'បណ្ឌិត ហេង វុទ្ធី',
    englishName: 'Dr. Vuthy Heng (Ph.D.)',
    email: 'heng.vuthy@rupp.edu.kh',
    phone: '012555666',
    department: 'មហាវិទ្យាល័យវិស្វកម្ម (Telecom & Network)',
    specialization: 'Cloud Infrastructure & Cybersecurity',
    status: 'Active',
    statusName: 'Active',
    hireDate: '2019-11-01',
    assignedClasses: ['IT-Y2-A (Advisor)'],
    assignedSubjects: ['គណិតវិទ្យាវិស្វកម្ម (MATH101)'],
    activeWorkloadHours: 15
  },
  {
    id: 4,
    employeeNumber: 'PROF-2025-004',
    khmerName: 'សាស្ត្រាចារ្យ ម៉ម សុភ័ក្ត្រ',
    englishName: 'Lecturer Sopheak Mom (M.Ed.)',
    email: 'mom.sopheak@rupp.edu.kh',
    phone: '012777888',
    department: 'វិទ្យាស្ថានភាសាបរទេស (IFL)',
    specialization: 'Academic English & Linguistics',
    status: 'Active',
    statusName: 'Active',
    hireDate: '2021-01-15',
    assignedClasses: ['CS-Y3-M1', 'CS-Y3-M2'],
    assignedSubjects: ['ភាសាអង់គ្លេសវិជ្ជាជីវៈ (ENG201)'],
    activeWorkloadHours: 16
  }
];

let mockClasses: SchoolClass[] = [
  { id: 1, name: 'CS-Y3-M1', gradeLevel: 'បរិញ្ញាបត្រ វិទ្យាសាស្ត្រកុំព្យូទ័រ ឆ្នាំទី៣ (B.Sc. CS Year 3)', academicYearId: 1, academicYearName: '2025-2026', homeroomTeacherName: 'បណ្ឌិត ឡាយ សុវណ្ណ', roomNumber: 'Hall-302', capacity: 45, enrolledStudentCount: 38 },
  { id: 2, name: 'CS-Y3-M2', gradeLevel: 'បរិញ្ញាបត្រ វិទ្យាសាស្ត្រកុំព្យូទ័រ ឆ្នាំទី៣ (B.Sc. CS Year 3)', academicYearId: 1, academicYearName: '2025-2026', homeroomTeacherName: 'បណ្ឌិត ឡាយ សុវណ្ណ', roomNumber: 'Lab-104', capacity: 35, enrolledStudentCount: 30 },
  { id: 3, name: 'IT-Y2-A', gradeLevel: 'បរិញ្ញាបត្រ បច្ចេកវិទ្យាព័ត៌មាន ឆ្នាំទី២ (B.Sc. IT Year 2)', academicYearId: 1, academicYearName: '2025-2026', homeroomTeacherName: 'បណ្ឌិត ហេង វុទ្ធី', roomNumber: 'STEM-201', capacity: 40, enrolledStudentCount: 35 },
  { id: 4, name: 'BA-Y4-Grad', gradeLevel: 'បរិញ្ញាបត្រ គ្រប់គ្រងពាណិជ្ជកម្ម ឆ្នាំទី៤ (B.B.A. Year 4)', academicYearId: 1, academicYearName: '2025-2026', homeroomTeacherName: 'សាស្ត្រាចារ្យរង កែវ ចរិយា', roomNumber: 'Biz-405', capacity: 50, enrolledStudentCount: 42 }
];

let mockInvoices: StudentInvoice[] = [
  {
    id: 1,
    invoiceNumber: 'INV-2025-0001',
    studentId: 1,
    studentNameKhmer: 'សេង តារា',
    studentNameEnglish: 'Seng Dara',
    admissionNumber: 'U-2022-0045',
    feeCategoryId: 1,
    feeCategoryName: 'ថ្លៃសិក្សាឆមាសទី១ (Semester 1 Tuition - 15 Credits)',
    amount: 450,
    discountAmount: 0,
    totalAmount: 450,
    paidAmount: 450,
    remainingAmount: 0,
    dueDate: '2025-11-15',
    status: 'Paid',
    statusName: 'Paid',
    createdAtUtc: new Date().toISOString()
  },
  {
    id: 2,
    invoiceNumber: 'INV-2025-0002',
    studentId: 2,
    studentNameKhmer: 'រ័ត្ន ធីតា',
    studentNameEnglish: 'Roth Thida',
    admissionNumber: 'U-2022-0078',
    feeCategoryId: 1,
    feeCategoryName: 'ថ្លៃសិក្សាឆមាសទី១ (Semester 1 Tuition - 15 Credits)',
    amount: 450,
    discountAmount: 0,
    totalAmount: 450,
    paidAmount: 250,
    remainingAmount: 200,
    dueDate: '2025-11-15',
    status: 'PartiallyPaid',
    statusName: 'PartiallyPaid',
    createdAtUtc: new Date().toISOString()
  },
  {
    id: 3,
    invoiceNumber: 'INV-2025-0003',
    studentId: 3,
    studentNameKhmer: 'ម៉ៅ វីរៈ',
    studentNameEnglish: 'Mao Virak',
    admissionNumber: 'U-2022-0102',
    feeCategoryId: 1,
    feeCategoryName: 'ថ្លៃសិក្សាឆមាសទី១ (Semester 1 Tuition - 15 Credits)',
    amount: 450,
    discountAmount: 0,
    totalAmount: 450,
    paidAmount: 0,
    remainingAmount: 450,
    dueDate: '2025-11-15',
    status: 'Unpaid',
    statusName: 'Unpaid',
    createdAtUtc: new Date().toISOString()
  }
];

let mockAnnouncements: Announcement[] = [
  {
    id: 1,
    titleKhmer: 'ស្វាគមន៍និស្សិតថ្មីចូលសិក្សាឆ្នាំសិក្សា ២០២៥-២០២៦',
    titleEnglish: 'Welcome to RUPP Academic Year 2025-2026',
    contentKhmer: 'សាកលវិទ្យាល័យភូមិន្ទភ្នំពេញ សូមស្វាគមន៍យ៉ាងកក់ក្តៅចំពោះសាស្ត្រាចារ្យ និងនិស្សិតទាំងអស់ក្នុងការចាប់ផ្តើមឆ្នាំសិក្សាថ្មី។',
    contentEnglish: 'The Royal University of Phnom Penh warmly welcomes all professors, researchers, and university students to the 2025-2026 academic year.',
    targetRole: 'All',
    isPinned: true,
    publishedAtUtc: '2025-10-01T08:00:00Z',
    authorName: 'RUPP Admin'
  },
  {
    id: 2,
    titleKhmer: 'កាលវិភាគចុះឈ្មោះមុខវិជ្ជា និងក្រេឌីតឆមាសទី១',
    titleEnglish: 'Course Registration & Add/Drop Period - Semester 1',
    contentKhmer: 'ការិយាល័យសិក្សា សូមជូនដំណឹងដល់និស្សិតគ្រប់ដេប៉ាតឺម៉ង់ ឱ្យមកបំពេញការចុះឈ្មោះក្រេឌីតមុខវិជ្ជាឆមាសទី១ តាមប្រព័ន្ធអនឡាញ។',
    contentEnglish: 'The Academic Affairs Office announces that course and credit registration for Semester 1 is open via the student portal.',
    targetRole: 'All',
    isPinned: false,
    publishedAtUtc: '2025-10-05T10:30:00Z',
    authorName: 'Academic Affairs'
  }
];

export const api = {
  async login(username: string, password: string) {
    try {
      const res = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });
      if (res.ok) return await res.json();
    } catch {}

    // Fallback authentication check for demo
    if (username === 'admin' && password === 'Admin@123') {
      return {
        success: true,
        data: {
          accessToken: 'mock-jwt-token',
          user: {
            id: 1,
            username: 'admin',
            email: 'admin@rupp.edu.kh',
            fullNameKhmer: 'អ្នកគ្រប់គ្រង សាកលវិទ្យាល័យ',
            fullNameEnglish: 'University Administrator',
            role: 'SuperAdmin',
            roleName: 'SuperAdmin',
            isActive: true,
            permissions: ['*']
          }
        }
      };
    }
    return { success: false, error: { message: 'Invalid username or password' } };
  },

  async getDashboardStats(): Promise<{ success: boolean; data: DashboardStats }> {
    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('sms_token') : null;
      const res = await fetch(`${API_BASE}/dashboard/stats`, {
        headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) }
      });
      if (res.ok) return await res.json();
    } catch {}

    return {
      success: true,
      data: {
        totalStudents: mockStudents.length,
        totalTeachers: mockTeachers.length,
        totalClasses: mockClasses.length,
        totalSubjects: 7,
        todayAttendanceRate: 98.4,
        totalRevenue: mockInvoices.reduce((sum, i) => sum + i.paidAmount, 0),
        outstandingTuition: mockInvoices.reduce((sum, i) => sum + i.remainingAmount, 0),
        activeAnnouncementsCount: mockAnnouncements.length,
        revenueChart: [
          { month: 'Nov', collected: 12500, invoiced: 15000 },
          { month: 'Dec', collected: 18200, invoiced: 20000 },
          { month: 'Jan', collected: 24000, invoiced: 25000 },
          { month: 'Feb', collected: 21500, invoiced: 22000 },
          { month: 'Mar', collected: 28000, invoiced: 29000 },
          { month: 'Apr', collected: 32500, invoiced: 34000 }
        ],
        attendanceWeeklyChart: [
          { day: 'Mon', present: 138, absent: 3, late: 2 },
          { day: 'Tue', present: 140, absent: 2, late: 1 },
          { day: 'Wed', present: 141, absent: 1, late: 1 },
          { day: 'Thu', present: 137, absent: 4, late: 2 },
          { day: 'Fri', present: 139, absent: 3, late: 1 }
        ],
        recentActivities: [
          { title: 'New Student Admission', description: 'Enrolled Seng Dara in Class 10A', timeAgo: '10m ago', type: 'create' },
          { title: 'Tuition Payment', description: 'Received $350 via ABA for INV-2025-0001', timeAgo: '45m ago', type: 'payment' },
          { title: 'Attendance Marked', description: 'Class 10A daily attendance submitted', timeAgo: '2h ago', type: 'attendance' }
        ]
      }
    };
  },

  async getStudents(search = ''): Promise<{ success: boolean; data: { items: Student[]; totalCount: number } }> {
    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('sms_token') : null;
      const res = await fetch(`${API_BASE}/students?search=${encodeURIComponent(search)}`, {
        headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) }
      });
      if (res.ok) return await res.json();
    } catch {}

    const filtered = search
      ? mockStudents.filter(
          s =>
            s.khmerName.toLowerCase().includes(search.toLowerCase()) ||
            (s.englishName && s.englishName.toLowerCase().includes(search.toLowerCase())) ||
            s.admissionNumber.toLowerCase().includes(search.toLowerCase())
        )
      : mockStudents;

    return {
      success: true,
      data: { items: filtered, totalCount: filtered.length }
    };
  },

  async createStudent(studentData: Partial<Student>): Promise<{ success: boolean; data: Student }> {
    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('sms_token') : null;
      const res = await fetch(`${API_BASE}/students`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify(studentData)
      });
      if (res.ok) return await res.json();
    } catch {}

    const newStudent: Student = {
      id: mockStudents.length + 1,
      admissionNumber: `U-2025-000${mockStudents.length + 1}`,
      khmerName: studentData.khmerName || '',
      englishName: studentData.englishName || '',
      gender: studentData.gender || 'Male',
      genderName: studentData.gender || 'Male',
      dateOfBirth: studentData.dateOfBirth,
      phone: studentData.phone,
      address: studentData.address,
      guardianName: studentData.guardianName,
      guardianPhone: studentData.guardianPhone,
      guardianRelationship: studentData.guardianRelationship,
      photoUrl: studentData.photoUrl || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&q=80&w=256',
      status: 'Active',
      statusName: 'Active',
      currentClassName: studentData.currentClassName || 'CS-Y3-M1',
      currentClassId: 1,
      createdAtUtc: new Date().toISOString()
    };
    mockStudents = [newStudent, ...mockStudents];
    return { success: true, data: newStudent };
  },

  async uploadStudentPhoto(studentId: number, photoUrl: string): Promise<{ success: boolean; data?: Student }> {
    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('sms_token') : null;
      const res = await fetch(`${API_BASE}/students/${studentId}/photo`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ photoUrl })
      });
      if (res.ok) return await res.json();
    } catch {}

    const student = mockStudents.find(s => s.id === studentId);
    if (student) {
      student.photoUrl = photoUrl;
      return { success: true, data: student };
    }
    return { success: false };
  },

  async getTeachers(): Promise<{ success: boolean; data: Teacher[] }> {
    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('sms_token') : null;
      const res = await fetch(`${API_BASE}/teachers`, {
        headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) }
      });
      if (res.ok) return await res.json();
    } catch {}

    return { success: true, data: mockTeachers };
  },

  async getClasses(): Promise<{ success: boolean; data: SchoolClass[] }> {
    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('sms_token') : null;
      const res = await fetch(`${API_BASE}/academics/classes`, {
        headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) }
      });
      if (res.ok) return await res.json();
    } catch {}

    return { success: true, data: mockClasses };
  },

  async getInvoices(): Promise<{ success: boolean; data: StudentInvoice[] }> {
    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('sms_token') : null;
      const res = await fetch(`${API_BASE}/finance/invoices`, {
        headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) }
      });
      if (res.ok) return await res.json();
    } catch {}

    return { success: true, data: mockInvoices };
  },

  async recordPayment(invoiceId: number, amount: number, paymentMethod: string, referenceCode?: string) {
    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('sms_token') : null;
      const res = await fetch(`${API_BASE}/finance/payments`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ invoiceId, amount, paymentMethod, referenceCode })
      });
      if (res.ok) return await res.json();
    } catch {}

    const invoice = mockInvoices.find(i => i.id === invoiceId);
    if (invoice) {
      invoice.paidAmount += amount;
      invoice.remainingAmount = Math.max(0, invoice.totalAmount - invoice.paidAmount);
      invoice.status = invoice.remainingAmount === 0 ? 'Paid' : 'PartiallyPaid';
      invoice.statusName = invoice.status;
    }

    const receipt: Payment = {
      id: Date.now(),
      receiptNumber: `REC-2025-${Math.floor(1000 + Math.random() * 9000)}`,
      invoiceId,
      invoiceNumber: invoice?.invoiceNumber || '',
      studentId: invoice?.studentId || 1,
      studentNameKhmer: invoice?.studentNameKhmer || '',
      studentNameEnglish: invoice?.studentNameEnglish,
      admissionNumber: invoice?.admissionNumber || '',
      amount,
      paymentMethod: paymentMethod as any,
      referenceCode,
      paidAtUtc: new Date().toISOString(),
      recordedByName: 'Admin',
      remarks: 'Payment received successfully'
    };

    return { success: true, data: receipt };
  },

  async getAnnouncements(): Promise<{ success: boolean; data: Announcement[] }> {
    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('sms_token') : null;
      const res = await fetch(`${API_BASE}/announcements`, {
        headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) }
      });
      if (res.ok) return await res.json();
    } catch {}

    return { success: true, data: mockAnnouncements };
  }
};
