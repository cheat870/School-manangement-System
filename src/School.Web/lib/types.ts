export type UserRole =
  | 'SuperAdmin'
  | 'SchoolAdmin'
  | 'Principal'
  | 'Teacher'
  | 'Accountant'
  | 'Registrar'
  | 'Student'
  | 'Parent';

export interface User {
  id: number;
  username: string;
  email: string;
  fullNameKhmer: string;
  fullNameEnglish: string;
  phone?: string;
  role: UserRole;
  roleName: string;
  isActive: boolean;
  studentId?: number;
  teacherId?: number;
  permissions: string[];
}

export interface Student {
  id: number;
  admissionNumber: string;
  khmerName: string;
  englishName?: string;
  dateOfBirth?: string;
  gender: 'Male' | 'Female' | 'Other';
  genderName: string;
  phone?: string;
  email?: string;
  address?: string;
  guardianName?: string;
  guardianPhone?: string;
  guardianRelationship?: string;
  photoUrl?: string;
  status: 'Active' | 'Inactive' | 'Graduated' | 'Suspended' | 'Transferred';
  statusName: string;
  currentClassName?: string;
  currentClassId?: number;
  createdAtUtc: string;
}

export interface Teacher {
  id: number;
  employeeNumber: string;
  khmerName: string;
  englishName?: string;
  email?: string;
  phone?: string;
  department?: string;
  specialization?: string;
  status: 'Active' | 'OnLeave' | 'Terminated' | 'Retired';
  statusName: string;
  hireDate?: string;
  assignedClasses: string[];
  assignedSubjects: string[];
  activeWorkloadHours: number;
}

export interface SchoolClass {
  id: number;
  name: string;
  gradeLevel: string;
  academicYearId: number;
  academicYearName: string;
  homeroomTeacherId?: number;
  homeroomTeacherName?: string;
  roomNumber?: string;
  capacity: number;
  enrolledStudentCount: number;
}

export interface Subject {
  id: number;
  code: string;
  khmerName: string;
  englishName?: string;
  creditHours: number;
  isActive: boolean;
}

export interface AttendanceRecord {
  id: number;
  studentId: number;
  studentNameKhmer: string;
  studentNameEnglish?: string;
  admissionNumber: string;
  classId: number;
  className: string;
  attendanceDate: string;
  status: 'Present' | 'Absent' | 'Late' | 'Excused';
  statusName: string;
  remarks?: string;
}

export interface Exam {
  id: number;
  name: string;
  classId: number;
  className: string;
  subjectId: number;
  subjectName: string;
  academicYearId: number;
  academicYearName: string;
  examDate: string;
  maximumScore: number;
  weightPercentage: number;
  gradedStudentCount: number;
  averageScore: number;
}

export interface GradeRecord {
  id: number;
  examId: number;
  examName: string;
  studentId: number;
  studentNameKhmer: string;
  studentNameEnglish?: string;
  admissionNumber: string;
  score: number;
  maximumScore: number;
  percentage: number;
  gradeLetter: string;
  remarks?: string;
}

export interface StudentInvoice {
  id: number;
  invoiceNumber: string;
  studentId: number;
  studentNameKhmer: string;
  studentNameEnglish?: string;
  admissionNumber: string;
  feeCategoryId: number;
  feeCategoryName: string;
  amount: number;
  discountAmount: number;
  totalAmount: number;
  paidAmount: number;
  remainingAmount: number;
  dueDate: string;
  status: 'Unpaid' | 'PartiallyPaid' | 'Paid' | 'Cancelled';
  statusName: string;
  remarks?: string;
  createdAtUtc: string;
}

export interface Payment {
  id: number;
  receiptNumber: string;
  invoiceId: number;
  invoiceNumber: string;
  studentId: number;
  studentNameKhmer: string;
  studentNameEnglish?: string;
  admissionNumber: string;
  amount: number;
  paymentMethod: 'Cash' | 'ABA' | 'BankTransfer' | 'Wing' | 'CreditCard';
  referenceCode?: string;
  paidAtUtc: string;
  recordedByName: string;
  remarks?: string;
}

export interface Announcement {
  id: number;
  titleKhmer: string;
  titleEnglish: string;
  contentKhmer: string;
  contentEnglish: string;
  targetRole: string;
  isPinned: boolean;
  publishedAtUtc: string;
  authorName: string;
}

export interface DashboardStats {
  totalStudents: number;
  totalTeachers: number;
  totalClasses: number;
  totalSubjects: number;
  todayAttendanceRate: number;
  totalRevenue: number;
  outstandingTuition: number;
  activeAnnouncementsCount: number;
  revenueChart: { month: string; collected: number; invoiced: number }[];
  attendanceWeeklyChart: { day: string; present: number; absent: number; late: number }[];
  recentActivities: { title: string; description: string; timeAgo: string; type: string }[];
}
