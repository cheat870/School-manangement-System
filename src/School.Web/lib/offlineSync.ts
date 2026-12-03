export interface OfflineQueueItem {
  id: string;
  path: string;
  method: string;
  body?: string;
  descriptionKm: string;
  descriptionEn: string;
  createdAt: string;
}

const CACHE_PREFIX = 'sms_api_cache:';
const QUEUE_KEY = 'sms_offline_queue';
const SYNC_EVENT = 'sms-offline-updated';

interface MemoryCacheEntry {
  cachedAtMs: number;
  payload: any;
}

const memoryCache = new Map<string, MemoryCacheEntry>();

function emitOfflineUpdate() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(SYNC_EVENT));
  }
}

export function onOfflineUpdate(listener: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener(SYNC_EVENT, listener);
  return () => window.removeEventListener(SYNC_EVENT, listener);
}

export function getCachedEntry<T = any>(path: string): { payload: T; cachedAtMs: number } | null {
  if (typeof window === 'undefined') return null;
  const mem = memoryCache.get(path);
  if (mem) {
    return mem as { payload: T; cachedAtMs: number };
  }
  try {
    const raw = localStorage.getItem(`${CACHE_PREFIX}${path}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed?.payload === undefined) return null;
    const cachedAtMs = parsed?.cachedAt ? Date.parse(parsed.cachedAt) || 0 : 0;
    const entry = { cachedAtMs, payload: parsed.payload };
    memoryCache.set(path, entry);
    return entry;
  } catch {
    return null;
  }
}

export function getCachedApiResponse<T = any>(path: string): T | null {
  return getCachedEntry<T>(path)?.payload ?? null;
}

export function isCachedApiFresh(path: string, maxAgeMs: number): boolean {
  if (maxAgeMs <= 0) return false;
  const entry = getCachedEntry(path);
  if (!entry || !entry.cachedAtMs) return false;
  return Date.now() - entry.cachedAtMs < maxAgeMs;
}

export function invalidateCachedPrefixes(prefixes: string[]): void {
  for (const [key, entry] of memoryCache.entries()) {
    if (prefixes.some((p) => key.startsWith(p))) {
      // Mark stale for online revalidation while keeping payload for offline fallback
      memoryCache.set(key, { cachedAtMs: 0, payload: entry.payload });
    }
  }
  if (typeof window !== 'undefined') {
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const storageKey = localStorage.key(i);
        if (!storageKey || !storageKey.startsWith(CACHE_PREFIX)) continue;
        const path = storageKey.slice(CACHE_PREFIX.length);
        if (prefixes.some((p) => path.startsWith(p)) && !memoryCache.has(path)) {
          const raw = localStorage.getItem(storageKey);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed?.payload !== undefined) {
              memoryCache.set(path, { cachedAtMs: 0, payload: parsed.payload });
            }
          }
        }
      }
    } catch {}
  }
}

export function setCachedApiResponse(path: string, payload: unknown): void {
  if (typeof window === 'undefined') return;
  const nowIso = new Date().toISOString();
  memoryCache.set(path, { cachedAtMs: Date.now(), payload });
  try {
    localStorage.setItem(
      `${CACHE_PREFIX}${path}`,
      JSON.stringify({
        cachedAt: nowIso,
        payload
      })
    );
  } catch {
    // Handle storage quota overflow by pruning oldest cache entries
    try {
      const cacheKeys: { key: string; cachedAt: string }[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith(CACHE_PREFIX)) {
          try {
            const item = JSON.parse(localStorage.getItem(key) || '{}');
            cacheKeys.push({ key, cachedAt: item.cachedAt || '' });
          } catch {
            cacheKeys.push({ key, cachedAt: '' });
          }
        }
      }
      cacheKeys.sort((a, b) => a.cachedAt.localeCompare(b.cachedAt));
      for (let i = 0; i < Math.ceil(cacheKeys.length / 3); i++) {
        localStorage.removeItem(cacheKeys[i].key);
      }
      localStorage.setItem(
        `${CACHE_PREFIX}${path}`,
        JSON.stringify({ cachedAt: nowIso, payload })
      );
    } catch {}
  }
}

export function getOfflineQueue(): OfflineQueueItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveOfflineQueue(items: OfflineQueueItem[]): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(QUEUE_KEY, JSON.stringify(items));
  emitOfflineUpdate();
}

export function enqueueOfflineMutation(
  path: string,
  method: string,
  body?: string
): OfflineQueueItem {
  const queue = getOfflineQueue();
  const { descriptionKm, descriptionEn } = describeMutation(path, method);
  const item: OfflineQueueItem = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    path,
    method,
    body,
    descriptionKm,
    descriptionEn,
    createdAt: new Date().toISOString()
  };

  // Deduplicate idempotent bulk overwrites (same class attendance date or class score sheet)
  const filtered = queue.filter((existing) => {
    if (path === '/attendance/bulk' && existing.path === '/attendance/bulk') {
      try {
        const a = JSON.parse(existing.body || '{}');
        const b = JSON.parse(body || '{}');
        return !(a.classId === b.classId && a.attendanceDate === b.attendanceDate);
      } catch {
        return true;
      }
    }
    if (path === '/grades/class-sheet' && existing.path === '/grades/class-sheet') {
      try {
        const a = JSON.parse(existing.body || '{}');
        const b = JSON.parse(body || '{}');
        return !(a.classId === b.classId && (a.period || 'sem1') === (b.period || 'sem1'));
      } catch {
        return true;
      }
    }
    return true;
  });

  filtered.push(item);
  saveOfflineQueue(filtered);
  applyOptimisticCacheUpdate(path, method, body);
  return item;
}

export function removeOfflineQueueItem(id: string): void {
  const queue = getOfflineQueue().filter((item) => item.id !== id);
  saveOfflineQueue(queue);
}

function describeMutation(path: string, method: string): { descriptionKm: string; descriptionEn: string } {
  if (path.startsWith('/attendance')) {
    return { descriptionKm: 'រក្សាទុកវត្តមានសិស្ស', descriptionEn: 'Save student attendance' };
  }
  if (path.startsWith('/grades')) {
    return { descriptionKm: 'រក្សាទុកពិន្ទុសិស្ស', descriptionEn: 'Save student grades' };
  }
  if (path.startsWith('/students')) {
    return { descriptionKm: 'កែប្រែ/បន្ថែមទិន្នន័យសិស្ស', descriptionEn: 'Update student record' };
  }
  if (path.startsWith('/teachers')) {
    return { descriptionKm: 'កែប្រែ/បន្ថែមទិន្នន័យគ្រូ', descriptionEn: 'Update teacher record' };
  }
  if (path.startsWith('/academics')) {
    return { descriptionKm: 'កែប្រែទិន្នន័យសិក្សា/កាលវិភាគ', descriptionEn: 'Update academic schedule' };
  }
  if (path.startsWith('/announcements')) {
    return { descriptionKm: 'សេចក្តីជូនដំណឹង', descriptionEn: 'Update announcement' };
  }
  if (path.startsWith('/finance')) {
    return { descriptionKm: 'កត់ត្រាហិរញ្ញវត្ថុ', descriptionEn: 'Record finance entry' };
  }
  return { descriptionKm: `សំណើ (${method})`, descriptionEn: `Pending ${method} request` };
}

/**
 * Updates cached GET responses optimistically when a mutation is saved offline,
 * so the user sees their changes immediately across tabs and reloads.
 */
function applyOptimisticCacheUpdate(path: string, method: string, bodyStr?: string): void {
  if (typeof window === 'undefined' || !bodyStr) return;
  try {
    const body = JSON.parse(bodyStr);

    if (path === '/attendance/bulk' && method === 'POST') {
      const classId = body.classId;
      const date = body.attendanceDate;
      const params = new URLSearchParams();
      if (classId) params.set('classId', String(classId));
      if (date) {
        params.set('fromDate', date);
        params.set('toDate', date);
      }
      const cachePath = `/attendance?${params.toString()}`;
      const statusNames = ['Present', 'Absent', 'Late', 'Excused'];
      const records = (body.records || []).map((r: any, index: number) => ({
        id: -(index + 1),
        studentId: r.studentId,
        classId,
        attendanceDate: date,
        status: r.status,
        statusName: statusNames[r.status] || 'Present',
        remarks: r.remarks || ''
      }));
      setCachedApiResponse(cachePath, { success: true, data: records });
    }

    if (path === '/grades/class-sheet' && method === 'POST') {
      const classId = body.classId;
      const period = body.period || 'sem1';
      const params = new URLSearchParams();
      if (classId && classId > 0) params.set('classId', String(classId));
      if (period) params.set('period', period);
      const exactKey = params.toString() ? `/grades/class-sheet?${params.toString()}` : '/grades/class-sheet';
      const fallbackKey = `/grades/class-sheet?period=${encodeURIComponent(period)}`;
      const cacheKeys = Array.from(new Set([
        exactKey,
        fallbackKey,
        classId ? `/grades/class-sheet?classId=${classId}` : '/grades/class-sheet',
        '/grades/class-sheet'
      ]));
      for (const key of cacheKeys) {
        const cached = getCachedApiResponse<any>(key);
        if (cached?.success && cached?.data?.students) {
          const entryMap = new Map<string, number | null>();
          for (const e of body.entries || []) {
            entryMap.set(`${e.studentId}_${e.subjectId}`, e.score);
          }
          cached.data.students = cached.data.students.map((st: any) => {
            const updatedScores = { ...(st.scores || {}) };
            for (const e of body.entries || []) {
              if (e.studentId === st.studentId) {
                updatedScores[e.subjectId] = e.score;
              }
            }
            return { ...st, scores: updatedScores };
          });
          setCachedApiResponse(key, cached);
        }
      }
    }
  } catch {}
}
