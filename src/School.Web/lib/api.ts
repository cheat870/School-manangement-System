import { Student, Teacher, SchoolClass, Subject, AttendanceRecord, Exam, GradeRecord, StudentInvoice, Payment, Announcement, DashboardStats, User } from './types';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api/v1';

// Initial state data for immediate client-side demo if server is offline
let mockStudents: Student[] = [
  {
    id: 1,
    admissionNumber: 'STU-2025-0001',
    khmerName: 'សេង តារា',
    englishName: 'Seng Dara',
    dateOfBirth: '2009-05-12',
    gender: 'Male',
    genderName: 'Male',
    phone: '011223344',
    address: 'ខណ្ឌដូនពេញ រាជធានីភ្នំពេញ (Daun Penh)',
    guardianName: 'សេង សុខុម',
    guardianPhone: '012998877',
    guardianRelationship: 'ឪពុក (Father)',
    status: 'Active',
    statusName: 'Active',
    currentClassName: '10A',
    currentClassId: 1,
    createdAtUtc: new Date().toISOString()
  },
  {
    id: 2,
    admissionNumber: 'STU-2025-0002',
    khmerName: 'រ័ត្ន ធីតា',
    englishName: 'Roth Thida',
    dateOfBirth: '2009-08-20',
    gender: 'Female',
    genderName: 'Female',
    phone: '011556677',
    address: 'ខណ្ឌទួលគោក រាជធានីភ្នំពេញ (Toul Kork)',
    guardianName: 'រ័ត្ន វិសាល',
    guardianPhone: '012445566',
    guardianRelationship: 'ឪពុក (Father)',
    status: 'Active',
    statusName: 'Active',
    currentClassName: '10A',
    currentClassId: 1,
    createdAtUtc: new Date().toISOString()
  },
  {
    id: 3,
    admissionNumber: 'STU-2025-0003',
    khmerName: 'ម៉ៅ វីរៈ',
    englishName: 'Mao Virak',
    dateOfBirth: '2009-03-15',
    gender: 'Male',
    genderName: 'Male',
    phone: '011889900',
    address: 'ខណ្ឌចំការមន រាជធានីភ្នំពេញ (Chamkarmon)',
    guardianName: 'ម៉ៅ សុផល',
    guardianPhone: '012223311',
    guardianRelationship: 'ឪពុក (Father)',
    status: 'Active',
    statusName: 'Active',
    currentClassName: '10A',
    currentClassId: 1,
    createdAtUtc: new Date().toISOString()
  },
  {
    id: 4,
    admissionNumber: 'STU-2025-0004',
    khmerName: 'ហេង ចិន្តា',
    englishName: 'Heng Chenda',
    dateOfBirth: '2009-11-02',
    gender: 'Female',
    genderName: 'Female',
    phone: '011334455',
    address: 'ខណ្ឌបឹងកេងកង រាជធានីភ្នំពេញ (BKK)',
    guardianName: 'ហេង សំបូរ',
    guardianPhone: '012332211',
    guardianRelationship: 'ម្តាយ (Mother)',
    status: 'Active',
    statusName: 'Active',
    currentClassName: '10B',
    currentClassId: 2,
    createdAtUtc: new Date().toISOString()
  },
  {
    id: 5,
    admissionNumber: 'STU-2025-0005',
    khmerName: 'ស៊ុន សុភា',
    englishName: 'Sun Sophear',
    dateOfBirth: '2008-04-18',
    gender: 'Female',
    genderName: 'Female',
    phone: '011778899',
    address: 'ខណ្ឌសែនសុខ រាជធានីភ្នំពេញ (Sen Sok)',
    guardianName: 'ស៊ុន សុភាព',
    guardianPhone: '012776655',
    guardianRelationship: 'ឪពុក (Father)',
    status: 'Active',
    statusName: 'Active',
    currentClassName: '11A',
    currentClassId: 3,
    createdAtUtc: new Date().toISOString()
  },
  {
    id: 6,
    admissionNumber: 'STU-2025-0006',
    khmerName: 'ជា សុភ័ក្ត្រ',
    englishName: 'Chea Sopheak',
    dateOfBirth: '2007-01-25',
    gender: 'Male',
    genderName: 'Male',
    phone: '011990011',
    address: 'ខណ្ឌជ្រោយចង្វារ រាជធានីភ្នំពេញ (Chroy Changvar)',
    guardianName: 'ជា វ៉ាន់នី',
    guardianPhone: '012990088',
    guardianRelationship: 'ម្តាយ (Mother)',
    status: 'Active',
    statusName: 'Active',
    currentClassName: '12A',
    currentClassId: 4,
    createdAtUtc: new Date().toISOString()
  }
];

let mockTeachers: Teacher[] = [
  {
    id: 1,
    employeeNumber: 'TEA-2025-0001',
    khmerName: 'សុខ សំណាង',
    englishName: 'Sok Samnang',
    email: 'sok.samnang@school.edu.kh',
    phone: '012111222',
    department: 'គណិតវិទ្យា (Mathematics)',
    specialization: 'Pure Mathematics',
    status: 'Active',
    statusName: 'Active',
    hireDate: '2020-09-01',
    assignedClasses: ['10A (Homeroom)', '10B', '11A'],
    assignedSubjects: ['គណិតវិទ្យា (Mathematics)'],
    activeWorkloadHours: 18
  },
  {
    id: 2,
    employeeNumber: 'TEA-2025-0002',
    khmerName: 'ចាន់ ពិសិដ្ឋ',
    englishName: 'Chan Piseth',
    email: 'chan.piseth@school.edu.kh',
    phone: '012333444',
    department: 'អក្សរសាស្ត្រខ្មែរ (Khmer Literature)',
    specialization: 'Khmer Culture & Literature',
    status: 'Active',
    statusName: 'Active',
    hireDate: '2019-10-01',
    assignedClasses: ['10B (Homeroom)', '10A'],
    assignedSubjects: ['អក្សរសាស្ត្រខ្មែរ (Khmer Literature)'],
    activeWorkloadHours: 16
  },
  {
    id: 3,
    employeeNumber: 'TEA-2025-0003',
    khmerName: 'កែវ មុន្នី',
    englishName: 'Keo Mony',
    email: 'keo.mony@school.edu.kh',
    phone: '012555666',
    department: 'រូបវិទ្យា (Physics)',
    specialization: 'Applied Physics',
    status: 'Active',
    statusName: 'Active',
    hireDate: '2021-11-01',
    assignedClasses: ['11A (Homeroom)', '10A', '12A'],
    assignedSubjects: ['រូបវិទ្យា (Physics)'],
    activeWorkloadHours: 15
  },
  {
    id: 4,
    employeeNumber: 'TEA-2025-0004',
    khmerName: 'លី ស្រីមុំ',
    englishName: 'Ly Sreymom',
    email: 'ly.sreymom@school.edu.kh',
    phone: '012777888',
    department: 'ភាសាបរទេស (English)',
    specialization: 'TESOL',
    status: 'Active',
    statusName: 'Active',
    hireDate: '2022-01-15',
    assignedClasses: ['12A (Homeroom)', '10A', '10B'],
    assignedSubjects: ['ភាសាអង់គ្លេស (English)'],
    activeWorkloadHours: 16
  }
];

let mockClasses: SchoolClass[] = [
  { id: 1, name: '10A', gradeLevel: 'ថ្នាក់ទី១០ (Grade 10)', academicYearId: 1, academicYearName: '2025-2026', homeroomTeacherName: 'សុខ សំណាង', roomNumber: 'A-201', capacity: 40, enrolledStudentCount: 38 },
  { id: 2, name: '10B', gradeLevel: 'ថ្នាក់ទី១០ (Grade 10)', academicYearId: 1, academicYearName: '2025-2026', homeroomTeacherName: 'ចាន់ ពិសិដ្ឋ', roomNumber: 'A-202', capacity: 40, enrolledStudentCount: 36 },
  { id: 3, name: '11A', gradeLevel: 'ថ្នាក់ទី១១ (Grade 11)', academicYearId: 1, academicYearName: '2025-2026', homeroomTeacherName: 'កែវ មុន្នី', roomNumber: 'B-101', capacity: 40, enrolledStudentCount: 35 },
  { id: 4, name: '12A', gradeLevel: 'ថ្នាក់ទី១២ (Grade 12)', academicYearId: 1, academicYearName: '2025-2026', homeroomTeacherName: 'លី ស្រីមុំ', roomNumber: 'C-301', capacity: 40, enrolledStudentCount: 32 }
];

let mockInvoices: StudentInvoice[] = [
  {
    id: 1,
    invoiceNumber: 'INV-2025-0001',
    studentId: 1,
    studentNameKhmer: 'សេង តារា',
    studentNameEnglish: 'Seng Dara',
    admissionNumber: 'STU-2025-0001',
    feeCategoryId: 1,
    feeCategoryName: 'ថ្លៃសិក្សាឆមាសទី១ (Semester 1 Tuition)',
    amount: 350,
    discountAmount: 0,
    totalAmount: 350,
    paidAmount: 350,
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
    admissionNumber: 'STU-2025-0002',
    feeCategoryId: 1,
    feeCategoryName: 'ថ្លៃសិក្សាឆមាសទី១ (Semester 1 Tuition)',
    amount: 350,
    discountAmount: 0,
    totalAmount: 350,
    paidAmount: 200,
    remainingAmount: 150,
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
    admissionNumber: 'STU-2025-0003',
    feeCategoryId: 1,
    feeCategoryName: 'ថ្លៃសិក្សាឆមាសទី១ (Semester 1 Tuition)',
    amount: 350,
    discountAmount: 0,
    totalAmount: 350,
    paidAmount: 0,
    remainingAmount: 350,
    dueDate: '2025-11-15',
    status: 'Unpaid',
    statusName: 'Unpaid',
    createdAtUtc: new Date().toISOString()
  }
];

let mockAnnouncements: Announcement[] = [
  {
    id: 1,
    titleKhmer: 'ស្វាគមន៍ការបើកបវេសនកាលឆ្នាំសិក្សា ២០២៥-២០២៦',
    titleEnglish: 'Welcome to Academic Year 2025-2026',
    contentKhmer: 'គណៈគ្រប់គ្រងសាលា សូមថ្លែងអំណរគុណដល់លោកគ្រូ អ្នកគ្រូ មាតាបិតា និងសិស្សានុសិស្សទាំងអស់សម្រាប់ការចូលរួមក្នុងឆ្នាំសិក្សាថ្មី។',
    contentEnglish: 'The school management welcomes all teachers, parents, and students to the new academic year. Let\'s make it a great year!',
    targetRole: 'All',
    isPinned: true,
    publishedAtUtc: '2025-10-01T08:00:00Z',
    authorName: 'Admin'
  },
  {
    id: 2,
    titleKhmer: 'កាលវិភាគប្រឡងឆមាសទី១',
    titleEnglish: 'Semester 1 Exam Schedule Announcement',
    contentKhmer: 'ការប្រឡងឆមាសទី១ នឹងចាប់ផ្តើមពីថ្ងៃទី ១៥ ខែកុម្ភៈ។ សូមសិស្សានុសិស្សទាំងអស់រៀបចំខ្លួនឱ្យបានរួចរាល់។',
    contentEnglish: 'First semester examinations will commence from February 15. All students are advised to prepare accordingly.',
    targetRole: 'All',
    isPinned: false,
    publishedAtUtc: '2025-11-10T10:30:00Z',
    authorName: 'Admin'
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
            email: 'admin@school.edu.kh',
            fullNameKhmer: 'អ្នកគ្រប់គ្រង ប្រព័ន្ធ',
            fullNameEnglish: 'System Administrator',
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
      admissionNumber: `STU-2025-000${mockStudents.length + 1}`,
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
      status: 'Active',
      statusName: 'Active',
      currentClassName: '10A',
      currentClassId: 1,
      createdAtUtc: new Date().toISOString()
    };
    mockStudents = [newStudent, ...mockStudents];
    return { success: true, data: newStudent };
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
