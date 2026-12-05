import {
  Student,
  Teacher,
  SchoolClass,
  Subject,
  StudentSubjectEnrollment,
  TimetableSlot,
  AttendanceRecord,
  AttendanceSubmissionNotification,
  AttendanceSubmissionStatus,
  StudentAttendanceCount,
  GradeSubmissionNotification,
  GradeSubmissionStatus,
  Exam,
  GradeRecord,
  StudentReportCard,
  ClassScoreSheet,
  StudentInvoice,
  FeeCategory,
  Payment,
  Announcement,
  DashboardStats,
  AcademicYear,
  BulkPromoteRequest,
  BulkPromoteResult,
  BulkStudentImportRequest,
  BulkStudentImportResult,
  PasswordResetNotification,
  ResetTeacherPasswordResult,
  ClassSubjectScoreRule,
  GradingScaleRule,
  User,
  UserRole,
  TelegramSettings,
  TelegramDetectResult,
  AdminSecuritySettings
} from './types';
import {
  getCachedApiResponse,
  setCachedApiResponse,
  isCachedApiFresh,
  invalidateCachedPrefixes,
  enqueueOfflineMutation,
  getOfflineQueue,
  removeOfflineQueueItem
} from './offlineSync';
import { getCambodiaDateString } from './dateUtils';
import { formatStudentCode } from './studentUtils';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'https://school-api-jpx1.onrender.com/api/v1';

export interface ApiResult<T> {
  success: boolean;
  data?: T;
  message?: string;
  fromCache?: boolean;
  offlineQueued?: boolean;
  error?: { code?: string; message?: string; alertToken?: string };
}

const ROLE_LIST: UserRole[] = ['SuperAdmin', 'SchoolAdmin', 'Principal', 'Teacher', 'Accountant', 'Registrar', 'Student', 'Parent'];
const GENDER_LIST: Student['gender'][] = ['Male', 'Female', 'Other'];
const STUDENT_STATUS_LIST: Student['status'][] = ['Active', 'Inactive', 'Graduated', 'Suspended', 'Transferred'];
const TEACHER_STATUS_LIST: Teacher['status'][] = ['Active', 'OnLeave', 'Terminated', 'Retired'];
const ATTENDANCE_LIST: AttendanceRecord['status'][] = ['Present', 'Absent', 'Late', 'Excused'];
const INVOICE_STATUS_LIST: StudentInvoice['status'][] = ['Unpaid', 'PartiallyPaid', 'Paid', 'Cancelled'];
const PAYMENT_METHOD_MAP: Record<string, number> = {
  Cash: 0,
  BankTransfer: 1,
  ABA: 2,
  Wing: 3,
  CreditCard: 4,
  Cheque: 5
};

function normalizeUser(raw: any): User {
  const roleStr = (raw.roleName as UserRole) || ROLE_LIST[raw.role] || 'SuperAdmin';
  return {
    ...raw,
    role: roleStr,
    roleName: roleStr
  };
}

function normalizeStudent(raw: any): Student {
  const genderStr = (raw.genderName as Student['gender']) || GENDER_LIST[raw.gender] || 'Male';
  const statusStr = (raw.statusName as Student['status']) || STUDENT_STATUS_LIST[raw.status] || 'Active';
  return {
    ...raw,
    gender: genderStr,
    genderName: genderStr,
    status: statusStr,
    statusName: statusStr
  };
}

function normalizeTeacher(raw: any): Teacher {
  const statusStr = (raw.statusName as Teacher['status']) || TEACHER_STATUS_LIST[raw.status] || 'Active';
  return {
    ...raw,
    status: statusStr,
    statusName: statusStr,
    assignedClasses: raw.assignedClasses || [],
    assignedSubjects: raw.assignedSubjects || []
  };
}

function normalizeAttendance(raw: any): AttendanceRecord {
  const statusStr = (raw.statusName as AttendanceRecord['status']) || ATTENDANCE_LIST[raw.status] || 'Present';
  return {
    ...raw,
    status: statusStr,
    statusName: statusStr
  };
}

function normalizeInvoice(raw: any): StudentInvoice {
  const statusStr = (raw.statusName as StudentInvoice['status']) || INVOICE_STATUS_LIST[raw.status] || 'Paid';
  return {
    ...raw,
    status: statusStr,
    statusName: statusStr
  };
}

function getToken(): string | null {
  if (typeof window === 'undefined') return null;
  const tok = localStorage.getItem('sms_token');
  if (!tok || tok === 'mock-initial-token' || tok === 'mock-jwt-token') return null;
  return tok;
}

async function tryRefreshToken(): Promise<string | null> {
  if (typeof window === 'undefined') return null;
  const refreshToken = localStorage.getItem('sms_refresh_token');
  const accessToken = localStorage.getItem('sms_token') || '';
  if (!refreshToken) return null;

  try {
    const res = await fetch(`${API_BASE}/auth/refresh-token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ accessToken, refreshToken })
    });
    if (!res.ok) return null;
    const json = await res.json();
    if (json?.success && json?.data?.accessToken) {
      localStorage.setItem('sms_token', json.data.accessToken);
      if (json.data.refreshToken) {
        localStorage.setItem('sms_refresh_token', json.data.refreshToken);
      }
      if (json.data.user) {
        localStorage.setItem('sms_user', JSON.stringify(normalizeUser(json.data.user)));
      }
      return json.data.accessToken as string;
    }
  } catch {}
  return null;
}

const NON_QUEUEABLE_PATHS = new Set([
  '/auth/login',
  '/auth/verify-admin-otp',
  '/auth/resend-admin-otp',
  '/auth/admin-security-capture',
  '/auth/logout',
  '/auth/refresh-token',
  '/cloud-storage/sync'
]);

const DEFAULT_GET_FRESH_TTL_MS = 15_000;
const inFlightGets = new Map<string, Promise<ApiResult<any>>>();

function invalidateRelatedCaches(path: string): void {
  if (path.startsWith('/students')) {
    invalidateCachedPrefixes(['/students', '/dashboard', '/grades', '/academics/classes']);
  } else if (path.startsWith('/teachers')) {
    invalidateCachedPrefixes(['/teachers', '/dashboard', '/academics']);
  } else if (path.startsWith('/academics')) {
    invalidateCachedPrefixes(['/academics', '/dashboard', '/grades', '/students']);
  } else if (path.startsWith('/attendance')) {
    invalidateCachedPrefixes(['/attendance', '/dashboard']);
  } else if (path.startsWith('/grades')) {
    invalidateCachedPrefixes(['/grades', '/dashboard']);
  } else if (path.startsWith('/finance')) {
    invalidateCachedPrefixes(['/finance', '/dashboard']);
  } else if (path.startsWith('/announcements')) {
    invalidateCachedPrefixes(['/announcements', '/dashboard']);
  }
}

function getCachedOrDerived<T>(path: string): ApiResult<T> | null {
  const cached = getCachedApiResponse<ApiResult<T>>(path);
  if (cached && cached.success !== false) {
    return { ...cached, fromCache: true };
  }

  if (path.startsWith('/students?')) {
    const fullCached = getCachedApiResponse<ApiResult<{ items: any[]; totalCount: number }>>(
      '/students?search=&pageNumber=1&pageSize=200'
    );
    if (fullCached?.success && fullCached.data?.items) {
      const qs = path.split('?')[1] || '';
      const params = new URLSearchParams(qs);
      const clsId = params.get('classId');
      const q = (params.get('search') || '').toLowerCase().trim();
      let items = fullCached.data.items;
      if (clsId) {
        items = items.filter((st: any) => String(st.currentClassId) === clsId);
      }
      if (q) {
        items = items.filter(
          (st: any) =>
            (st.khmerName || '').toLowerCase().includes(q) ||
            (st.englishName || '').toLowerCase().includes(q) ||
            (st.admissionNumber || '').toLowerCase().includes(q)
        );
      }
      return {
        success: true,
        data: { items, totalCount: items.length } as unknown as T,
        fromCache: true
      };
    }
  }

  if (path.startsWith('/grades/class-sheet?')) {
    const qs = path.split('?')[1] || '';
    const params = new URLSearchParams(qs);
    const period = params.get('period');
    const fullCached =
      (period ? getCachedApiResponse<ApiResult<ClassScoreSheet>>(`/grades/class-sheet?period=${encodeURIComponent(period)}`) : null) ||
      getCachedApiResponse<ApiResult<ClassScoreSheet>>('/grades/class-sheet');
    if (fullCached?.success && fullCached.data) {
      const clsId = params.get('classId');
      const filteredStudents = clsId
        ? fullCached.data.students.filter((st) => String(st.classId) === clsId)
        : fullCached.data.students;
      return {
        success: true,
        data: { ...fullCached.data, students: filteredStudents } as unknown as T,
        fromCache: true
      };
    }
  }

  return null;
}

function handleOfflineFallback<T>(
  path: string,
  method: string,
  body?: BodyInit | null,
  errMessage?: string
): ApiResult<T> {
  if (method === 'GET') {
    const derived = getCachedOrDerived<T>(path);
    if (derived) return derived;

    if (path.startsWith('/attendance?') || path.startsWith('/attendance/student-counts')) {
      return { success: true, data: [] as unknown as T, fromCache: true };
    }

    return {
      success: false,
      error: {
        code: 'NETWORK_ERROR',
        message: errMessage || 'No internet connection and no cached data available yet.'
      }
    };
  }

  if (['POST', 'PUT', 'DELETE'].includes(method) && !NON_QUEUEABLE_PATHS.has(path)) {
    const bodyStr = typeof body === 'string' ? body : undefined;
    enqueueOfflineMutation(path, method, bodyStr);
    invalidateRelatedCaches(path);

    if (path.startsWith('/grades/class-sheet') && bodyStr) {
      try {
        const parsed = JSON.parse(bodyStr);
        const params = new URLSearchParams();
        if (parsed.classId && parsed.classId > 0) params.set('classId', String(parsed.classId));
        if (parsed.period) params.set('period', parsed.period);
        const key = params.toString() ? `/grades/class-sheet?${params.toString()}` : '/grades/class-sheet';
        const updatedSheet =
          getCachedApiResponse<ApiResult<ClassScoreSheet>>(key) ||
          getCachedApiResponse<ApiResult<ClassScoreSheet>>(`/grades/class-sheet?period=${encodeURIComponent(parsed.period || 'sem1')}`) ||
          getCachedApiResponse<ApiResult<ClassScoreSheet>>('/grades/class-sheet');
        if (updatedSheet?.data) {
          return {
            success: true,
            data: updatedSheet.data as unknown as T,
            offlineQueued: true,
            message: 'រក្សាទុកពិន្ទុក្នុងឧបករណ៍ (Offline) — នឹង Sync ស្វ័យប្រវត្តិពេលមាន Internet!'
          };
        }
      } catch {}
    }

    return {
      success: true,
      offlineQueued: true,
      message: 'រក្សាទុកក្នុងឧបករណ៍ (Offline) — នឹង Sync ស្វ័យប្រវត្តិពេលមាន Internet!'
    };
  }

  return {
    success: false,
    error: {
      code: 'NETWORK_ERROR',
      message: errMessage || 'Unable to connect to backend server.'
    }
  };
}

async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
  retried = false,
  cacheOptions?: { freshTtlMs?: number; forceRefresh?: boolean }
): Promise<ApiResult<T>> {
  const token = getToken();
  const method = (options.method || 'GET').toUpperCase();

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return handleOfflineFallback<T>(path, method, options.body, 'Offline mode active');
  }

  // Serve hot in-memory/local cache immediately for repeat tab switches within TTL
  const isAuthPath = path.startsWith('/auth/');
  const freshTtlMs = isAuthPath ? 0 : (cacheOptions?.freshTtlMs ?? DEFAULT_GET_FRESH_TTL_MS);
  if (method === 'GET' && !retried && !cacheOptions?.forceRefresh && freshTtlMs > 0) {
    if (isCachedApiFresh(path, freshTtlMs)) {
      const cached = getCachedApiResponse<ApiResult<T>>(path);
      if (cached && cached.success !== false) {
        return { ...cached, fromCache: true };
      }
    }
  }

  if (method === 'GET' && !retried) {
    const existingFlight = inFlightGets.get(path);
    if (existingFlight) {
      return existingFlight as Promise<ApiResult<T>>;
    }
  }

  const execute = async (): Promise<ApiResult<T>> => {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const hasCachedFallback = method === 'GET' && getCachedOrDerived<T>(path) !== null;
    const timeoutMs =
      method !== 'GET' || isAuthPath
        ? 45_000
        : hasCachedFallback
          ? 12_000
          : 25_000;
    const timeoutId = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;

    try {
      const res = await fetch(`${API_BASE}${path}`, {
        ...options,
        signal: controller ? controller.signal : options.signal,
        headers: {
          ...(options.body ? { 'Content-Type': 'application/json' } : {}),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(options.headers || {})
        }
      });
      if (timeoutId) clearTimeout(timeoutId);

      if (res.status === 401 && !retried) {
        const newToken = await tryRefreshToken();
        if (newToken) {
          return apiFetch<T>(path, options, true, cacheOptions);
        }
      }

      const text = await res.text();
      let json: any = null;
      try {
        json = text ? JSON.parse(text) : null;
      } catch {
        json = null;
      }

      if (!res.ok) {
        return {
          success: false,
          error: {
            code: json?.error?.code || `HTTP_${res.status}`,
            message: json?.error?.message || json?.message || `Server returned ${res.status}`,
            ...(json?.error?.alertToken ? { alertToken: json.error.alertToken } : {})
          }
        };
      }

      const result: ApiResult<T> = json ?? { success: true };
      if (method === 'GET' && result.success !== false && !isAuthPath) {
        setCachedApiResponse(path, result);
      } else if (method !== 'GET' && result.success !== false) {
        invalidateRelatedCaches(path);
      }
      return result;
    } catch (err: any) {
      if (timeoutId) clearTimeout(timeoutId);
      const errMsg = err?.name === 'AbortError' ? 'Request timed out' : err?.message;
      return handleOfflineFallback<T>(path, method, options.body, errMsg);
    }
  };

  if (method === 'GET' && !retried) {
    const promise = execute().finally(() => {
      inFlightGets.delete(path);
    });
    inFlightGets.set(path, promise);
    return promise;
  }

  return execute();
}

export async function syncPendingOfflineMutations(): Promise<{
  syncedCount: number;
  remainingCount: number;
  failedMessage?: string;
}> {
  if (typeof window === 'undefined' || !navigator.onLine) {
    return { syncedCount: 0, remainingCount: getOfflineQueue().length };
  }

  const queue = getOfflineQueue();
  if (queue.length === 0) {
    return { syncedCount: 0, remainingCount: 0 };
  }

  let syncedCount = 0;
  for (const item of queue) {
    try {
      const token = getToken();
      const sendRequest = (authTok: string | null) =>
        fetch(`${API_BASE}${item.path}`, {
          method: item.method,
          headers: {
            ...(item.body ? { 'Content-Type': 'application/json' } : {}),
            ...(authTok ? { Authorization: `Bearer ${authTok}` } : {})
          },
          ...(item.body ? { body: item.body } : {})
        });

      let res = await sendRequest(token);
      if (res.status === 401) {
        const refreshed = await tryRefreshToken();
        if (refreshed) {
          res = await sendRequest(refreshed);
        }
      }

      if (res.ok || (res.status >= 400 && res.status < 500 && res.status !== 401 && res.status !== 408 && res.status !== 429)) {
        // Remove on success, or drop permanent 4xx client validation error after syncing
        if (res.ok) {
          syncedCount++;
        }
        removeOfflineQueueItem(item.id);
      } else {
        return {
          syncedCount,
          remainingCount: getOfflineQueue().length,
          failedMessage: `Server returned ${res.status}`
        };
      }
    } catch (err: any) {
      return {
        syncedCount,
        remainingCount: getOfflineQueue().length,
        failedMessage: err?.message || 'Network unavailable'
      };
    }
  }

  return { syncedCount, remainingCount: getOfflineQueue().length };
}

let activePrefetchPromise: Promise<void> | null = null;

export async function prefetchOfflineData(immediate = false): Promise<void> {
  if (typeof window === 'undefined' || !navigator.onLine) return;
  if (activePrefetchPromise) return activePrefetchPromise;

  activePrefetchPromise = (async () => {
    // Let the active screen finish rendering and fetching first so we don't starve browser sockets
    if (!immediate) {
      await new Promise((resolve) => setTimeout(resolve, 1200));
      if (!navigator.onLine) return;
    }

    const PREFETCH_FRESH_MS = 120_000;
    const coreEndpoints = [
      '/academics/classes',
      '/academics/subjects',
      '/students?search=&pageNumber=1&pageSize=200',
      '/teachers',
      '/academics/years',
      '/announcements',
      '/finance/categories',
      '/attendance?',
      '/dashboard/stats'
    ];

    // Fetch core endpoints gently with max concurrency = 2
    for (let i = 0; i < coreEndpoints.length; i += 2) {
      if (!navigator.onLine) return;
      const batch = coreEndpoints
        .slice(i, i + 2)
        .filter((ep) => !isCachedApiFresh(ep, PREFETCH_FRESH_MS));
      if (batch.length > 0) {
        await Promise.allSettled(
          batch.map((ep) => apiFetch(ep, {}, false, { freshTtlMs: PREFETCH_FRESH_MS }))
        );
      }
    }

    // Fetch heavier score-sheet endpoints sequentially so Render SQLite & sockets stay responsive
    const heavyEndpoints = [
      '/grades/class-sheet?period=sem1',
      '/grades/class-sheet',
      '/grades/class-sheet?period=sem2',
      '/grades/class-sheet?period=annual'
    ];
    for (const ep of heavyEndpoints) {
      if (!navigator.onLine) return;
      if (!isCachedApiFresh(ep, PREFETCH_FRESH_MS)) {
        await apiFetch(ep, {}, false, { freshTtlMs: PREFETCH_FRESH_MS }).catch(() => {});
      }
    }
  })().finally(() => {
    activePrefetchPromise = null;
  });

  return activePrefetchPromise;
}

export const api = {
  // --- Auth ---
  async login(
    username: string,
    password: string,
    loginPortal?: 'Admin' | 'Teacher'
  ): Promise<
    ApiResult<{
      accessToken: string;
      refreshToken?: string;
      user?: User;
      requiresTwoFactor?: boolean;
      challengeToken?: string;
      maskedEmail?: string;
    }>
  > {
    const res = await apiFetch<any>(
      '/auth/login',
      {
        method: 'POST',
        body: JSON.stringify({ username, password, loginPortal: loginPortal || null })
      },
      true
    );
    if (res.success && res.data) {
      return {
        success: true,
        message: res.message,
        data: {
          ...res.data,
          user: res.data.user ? normalizeUser(res.data.user) : undefined
        }
      };
    }
    return res;
  },

  async verifyAdminOtp(
    challengeToken: string,
    code: string
  ): Promise<ApiResult<{ accessToken: string; refreshToken?: string; user?: User }>> {
    const res = await apiFetch<any>(
      '/auth/verify-admin-otp',
      {
        method: 'POST',
        body: JSON.stringify({ challengeToken, code })
      },
      true
    );
    if (res.success && res.data) {
      return {
        success: true,
        data: {
          ...res.data,
          user: res.data.user ? normalizeUser(res.data.user) : undefined
        }
      };
    }
    return res;
  },

  async resendAdminOtp(
    challengeToken: string
  ): Promise<ApiResult<{ requiresTwoFactor?: boolean; challengeToken?: string; maskedEmail?: string }>> {
    return apiFetch<any>(
      '/auth/resend-admin-otp',
      {
        method: 'POST',
        body: JSON.stringify({ challengeToken })
      },
      true
    );
  },

  async reportAdminSecurityCapture(formData: FormData): Promise<boolean> {
    if (typeof window === 'undefined' || !navigator.onLine) return false;
    try {
      const res = await fetch(`${API_BASE}/auth/admin-security-capture`, {
        method: 'POST',
        body: formData
      });
      if (!res.ok) return false;
      const json = await res.json().catch(() => null);
      return json?.success !== false;
    } catch {
      return false;
    }
  },

  async getMe(): Promise<ApiResult<User>> {
    const res = await apiFetch<any>('/auth/me');
    if (res.success && res.data) {
      return { success: true, data: normalizeUser(res.data) };
    }
    return res;
  },

  async logout(refreshToken?: string): Promise<ApiResult<boolean>> {
    return apiFetch<boolean>('/auth/logout', {
      method: 'POST',
      body: JSON.stringify({ refreshToken: refreshToken || '' })
    });
  },

  async changePassword(currentPassword: string, newPassword: string): Promise<ApiResult<boolean>> {
    return apiFetch<boolean>('/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword })
    });
  },

  async requestPasswordReset(identifier: string, note?: string): Promise<ApiResult<boolean>> {
    return apiFetch<boolean>(
      '/auth/forgot-password-request',
      {
        method: 'POST',
        body: JSON.stringify({ identifier, note: note || null })
      },
      true
    );
  },

  // --- Dashboard ---
  async getDashboardStats(): Promise<ApiResult<DashboardStats>> {
    return apiFetch<DashboardStats>('/dashboard/stats');
  },

  // --- Students ---
  async getStudents(search = '', classId?: number): Promise<ApiResult<{ items: Student[]; totalCount: number }>> {
    const params = new URLSearchParams({
      search,
      pageNumber: '1',
      pageSize: '200'
    });
    if (classId) params.set('classId', String(classId));

    const res = await apiFetch<any>(`/students?${params.toString()}`);
    if (res.success && res.data) {
      return {
        success: true,
        data: {
          items: (res.data.items || []).map(normalizeStudent),
          totalCount: res.data.totalCount ?? 0
        }
      };
    }
    return res;
  },

  async createStudent(studentData: Partial<Student> & { classId?: number | null }): Promise<ApiResult<Student>> {
    const payload = {
      admissionNumber: studentData.admissionNumber || null,
      khmerName: studentData.khmerName || '',
      englishName: studentData.englishName || null,
      dateOfBirth: studentData.dateOfBirth ? new Date(studentData.dateOfBirth).toISOString() : null,
      gender: typeof studentData.gender === 'number' ? studentData.gender : GENDER_LIST.indexOf(studentData.gender || 'Male'),
      phone: studentData.phone || null,
      email: studentData.email || null,
      address: studentData.address || null,
      guardianName: studentData.guardianName || null,
      guardianPhone: studentData.guardianPhone || null,
      guardianRelationship: studentData.guardianRelationship || null,
      photoUrl: studentData.photoUrl || null,
      classId: studentData.classId || studentData.currentClassId || null
    };

    const res = await apiFetch<any>('/students', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    if (res.success && res.data) {
      return { success: true, data: normalizeStudent(res.data) };
    }
    return res;
  },

  async bulkCreateStudents(request: BulkStudentImportRequest): Promise<ApiResult<BulkStudentImportResult>> {
    const payload = {
      defaultClassId: request.defaultClassId || null,
      students: request.students.map((s) => ({
        admissionNumber: s.admissionNumber || null,
        khmerName: s.khmerName || '',
        englishName: s.englishName || null,
        dateOfBirth: s.dateOfBirth ? new Date(s.dateOfBirth).toISOString() : null,
        gender: Math.max(0, GENDER_LIST.indexOf(s.gender || 'Male')),
        phone: s.phone || null,
        email: s.email || null,
        address: s.address || null,
        guardianName: s.guardianName || null,
        guardianPhone: s.guardianPhone || null,
        guardianRelationship: s.guardianRelationship || null,
        classId: s.classId || null,
        className: s.className || null
      }))
    };
    return apiFetch<BulkStudentImportResult>('/students/bulk', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },

  async updateStudent(id: number, studentData: Partial<Student> & { classId?: number | null }): Promise<ApiResult<Student>> {
    const payload = {
      khmerName: studentData.khmerName || '',
      englishName: studentData.englishName || null,
      dateOfBirth: studentData.dateOfBirth ? new Date(studentData.dateOfBirth).toISOString() : null,
      gender: typeof studentData.gender === 'number' ? studentData.gender : Math.max(0, GENDER_LIST.indexOf(studentData.gender || 'Male')),
      phone: studentData.phone || null,
      email: studentData.email || null,
      address: studentData.address || null,
      guardianName: studentData.guardianName || null,
      guardianPhone: studentData.guardianPhone || null,
      guardianRelationship: studentData.guardianRelationship || null,
      photoUrl: studentData.photoUrl ?? null,
      status: typeof studentData.status === 'number' ? studentData.status : Math.max(0, STUDENT_STATUS_LIST.indexOf(studentData.status || 'Active')),
      classId: studentData.classId || studentData.currentClassId || null
    };

    const res = await apiFetch<any>(`/students/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload)
    });
    if (res.success && res.data) {
      return { success: true, data: normalizeStudent(res.data) };
    }
    return res;
  },

  async deleteStudent(id: number): Promise<ApiResult<boolean>> {
    return apiFetch<boolean>(`/students/${id}`, { method: 'DELETE' });
  },

  async deleteAllStudents(fallbackIds: number[] = []): Promise<ApiResult<number>> {
    const res = await apiFetch<number>('/students/all', { method: 'DELETE' });
    if (res.success || (res.error?.code !== 'HTTP_404' && res.error?.code !== 'HTTP_405')) {
      return res;
    }

    let deletedCount = 0;
    for (let i = 0; i < fallbackIds.length; i += 10) {
      const batch = fallbackIds.slice(i, i + 10);
      const batchResults = await Promise.all(batch.map((id) => this.deleteStudent(id)));
      deletedCount += batchResults.filter((r) => r.success).length;
    }
    invalidateRelatedCaches('/students');
    return {
      success: deletedCount > 0 || fallbackIds.length === 0,
      data: deletedCount,
      message: `បានលុបសិស្សចំនួន ${deletedCount} នាក់ដោយជោគជ័យ។`
    };
  },

  async uploadStudentPhoto(studentId: number, photoUrl: string): Promise<ApiResult<Student>> {
    const res = await apiFetch<any>(`/students/${studentId}/photo`, {
      method: 'POST',
      body: JSON.stringify({ photoUrl })
    });
    if (res.success && res.data) {
      return { success: true, data: normalizeStudent(res.data) };
    }
    return res;
  },

  // --- Teachers ---
  async getTeachers(search = ''): Promise<ApiResult<Teacher[]>> {
    const qs = search ? `?search=${encodeURIComponent(search)}` : '';
    const res = await apiFetch<any[]>(`/teachers${qs}`);
    if (res.success && res.data) {
      return { success: true, data: res.data.map(normalizeTeacher) };
    }
    return res;
  },

  async createTeacher(data: Partial<Teacher> & { password?: string }): Promise<ApiResult<Teacher>> {
    const res = await apiFetch<any>('/teachers', {
      method: 'POST',
      body: JSON.stringify({
        employeeNumber: data.employeeNumber || null,
        khmerName: data.khmerName || '',
        englishName: data.englishName || null,
        email: data.email || null,
        password: data.password || null,
        phone: data.phone || null,
        department: data.department || null,
        specialization: data.specialization || null,
        hireDate: data.hireDate ? new Date(data.hireDate).toISOString() : new Date().toISOString(),
        photoUrl: data.photoUrl || null
      })
    });
    if (res.success && res.data) {
      return { success: true, data: normalizeTeacher(res.data) };
    }
    return res;
  },

  async updateTeacher(id: number, data: Partial<Teacher> & { password?: string }): Promise<ApiResult<Teacher>> {
    const res = await apiFetch<any>(`/teachers/${id}`, {
      method: 'PUT',
      body: JSON.stringify({
        khmerName: data.khmerName || '',
        englishName: data.englishName || null,
        email: data.email || null,
        password: data.password || null,
        phone: data.phone || null,
        department: data.department || null,
        specialization: data.specialization || null,
        status: typeof data.status === 'number' ? data.status : Math.max(0, TEACHER_STATUS_LIST.indexOf(data.status || 'Active')),
        hireDate: data.hireDate ? new Date(data.hireDate).toISOString() : null,
        ...(data.photoUrl !== undefined ? { photoUrl: data.photoUrl } : {})
      })
    });
    if (res.success && res.data) {
      return { success: true, data: normalizeTeacher(res.data) };
    }
    return res;
  },

  async deleteTeacher(id: number): Promise<ApiResult<boolean>> {
    return apiFetch<boolean>(`/teachers/${id}`, { method: 'DELETE' });
  },

  async uploadTeacherPhoto(teacherId: number, photoUrl: string): Promise<ApiResult<Teacher>> {
    const res = await apiFetch<Teacher>(`/teachers/${teacherId}/photo`, {
      method: 'POST',
      body: JSON.stringify({ photoUrl })
    });
    if (res.success && res.data) {
      return { success: true, data: normalizeTeacher(res.data) };
    }
    return res;
  },

  async getPasswordResetRequests(): Promise<ApiResult<PasswordResetNotification[]>> {
    return apiFetch<PasswordResetNotification[]>('/teachers/password-reset-requests');
  },

  async dismissPasswordResetRequest(notificationId: number): Promise<ApiResult<boolean>> {
    return apiFetch<boolean>(`/teachers/password-reset-requests/${notificationId}/dismiss`, {
      method: 'POST'
    });
  },

  async resetTeacherPassword(teacherId: number, newPassword?: string): Promise<ApiResult<ResetTeacherPasswordResult>> {
    return apiFetch<ResetTeacherPasswordResult>(`/teachers/${teacherId}/reset-password`, {
      method: 'POST',
      body: JSON.stringify({ newPassword: newPassword?.trim() || null })
    });
  },

  // --- Academics ---
  async getAcademicYears(): Promise<ApiResult<AcademicYear[]>> {
    return apiFetch<AcademicYear[]>('/academics/years');
  },

  async createAcademicYear(data: { name: string; startDate: string; endDate: string; isActive?: boolean }): Promise<ApiResult<AcademicYear>> {
    return apiFetch<AcademicYear>('/academics/years', {
      method: 'POST',
      body: JSON.stringify({
        name: data.name,
        startDate: data.startDate,
        endDate: data.endDate,
        isActive: data.isActive ?? false
      })
    });
  },

  async bulkPromoteStudents(data: BulkPromoteRequest): Promise<ApiResult<BulkPromoteResult>> {
    return apiFetch<BulkPromoteResult>('/academics/promotions/bulk', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },

  async getClasses(): Promise<ApiResult<SchoolClass[]>> {
    return apiFetch<SchoolClass[]>('/academics/classes');
  },

  async createClass(data: { name: string; gradeLevel: string; academicYearId: number; homeroomTeacherId?: number; roomNumber?: string; capacity?: number }): Promise<ApiResult<SchoolClass>> {
    return apiFetch<SchoolClass>('/academics/classes', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },

  async updateClass(id: number, data: { name: string; gradeLevel: string; academicYearId: number; homeroomTeacherId?: number; roomNumber?: string; capacity?: number }): Promise<ApiResult<SchoolClass>> {
    return apiFetch<SchoolClass>(`/academics/classes/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data)
    });
  },

  async deleteClass(id: number): Promise<ApiResult<boolean>> {
    return apiFetch<boolean>(`/academics/classes/${id}`, {
      method: 'DELETE'
    });
  },

  async getSubjects(): Promise<ApiResult<Subject[]>> {
    return apiFetch<Subject[]>('/academics/subjects');
  },

  async createSubject(data: { code: string; khmerName: string; englishName?: string; creditHours: number; isActive?: boolean }): Promise<ApiResult<Subject>> {
    return apiFetch<Subject>('/academics/subjects', {
      method: 'POST',
      body: JSON.stringify({ ...data, isActive: data.isActive ?? true })
    });
  },

  async updateSubject(
    id: number,
    data: { code: string; khmerName: string; englishName?: string; creditHours: number; isActive?: boolean }
  ): Promise<ApiResult<Subject>> {
    return apiFetch<Subject>(`/academics/subjects/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ ...data, isActive: data.isActive ?? true })
    });
  },

  async deleteSubject(id: number): Promise<ApiResult<boolean>> {
    return apiFetch<boolean>(`/academics/subjects/${id}`, {
      method: 'DELETE'
    });
  },

  async getTimetable(classId: number): Promise<ApiResult<TimetableSlot[]>> {
    return apiFetch<TimetableSlot[]>(`/academics/classes/${classId}/timetable`);
  },

  async getTeacherTimetable(teacherId: number): Promise<ApiResult<TimetableSlot[]>> {
    return apiFetch<TimetableSlot[]>(`/academics/teachers/${teacherId}/timetable`);
  },

  async createTimetableSlot(data: { classId: number; subjectId: number; teacherId: number; dayOfWeek: number; startTime: string; endTime: string; room?: string }): Promise<ApiResult<TimetableSlot>> {
    return apiFetch<TimetableSlot>('/academics/timetable', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },

  async updateTimetableSlot(slotId: number, data: { classId: number; subjectId: number; teacherId: number; dayOfWeek: number; startTime: string; endTime: string; room?: string }): Promise<ApiResult<TimetableSlot>> {
    return apiFetch<TimetableSlot>(`/academics/timetable/${slotId}`, {
      method: 'PUT',
      body: JSON.stringify(data)
    });
  },

  async deleteTimetableSlot(slotId: number): Promise<ApiResult<boolean>> {
    return apiFetch<boolean>(`/academics/timetable/${slotId}`, {
      method: 'DELETE'
    });
  },

  async generateMoeysTimetable(classId?: number): Promise<ApiResult<number>> {
    const qs = classId ? `?classId=${classId}` : '';
    return apiFetch<number>(`/academics/timetable/generate-moeys${qs}`, {
      method: 'POST'
    });
  },

  async getStudentSubjects(studentId: number): Promise<ApiResult<StudentSubjectEnrollment[]>> {
    return apiFetch<StudentSubjectEnrollment[]>(`/academics/students/${studentId}/subjects`);
  },

  async enrollStudentSubject(studentId: number, subjectId: number): Promise<ApiResult<StudentSubjectEnrollment>> {
    return apiFetch<StudentSubjectEnrollment>(`/academics/students/${studentId}/subjects`, {
      method: 'POST',
      body: JSON.stringify({ subjectId })
    });
  },

  async dropStudentSubject(studentId: number, subjectId: number): Promise<ApiResult<boolean>> {
    return apiFetch<boolean>(`/academics/students/${studentId}/subjects/${subjectId}`, {
      method: 'DELETE'
    });
  },

  // --- Attendance ---
  async getAttendance(classId?: number, date?: string): Promise<ApiResult<AttendanceRecord[]>> {
    const params = new URLSearchParams();
    if (classId) params.set('classId', String(classId));
    if (date) {
      params.set('fromDate', date);
      params.set('toDate', date);
    }
    const res = await apiFetch<any[]>(`/attendance?${params.toString()}`);
    if (res.success && res.data) {
      return { success: true, data: res.data.map(normalizeAttendance) };
    }
    return res;
  },

  async saveBulkAttendance(data: {
    classId: number;
    attendanceDate: string;
    records: { studentId: number; status: AttendanceRecord['status']; remarks?: string }[];
    submitToAdmin?: boolean;
  }): Promise<ApiResult<number>> {
    const payload = {
      classId: data.classId,
      attendanceDate: data.attendanceDate,
      submitToAdmin: Boolean(data.submitToAdmin),
      records: data.records.map(r => ({
        studentId: r.studentId,
        status: Math.max(0, ATTENDANCE_LIST.indexOf(r.status)),
        remarks: r.remarks || null
      }))
    };
    return apiFetch<number>('/attendance/bulk', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },

  async getAttendanceSubmissions(includeRead = false): Promise<ApiResult<AttendanceSubmissionNotification[]>> {
    return apiFetch<AttendanceSubmissionNotification[]>(`/attendance/submissions?includeRead=${includeRead ? 'true' : 'false'}`);
  },

  async getAttendanceSubmissionStatus(classId: number, date: string): Promise<ApiResult<AttendanceSubmissionStatus>> {
    const params = new URLSearchParams({ classId: String(classId), date });
    return apiFetch<AttendanceSubmissionStatus>(`/attendance/submission-status?${params.toString()}`);
  },

  async dismissAttendanceSubmission(notificationId: number): Promise<ApiResult<boolean>> {
    return apiFetch<boolean>(`/attendance/submissions/${notificationId}/dismiss`, {
      method: 'POST'
    });
  },

  async getStudentAttendanceCounts(classId: number): Promise<ApiResult<StudentAttendanceCount[]>> {
    return apiFetch<StudentAttendanceCount[]>(`/attendance/student-counts?classId=${classId}`);
  },

  // --- Grades & Report Cards ---
  async getExams(classId?: number, subjectId?: number): Promise<ApiResult<Exam[]>> {
    const params = new URLSearchParams();
    if (classId) params.set('classId', String(classId));
    if (subjectId) params.set('subjectId', String(subjectId));
    const qs = params.toString() ? `?${params.toString()}` : '';
    return apiFetch<Exam[]>(`/grades/exams${qs}`);
  },

  async createExam(data: { name: string; classId: number; subjectId: number; academicYearId: number; examDate: string; maximumScore?: number }): Promise<ApiResult<Exam>> {
    return apiFetch<Exam>('/grades/exams', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },

  async getExamRecords(examId: number): Promise<ApiResult<GradeRecord[]>> {
    return apiFetch<GradeRecord[]>(`/grades/exams/${examId}/records`);
  },

  async bulkSaveGrades(examId: number, grades: { studentId: number; score: number; remarks?: string }[]): Promise<ApiResult<number>> {
    return apiFetch<number>('/grades/bulk', {
      method: 'POST',
      body: JSON.stringify({ examId, grades })
    });
  },

  async getStudentReportCard(studentId: number, period?: string): Promise<ApiResult<StudentReportCard>> {
    const qs = period ? `?period=${encodeURIComponent(period)}` : '';
    return apiFetch<StudentReportCard>(`/grades/students/${studentId}/report-card${qs}`);
  },

  async upsertStudentScores(studentId: number, scores: { subjectId: number; score: number; remarks?: string }[]): Promise<ApiResult<StudentReportCard>> {
    return apiFetch<StudentReportCard>('/grades/student-scores', {
      method: 'POST',
      body: JSON.stringify({ studentId, scores })
    });
  },

  async getClassScoreSheet(classId?: number, period?: string): Promise<ApiResult<ClassScoreSheet>> {
    const params = new URLSearchParams();
    if (classId && classId > 0) params.set('classId', String(classId));
    if (period) params.set('period', period);
    const qs = params.toString() ? `?${params.toString()}` : '';
    return apiFetch<ClassScoreSheet>(`/grades/class-sheet${qs}`);
  },

  async saveClassScoreSheet(data: {
    classId?: number;
    period?: string;
    entries: { studentId: number; subjectId: number; score: number | null; remarks?: string }[];
    submitToAdmin?: boolean;
  }): Promise<ApiResult<ClassScoreSheet>> {
    return apiFetch<ClassScoreSheet>('/grades/class-sheet', {
      method: 'POST',
      body: JSON.stringify({
        ...data,
        submitToAdmin: Boolean(data.submitToAdmin)
      })
    });
  },

  async getGradeSubmissions(includeRead = false): Promise<ApiResult<GradeSubmissionNotification[]>> {
    return apiFetch<GradeSubmissionNotification[]>(`/grades/submissions?includeRead=${includeRead ? 'true' : 'false'}`);
  },

  async getGradeSubmissionStatus(classId: number, period = 'sem1'): Promise<ApiResult<GradeSubmissionStatus>> {
    const params = new URLSearchParams({ classId: String(classId), period });
    return apiFetch<GradeSubmissionStatus>(`/grades/submission-status?${params.toString()}`);
  },

  async dismissGradeSubmission(notificationId: number): Promise<ApiResult<boolean>> {
    return apiFetch<boolean>(`/grades/submissions/${notificationId}/dismiss`, {
      method: 'POST'
    });
  },

  async getClassSubjectRules(classId: number): Promise<ApiResult<ClassSubjectScoreRule[]>> {
    return apiFetch<ClassSubjectScoreRule[]>(`/grades/classes/${classId}/subject-rules`);
  },

  async saveClassSubjectRules(
    classId: number,
    rules: { subjectId: number; maxScore: number | null }[]
  ): Promise<ApiResult<ClassSubjectScoreRule[]>> {
    const res = await apiFetch<ClassSubjectScoreRule[]>(`/grades/classes/${classId}/subject-rules`, {
      method: 'PUT',
      body: JSON.stringify({ rules })
    });
    invalidateRelatedCaches('/grades');
    return res;
  },

  async resetClassSubjectRules(classId: number): Promise<ApiResult<ClassSubjectScoreRule[]>> {
    const res = await apiFetch<ClassSubjectScoreRule[]>(`/grades/classes/${classId}/subject-rules`, {
      method: 'DELETE'
    });
    invalidateRelatedCaches('/grades');
    return res;
  },

  async getGradingScales(): Promise<ApiResult<GradingScaleRule[]>> {
    return apiFetch<GradingScaleRule[]>('/grades/scales');
  },

  async updateGradingScales(scales: GradingScaleRule[]): Promise<ApiResult<GradingScaleRule[]>> {
    const res = await apiFetch<GradingScaleRule[]>('/grades/scales', {
      method: 'PUT',
      body: JSON.stringify({ scales })
    });
    invalidateRelatedCaches('/grades');
    return res;
  },

  // --- Finance & State Operational Grants ---
  async getFeeCategories(): Promise<ApiResult<FeeCategory[]>> {
    return apiFetch<FeeCategory[]>('/finance/categories');
  },

  async createFeeCategory(data: { name: string; description?: string; defaultAmount: number }): Promise<ApiResult<FeeCategory>> {
    return apiFetch<FeeCategory>('/finance/categories', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },

  async getInvoices(): Promise<ApiResult<StudentInvoice[]>> {
    const res = await apiFetch<any[]>('/finance/invoices');
    if (res.success && res.data) {
      return { success: true, data: res.data.map(normalizeInvoice) };
    }
    return res;
  },

  async recordPayment(invoiceId: number, amount: number, paymentMethod: string, referenceCode?: string): Promise<ApiResult<Payment>> {
    return apiFetch<Payment>('/finance/payments', {
      method: 'POST',
      body: JSON.stringify({
        invoiceId,
        amount,
        paymentMethod: PAYMENT_METHOD_MAP[paymentMethod] ?? 0,
        referenceCode
      })
    });
  },

  // --- Announcements ---
  async getAnnouncements(): Promise<ApiResult<Announcement[]>> {
    return apiFetch<Announcement[]>('/announcements');
  },

  async createAnnouncement(data: { titleKhmer: string; titleEnglish: string; contentKhmer: string; contentEnglish: string; targetRole?: string; isPinned?: boolean }): Promise<ApiResult<Announcement>> {
    return apiFetch<Announcement>('/announcements', {
      method: 'POST',
      body: JSON.stringify({
        titleKhmer: data.titleKhmer,
        titleEnglish: data.titleEnglish || data.titleKhmer,
        contentKhmer: data.contentKhmer,
        contentEnglish: data.contentEnglish || data.contentKhmer,
        targetRole: data.targetRole || 'All',
        isPinned: !!data.isPinned
      })
    });
  },

  async deleteAnnouncement(id: number): Promise<ApiResult<boolean>> {
    return apiFetch<boolean>(`/announcements/${id}`, { method: 'DELETE' });
  },

  // --- Reports ---
  async downloadReportCsv(
    type: 'students' | 'teachers' | 'finance' | 'attendance' | 'grades',
    classId?: number,
    date?: string,
    period?: string
  ): Promise<{ success: boolean; offlineFallback?: boolean; error?: string }> {
    const token = getToken();
    const triggerCsvDownload = (csvContent: string, filename: string) => {
      const content = csvContent.startsWith('\uFEFF') ? csvContent : `\uFEFF${csvContent}`;
      const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    };

    const fileName = `${type}_${classId && classId > 0 ? `class_${classId}_` : ''}${period ? `${period}_` : ''}${date ? `${date}_` : ''}report_${getCambodiaDateString()}.csv`;

    try {
      if (typeof navigator !== 'undefined' && navigator.onLine) {
        const params = new URLSearchParams();
        if (classId && classId > 0) params.append('classId', classId.toString());
        if (date) params.append('date', date);
        if (period) params.append('period', period);
        const query = params.toString() ? `?${params.toString()}` : '';
        const res = await fetch(`${API_BASE}/reports/${type}/csv${query}`, {
          headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) }
        });
        if (res.ok) {
          const blob = await res.blob();
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          link.download = fileName;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          URL.revokeObjectURL(url);
          return { success: true };
        }
      }
    } catch {
      // Fall back to local offline cache CSV generation below
    }

    // Offline / local fallback CSV generator
    try {
      const esc = (v?: string | null) => (v || '').replace(/"/g, '""');
      let csv = '"ព្រះរាជាណាចក្រកម្ពុជា • ជាតិ សាសនា ព្រះមហាក្សត្រ"\n';
      if (type === 'students') {
        const res = await api.getStudents();
        const items = res.data?.items || [];
        csv += '"ក្រសួងអប់រំ យុវជន និងកីឡា • របាយការណ៍បញ្ជីរាយនាមសិស្ស (Offline)"\n\n';
        csv += '"ល.រ","អត្តលេខ","គោត្តនាម និងនាម","ឈ្មោះឡាតាំង","ភេទ","ទូរស័ព្ទ","ថ្នាក់រៀន","អាសយដ្ឋាន","អាណាព្យាបាល"\n';
        items.forEach((s, idx) => {
          const g = s.gender === 'Female' ? 'ស្រី' : 'ប្រុស';
          csv += `${idx + 1},"${esc(formatStudentCode(s.admissionNumber))}","${esc(s.khmerName)}","${esc(s.englishName)}","${g}","${esc(s.phone)}","${esc(s.currentClassName)}","${esc(s.address)}","${esc(s.guardianName)}"\n`;
        });
      } else if (type === 'teachers') {
        const res = await api.getTeachers();
        const items = res.data || [];
        csv += '"ក្រសួងអប់រំ យុវជន និងកីឡា • របាយការណ៍បញ្ជីគ្រូបង្រៀន (Offline)"\n\n';
        csv += '"ល.រ","អត្តលេខគ្រូ","គោត្តនាម និងនាម","ឈ្មោះឡាតាំង","អ៊ីមែល","ទូរស័ព្ទ","ផ្នែក","ឯកទេស","ម៉ោង/សប្ដាហ៍"\n';
        items.forEach((t, idx) => {
          csv += `${idx + 1},"${esc(t.employeeNumber)}","${esc(t.khmerName)}","${esc(t.englishName)}","${esc(t.email)}","${esc(t.phone)}","${esc(t.department)}","${esc(t.specialization)}",${t.activeWorkloadHours || 0}\n`;
        });
      } else if (type === 'finance') {
        const res = await api.getFeeCategories();
        const items = res.data || [];
        csv += '"ក្រសួងអប់រំ យុវជន និងកីឡា • របាយការណ៍ថវិកាកម្មវិធីសាលា (Offline)"\n\n';
        csv += '"ល.រ","លេខកូដ","ប្រភេទថវិកា","បរិយាយ","ទឹកប្រាក់ (USD)"\n';
        items.forEach((c, idx) => {
          csv += `${idx + 1},${c.id},"${esc(c.name)}","${esc(c.description)}",${c.defaultAmount.toFixed(2)}\n`;
        });
      } else if (type === 'attendance') {
        const res = await api.getAttendance(classId, date);
        const items = res.data || [];
        csv += '"ក្រសួងអប់រំ យុវជន និងកីឡា • បញ្ជីស្រង់វត្តមានសិស្ស (Offline)"\n\n';
        csv += '"ល.រ","កាលបរិច្ឆេទ","ថ្នាក់","អត្តលេខ","ឈ្មោះសិស្ស","ស្ថានភាព","ចំណាំ"\n';
        items.forEach((r, idx) => {
          csv += `${idx + 1},"${r.attendanceDate}","${esc(r.className)}","${esc(formatStudentCode(r.admissionNumber))}","${esc(r.studentNameKhmer)}","${esc(r.statusName || r.status)}","${esc(r.remarks)}"\n`;
        });
      } else if (type === 'grades') {
        const res = await api.getClassScoreSheet(classId, period);
        const sheet = res.data;
        csv += `"ក្រសួងអប់រំ យុវជន និងកីឡា • តារាងពិន្ទុសិស្ស (Offline - ${period || 'sem1'})"\n\n`;
        const subjs = sheet?.subjects || [];
        const headers = ['"ល.រ"', '"អត្តលេខ"', '"គោត្តនាម និងនាម"', '"ថ្នាក់"', ...subjs.map(s => `"${esc(s.khmerName)} (/${s.maxScore})"`), '"សរុប"', '"មធ្យម (%)"'];
        csv += headers.join(',') + '\n';
        (sheet?.students || []).forEach((st, idx) => {
          let tot = 0, mx = 0;
          const cols = [(idx + 1).toString(), `"${esc(formatStudentCode(st.admissionNumber))}"`, `"${esc(st.khmerName)}"`, `"${esc(st.className)}"`];
          subjs.forEach(s => {
            const v = st.scores?.[s.subjectId];
            if (v !== null && v !== undefined) {
              tot += v;
              mx += st.maxScores?.[s.subjectId] ?? s.maxScore;
              cols.push(v.toString());
            } else {
              cols.push('"—"');
            }
          });
          const avg = mx > 0 ? `${((tot / mx) * 100).toFixed(1)}%` : '"—"';
          cols.push(tot.toString(), avg);
          csv += cols.join(',') + '\n';
        });
      }

      triggerCsvDownload(csv, fileName);
      return { success: true, offlineFallback: true };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to export report' };
    }
  },

  // --- Cloud Storage Sync ---
  async getCloudStorageStatus(): Promise<ApiResult<any>> {
    return apiFetch<any>('/cloud-storage/status');
  },

  async syncToCloudStorage(): Promise<ApiResult<any>> {
    return apiFetch<any>('/cloud-storage/sync', { method: 'POST' });
  },

  // --- Telegram Bot Notifications ---
  async getTelegramSettings(): Promise<ApiResult<TelegramSettings>> {
    return apiFetch<TelegramSettings>('/settings/telegram');
  },

  async updateTelegramSettings(data: {
    enabled: boolean;
    botToken?: string;
    clearBotToken?: boolean;
    chatId?: string;
    notifyAuth: boolean;
    notifySubmissions: boolean;
    notifyRecords: boolean;
  }): Promise<ApiResult<TelegramSettings>> {
    return apiFetch<TelegramSettings>('/settings/telegram', {
      method: 'PUT',
      body: JSON.stringify(data)
    });
  },

  async detectTelegramChats(botToken?: string): Promise<ApiResult<TelegramDetectResult>> {
    return apiFetch<TelegramDetectResult>('/settings/telegram/detect-chats', {
      method: 'POST',
      body: JSON.stringify({ botToken: botToken || null })
    });
  },

  async testTelegramNotification(botToken?: string, chatId?: string): Promise<ApiResult<boolean>> {
    return apiFetch<boolean>('/settings/telegram/test', {
      method: 'POST',
      body: JSON.stringify({
        botToken: botToken || null,
        chatId: chatId || null
      })
    });
  },

  // --- Admin 2FA (Gmail 9-digit OTP) Settings ---
  async getAdminSecuritySettings(): Promise<ApiResult<AdminSecuritySettings>> {
    return apiFetch<AdminSecuritySettings>('/settings/admin-security');
  },

  async updateAdminSecuritySettings(data: {
    adminTwoFactorEnabled: boolean;
    adminNotificationEmail?: string;
    emailWebhookUrl?: string;
    clearEmailWebhook?: boolean;
    emailWebhookSecret?: string;
    clearEmailWebhookSecret?: boolean;
  }): Promise<ApiResult<AdminSecuritySettings>> {
    return apiFetch<AdminSecuritySettings>('/settings/admin-security', {
      method: 'PUT',
      body: JSON.stringify(data)
    });
  },

  async testAdminSecurityEmail(data: {
    adminNotificationEmail?: string;
    emailWebhookUrl?: string;
    emailWebhookSecret?: string;
  }): Promise<ApiResult<boolean>> {
    return apiFetch<boolean>('/settings/admin-security/test-email', {
      method: 'POST',
      body: JSON.stringify({
        adminNotificationEmail: data.adminNotificationEmail || null,
        emailWebhookUrl: data.emailWebhookUrl || null,
        emailWebhookSecret: data.emailWebhookSecret || null
      })
    });
  },

  // --- Synchronous Instant Cache Readers (0ms SWR Hydration) ---
  cached: {
    getDashboardStats(): ApiResult<DashboardStats> | null {
      return getCachedOrDerived<DashboardStats>('/dashboard/stats');
    },
    getStudents(search = '', classId?: number): ApiResult<{ items: Student[]; totalCount: number }> | null {
      const params = new URLSearchParams({
        search,
        pageNumber: '1',
        pageSize: '200'
      });
      if (classId) params.set('classId', String(classId));
      const res = getCachedOrDerived<any>(`/students?${params.toString()}`);
      if (res?.success && res.data) {
        return {
          success: true,
          fromCache: true,
          data: {
            items: (res.data.items || []).map(normalizeStudent),
            totalCount: res.data.totalCount ?? 0
          }
        };
      }
      return null;
    },
    getTeachers(search = ''): ApiResult<Teacher[]> | null {
      const qs = search ? `?search=${encodeURIComponent(search)}` : '';
      const res = getCachedOrDerived<any[]>(`/teachers${qs}`);
      if (res?.success && res.data) {
        return { success: true, fromCache: true, data: res.data.map(normalizeTeacher) };
      }
      return null;
    },
    getAcademicYears(): ApiResult<AcademicYear[]> | null {
      return getCachedOrDerived<AcademicYear[]>('/academics/years');
    },
    getClasses(): ApiResult<SchoolClass[]> | null {
      return getCachedOrDerived<SchoolClass[]>('/academics/classes');
    },
    getSubjects(): ApiResult<Subject[]> | null {
      return getCachedOrDerived<Subject[]>('/academics/subjects');
    },
    getTimetable(classId: number): ApiResult<TimetableSlot[]> | null {
      return getCachedOrDerived<TimetableSlot[]>(`/academics/classes/${classId}/timetable`);
    },

    getTeacherTimetable(teacherId: number): ApiResult<TimetableSlot[]> | null {
      return getCachedOrDerived<TimetableSlot[]>(`/academics/teachers/${teacherId}/timetable`);
    },
    getStudentSubjects(studentId: number): ApiResult<StudentSubjectEnrollment[]> | null {
      return getCachedOrDerived<StudentSubjectEnrollment[]>(`/academics/students/${studentId}/subjects`);
    },
    getAttendance(classId?: number, date?: string): ApiResult<AttendanceRecord[]> | null {
      const params = new URLSearchParams();
      if (classId) params.set('classId', String(classId));
      if (date) {
        params.set('fromDate', date);
        params.set('toDate', date);
      }
      const res = getCachedOrDerived<any[]>(`/attendance?${params.toString()}`);
      if (res?.success && res.data) {
        return { success: true, fromCache: true, data: res.data.map(normalizeAttendance) };
      }
      return null;
    },
    getClassScoreSheet(classId?: number, period?: string): ApiResult<ClassScoreSheet> | null {
      const params = new URLSearchParams();
      if (classId && classId > 0) params.set('classId', String(classId));
      if (period) params.set('period', period);
      const qs = params.toString() ? `?${params.toString()}` : '';
      return getCachedOrDerived<ClassScoreSheet>(`/grades/class-sheet${qs}`);
    },
    getStudentReportCard(studentId: number, period?: string): ApiResult<StudentReportCard> | null {
      const qs = period ? `?period=${encodeURIComponent(period)}` : '';
      return getCachedOrDerived<StudentReportCard>(`/grades/students/${studentId}/report-card${qs}`);
    },
    getFeeCategories(): ApiResult<FeeCategory[]> | null {
      return getCachedOrDerived<FeeCategory[]>('/finance/categories');
    },
    getAnnouncements(): ApiResult<Announcement[]> | null {
      return getCachedOrDerived<Announcement[]>('/announcements');
    }
  }
};
