import type { Teacher, User } from './types';

/**
 * Resizes and compresses an uploaded image File into a compact JPEG Data URL
 * so photos load instantaneously and keep SQLite/localStorage usage small.
 */
export function compressImageToDataUrl(
  file: File,
  maxSize = 256,
  quality = 0.85
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.onload = () => {
      const rawDataUrl = reader.result;
      if (typeof rawDataUrl !== 'string') {
        reject(new Error('Invalid image file content'));
        return;
      }

      const img = new Image();
      img.onerror = () => resolve(rawDataUrl);
      img.onload = () => {
        try {
          const width = img.naturalWidth || img.width;
          const height = img.naturalHeight || img.height;
          if (!width || !height) {
            resolve(rawDataUrl);
            return;
          }

          const scale = Math.min(1, maxSize / Math.max(width, height));
          const targetWidth = Math.max(1, Math.round(width * scale));
          const targetHeight = Math.max(1, Math.round(height * scale));

          const canvas = document.createElement('canvas');
          canvas.width = targetWidth;
          canvas.height = targetHeight;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(rawDataUrl);
            return;
          }

          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, targetWidth, targetHeight);
          ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
          resolve(canvas.toDataURL('image/jpeg', quality));
        } catch {
          resolve(rawDataUrl);
        }
      };
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Finds the matching Teacher record for the currently signed-in User.
 */
export function findTeacherForUser(
  teachers: Teacher[],
  user?: User | null
): Teacher | undefined {
  if (!user || teachers.length === 0) return undefined;

  if (user.teacherId) {
    const byId = teachers.find((t) => t.id === user.teacherId);
    if (byId) return byId;
  }

  const emailLower = user.email?.trim().toLowerCase();
  const usernameLower = user.username?.trim().toLowerCase();
  if (emailLower || usernameLower) {
    const byEmail = teachers.find((t) => {
      const teacherEmail = t.email?.trim().toLowerCase();
      return Boolean(
        teacherEmail &&
          (teacherEmail === emailLower || teacherEmail === usernameLower)
      );
    });
    if (byEmail) return byEmail;
  }

  const khmerName = user.fullNameKhmer?.trim();
  if (khmerName) {
    const byKhmer = teachers.find((t) => t.khmerName.trim() === khmerName);
    if (byKhmer) return byKhmer;
  }

  return undefined;
}
