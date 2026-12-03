import type { SchoolClass, Student, Teacher, User } from './types';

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

/**
 * Returns the classes where the signed-in Teacher is assigned as Homeroom Teacher (គ្រូបន្ទុកថ្នាក់).
 */
export function getHomeroomClassesForUser(
  classes: SchoolClass[],
  user?: User | null,
  teachers?: Teacher[]
): SchoolClass[] {
  if (!user || user.role !== 'Teacher' || classes.length === 0) {
    return [];
  }

  const matchedTeacher = teachers ? findTeacherForUser(teachers, user) : undefined;
  const userTeacherId = user.teacherId;
  const matchedTeacherId = matchedTeacher?.id;
  const teacherNames = new Set(
    [matchedTeacher?.khmerName, user.fullNameKhmer]
      .map((n) => n?.trim())
      .filter((n): n is string => Boolean(n))
  );

  return classes.filter((cls) => {
    if (userTeacherId && cls.homeroomTeacherId === userTeacherId) return true;
    if (matchedTeacherId && cls.homeroomTeacherId === matchedTeacherId) return true;
    const hrName = cls.homeroomTeacherName?.trim();
    return Boolean(hrName && teacherNames.has(hrName));
  });
}

/**
 * Checks whether a student belongs to any class in the provided list.
 */
export function isStudentInClasses(
  student: Student,
  allowedClasses: SchoolClass[]
): boolean {
  if (allowedClasses.length === 0) return false;
  const idSet = new Set(allowedClasses.map((c) => c.id));
  const nameSet = new Set(allowedClasses.map((c) => c.name.trim()));
  if (student.currentClassId && idSet.has(student.currentClassId)) return true;
  const clsName = student.currentClassName?.trim();
  return Boolean(clsName && nameSet.has(clsName));
}
