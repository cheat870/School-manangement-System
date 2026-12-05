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
  currentGradeLevel?: string;
  currentClassId?: number;
  createdAtUtc: string;
}

export interface AcademicYear {
  id: number;
  name: string;
  startDate: string;
  endDate: string;
  isActive: boolean;
  classCount: number;
  studentCount: number;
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
  photoUrl?: string;
  assignedClasses: string[];
  assignedSubjects: string[];
  activeWorkloadHours: number;
  standardWorkloadHours?: number;
  overtimeHours?: number;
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
  teacherName?: string;
  enrolledCount?: number;
}

export interface StudentSubjectEnrollment {
  id: number;
  studentId: number;
  subjectId: number;
  code: string;
  khmerName: string;
  englishName?: string;
  creditHours: number;
  teacherName?: string;
  enrolledAtUtc: string;
}

export interface TimetableSlot {
  id: number;
  classId: number;
  className: string;
  subjectId: number;
  subjectCode?: string;
  subjectName: string;
  teacherId: number;
  teacherName: string;
  teacherPhotoUrl?: string;
  dayOfWeek: number | string;
  dayName: string;
  startTime: string;
  endTime: string;
  room?: string;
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

export interface SubjectGradeSummary {
  examId: number;
  subjectId: number;
  subjectCode: string;
  subjectNameKhmer: string;
  subjectNameEnglish?: string;
  score: number;
  maxScore: number;
  gradeLetter: string;
  remarks: string;
}

export interface StudentReportCard {
  studentId: number;
  admissionNumber: string;
  studentNameKhmer: string;
  studentNameEnglish?: string;
  className: string;
  gradeLevel?: string;
  academicYear: string;
  period?: string;
  subjectGrades: SubjectGradeSummary[];
  totalScore: number;
  totalMaxScore: number;
  gradingRuleLabel: string;
  averageScore: number;
  overallGrade: string;
  classRank: number;
  totalStudentsInClass: number;
  attendancePresentDays: number;
  attendanceAbsentDays: number;
}

export interface ClassSheetSubject {
  subjectId: number;
  code: string;
  khmerName: string;
  englishName?: string;
  maxScore: number;
}

export interface ClassSheetStudentRow {
  studentId: number;
  admissionNumber: string;
  khmerName: string;
  englishName?: string;
  classId?: number;
  className: string;
  gradeLevel?: string;
  scores: Record<number, number | null>;
  maxScores: Record<number, number>;
}

export interface ClassScoreSheet {
  classId?: number;
  className: string;
  period?: string;
  subjects: ClassSheetSubject[];
  students: ClassSheetStudentRow[];
}

export interface FeeCategory {
  id: number;
  name: string;
  description?: string;
  defaultAmount: number;
  isActive: boolean;
}

export interface DashboardStats {
  totalStudents: number;
  totalTeachers: number;
  totalClasses: number;
  totalSubjects: number;
  todayAttendanceRate: number;
  totalRevenue: number;
  outstandingTuition: number;
  schoolBudgetTotal: number;
  activeAnnouncementsCount: number;
  revenueChart: { month: string; collected: number; invoiced: number }[];
  attendanceWeeklyChart: { day: string; present: number; absent: number; late: number }[];
  gradeDistribution: { className: string; gradeLevel: string; studentCount: number; percent: number }[];
  recentActivities: { title: string; description: string; timeAgo: string; type: string }[];
}

export type PromoteAction = 'Promote' | 'Repeat' | 'Graduate';

export interface PromoteStudentItem {
  studentId: number;
  action: PromoteAction;
  targetClassId?: number | null;
}

export interface BulkPromoteRequest {
  sourceClassId: number;
  targetAcademicYearId?: number | null;
  students: PromoteStudentItem[];
}

export interface BulkPromoteResult {
  promotedCount: number;
  repeatedCount: number;
  graduatedCount: number;
  skippedCount: number;
  summaryMessage: string;
}

export interface BulkStudentImportItem {
  admissionNumber?: string | null;
  khmerName: string;
  englishName?: string | null;
  dateOfBirth?: string | null;
  gender: 'Male' | 'Female' | 'Other';
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  guardianName?: string | null;
  guardianPhone?: string | null;
  guardianRelationship?: string | null;
  classId?: number | null;
  className?: string | null;
}

export interface BulkStudentImportRequest {
  defaultClassId?: number | null;
  students: BulkStudentImportItem[];
}

export interface BulkStudentImportResult {
  createdCount: number;
  skippedCount: number;
  errors: string[];
  summaryMessage: string;
}

export interface PasswordResetNotification {
  notificationId: number;
  teacherId?: number;
  khmerName: string;
  email?: string;
  title: string;
  message: string;
  createdAtUtc: string;
  isRead: boolean;
}

export interface ClassSubjectScoreRule {
  classId: number;
  subjectId: number;
  code: string;
  khmerName: string;
  englishName?: string;
  creditHours: number;
  defaultMoeysMaxScore: number;
  maxScore: number;
  isCustomOverride: boolean;
}

export interface GradingScaleRule {
  id: number;
  gradeLetter: string;
  minScore: number;
  maxScore: number;
  gradePoint: number;
  descriptionKhmer: string;
  descriptionEnglish: string;
}

export interface ResetTeacherPasswordResult {
  teacherId: number;
  khmerName: string;
  username: string;
  email?: string;
  temporaryPassword: string;
}

export interface AttendanceSubmissionNotification {
  notificationId: number;
  classId: number;
  className: string;
  attendanceDate: string;
  submittedByName: string;
  totalStudents: number;
  presentCount: number;
  lateCount: number;
  absentCount: number;
  excusedCount: number;
  title: string;
  message: string;
  createdAtUtc: string;
  isRead: boolean;
}

export interface AttendanceSubmissionStatus {
  classId: number;
  attendanceDate: string;
  isSubmitted: boolean;
  isAcknowledged: boolean;
  submittedByName: string;
  submittedAtUtc?: string;
}

export interface StudentAttendanceCount {
  studentId: number;
  presentCount: number;
  lateCount: number;
  absentCount: number;
  excusedCount: number;
  totalCount: number;
}

export interface GradeSubmissionNotification {
  notificationId: number;
  classId: number;
  className: string;
  period: string;
  periodLabel: string;
  submittedByName: string;
  scoredStudentCount: number;
  totalStudentCount: number;
  title: string;
  message: string;
  createdAtUtc: string;
  isRead: boolean;
}

export interface GradeSubmissionStatus {
  classId: number;
  period: string;
  isSubmitted: boolean;
  submittedByName: string;
  submittedAtUtc?: string;
}

export interface TelegramSettings {
  enabled: boolean;
  hasBotToken: boolean;
  maskedBotToken?: string | null;
  chatId?: string | null;
  usingEnvironmentToken: boolean;
  usingEnvironmentChatId: boolean;
  notifyAuth: boolean;
  notifySubmissions: boolean;
  notifyRecords: boolean;
  lastError?: string | null;
  lastSentAtUtc?: string | null;
}

export interface TelegramDetectedChat {
  chatId: string;
  title: string;
  username?: string | null;
  type: string;
  lastMessage?: string | null;
}

export interface TelegramDetectResult {
  botUsername?: string | null;
  botName?: string | null;
  chats: TelegramDetectedChat[];
}

export interface AdminSecuritySettings {
  adminTwoFactorEnabled: boolean;
  adminNotificationEmail?: string | null;
  hasEmailWebhook: boolean;
  maskedEmailWebhookUrl?: string | null;
  hasEmailWebhookSecret: boolean;
  usingEnvironmentWebhook: boolean;
}
