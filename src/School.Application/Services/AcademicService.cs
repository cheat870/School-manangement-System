using Microsoft.EntityFrameworkCore;
using School.Application.Common;
using School.Application.Common.Interfaces;
using School.Application.DTOs;
using School.Domain.Entities;
using School.Domain.Enums;

namespace School.Application.Services;

public class AcademicService
{
    private readonly IApplicationDbContext _context;
    private readonly IAuditService _auditService;

    public AcademicService(IApplicationDbContext context, IAuditService auditService)
    {
        _context = context;
        _auditService = auditService;
    }

    // --- Academic Years ---
    public async Task<ApiResponse<List<AcademicYearDto>>> GetAcademicYearsAsync(CancellationToken cancellationToken = default)
    {
        var years = await _context.AcademicYears
            .Include(y => y.Classes)
            .Include(y => y.Enrollments)
            .OrderByDescending(y => y.StartDate)
            .ToListAsync(cancellationToken);

        var dtos = years.Select(y => new AcademicYearDto
        {
            Id = (int)y.Id,
            Name = y.Name,
            StartDate = y.StartDate,
            EndDate = y.EndDate,
            IsActive = y.IsActive,
            ClassCount = y.Classes.Count,
            StudentCount = y.Enrollments.Count(e => e.Status == EnrollmentStatus.Active)
        }).ToList();

        return ApiResponse<List<AcademicYearDto>>.Ok(dtos);
    }

    public async Task<ApiResponse<AcademicYearDto>> CreateAcademicYearAsync(CreateAcademicYearDto request, CancellationToken cancellationToken = default)
    {
        if (request.EndDate < request.StartDate)
        {
            return ApiResponse<AcademicYearDto>.Fail("VALIDATION_ERROR", "End date must be greater than or equal to start date.");
        }

        var exists = await _context.AcademicYears.AnyAsync(y => y.Name == request.Name.Trim(), cancellationToken);
        if (exists)
        {
            return ApiResponse<AcademicYearDto>.Fail("DUPLICATE", "An academic year with this name already exists.");
        }

        if (request.IsActive)
        {
            var existingActives = await _context.AcademicYears.Where(y => y.IsActive).ToListAsync(cancellationToken);
            foreach (var active in existingActives)
            {
                active.IsActive = false;
            }
        }

        var year = new AcademicYear
        {
            Name = request.Name.Trim(),
            StartDate = request.StartDate,
            EndDate = request.EndDate,
            IsActive = request.IsActive
        };

        _context.AcademicYears.Add(year);
        await _context.SaveChangesAsync(cancellationToken);

        await _auditService.LogAsync("Create", "AcademicYear", year.Id.ToString(), $"Created academic year {year.Name}.", cancellationToken);

        return ApiResponse<AcademicYearDto>.Ok(new AcademicYearDto
        {
            Id = (int)year.Id,
            Name = year.Name,
            StartDate = year.StartDate,
            EndDate = year.EndDate,
            IsActive = year.IsActive
        });
    }

    // --- Classes ---
    public async Task<ApiResponse<List<SchoolClassDto>>> GetClassesAsync(int? academicYearId = null, CancellationToken cancellationToken = default)
    {
        var query = _context.SchoolClasses
            .Include(c => c.AcademicYear)
            .Include(c => c.HomeroomTeacher)
            .Include(c => c.Enrollments)
            .AsNoTracking();

        if (academicYearId.HasValue)
        {
            query = query.Where(c => c.AcademicYearId == academicYearId.Value);
        }

        var classes = await query.OrderBy(c => c.GradeLevel).ThenBy(c => c.Name).ToListAsync(cancellationToken);

        var dtos = classes.Select(c => new SchoolClassDto
        {
            Id = c.Id,
            Name = c.Name,
            GradeLevel = c.GradeLevel,
            AcademicYearId = c.AcademicYearId,
            AcademicYearName = c.AcademicYear?.Name ?? "",
            HomeroomTeacherId = c.HomeroomTeacherId,
            HomeroomTeacherName = c.HomeroomTeacher?.KhmerName,
            RoomNumber = c.RoomNumber,
            Capacity = c.Capacity,
            EnrolledStudentCount = c.Enrollments.Count(e => e.Status == EnrollmentStatus.Active)
        }).ToList();

        return ApiResponse<List<SchoolClassDto>>.Ok(dtos);
    }

    public async Task<ApiResponse<SchoolClassDto>> CreateClassAsync(CreateSchoolClassDto request, CancellationToken cancellationToken = default)
    {
        var name = request.Name?.Trim() ?? string.Empty;
        var gradeLevel = request.GradeLevel?.Trim() ?? string.Empty;
        if (string.IsNullOrWhiteSpace(name) || string.IsNullOrWhiteSpace(gradeLevel))
        {
            return ApiResponse<SchoolClassDto>.Fail("VALIDATION", "Class name and grade level are required.");
        }

        var academicYearId = request.AcademicYearId;
        if (academicYearId <= 0)
        {
            var activeYear = await _context.AcademicYears.FirstOrDefaultAsync(y => y.IsActive, cancellationToken)
                ?? await _context.AcademicYears.FirstOrDefaultAsync(cancellationToken);
            if (activeYear == null)
            {
                return ApiResponse<SchoolClassDto>.Fail("NO_ACADEMIC_YEAR", "No active academic year found.");
            }
            academicYearId = activeYear.Id;
        }

        var exists = await _context.SchoolClasses.AnyAsync(
            c => c.Name.ToLower() == name.ToLower() && c.AcademicYearId == academicYearId,
            cancellationToken);

        if (exists)
        {
            return ApiResponse<SchoolClassDto>.Fail("DUPLICATE", $"ថ្នាក់រៀន \"{name}\" មានរួចហើយក្នុងឆ្នាំសិក្សានេះ (Class already exists).");
        }

        var schoolClass = new SchoolClass
        {
            Name = name,
            GradeLevel = gradeLevel,
            AcademicYearId = academicYearId,
            HomeroomTeacherId = request.HomeroomTeacherId is > 0 ? request.HomeroomTeacherId : null,
            RoomNumber = string.IsNullOrWhiteSpace(request.RoomNumber) ? null : request.RoomNumber.Trim(),
            Capacity = request.Capacity > 0 ? request.Capacity : 45
        };

        _context.SchoolClasses.Add(schoolClass);
        await _context.SaveChangesAsync(cancellationToken);

        await _auditService.LogAsync("Create", "SchoolClass", schoolClass.Id.ToString(), $"Created class {schoolClass.Name}.", cancellationToken);

        return await MapClassDtoAsync(schoolClass, 0, cancellationToken);
    }

    public async Task<ApiResponse<SchoolClassDto>> UpdateClassAsync(long id, CreateSchoolClassDto request, CancellationToken cancellationToken = default)
    {
        var schoolClass = await _context.SchoolClasses.FindAsync(new object[] { id }, cancellationToken);
        if (schoolClass == null)
            return ApiResponse<SchoolClassDto>.Fail("NOT_FOUND", "Class not found.");

        var name = request.Name?.Trim() ?? string.Empty;
        var gradeLevel = request.GradeLevel?.Trim() ?? string.Empty;
        if (string.IsNullOrWhiteSpace(name) || string.IsNullOrWhiteSpace(gradeLevel))
        {
            return ApiResponse<SchoolClassDto>.Fail("VALIDATION", "Class name and grade level are required.");
        }

        var yearId = request.AcademicYearId > 0 ? request.AcademicYearId : schoolClass.AcademicYearId;
        var duplicate = await _context.SchoolClasses.AnyAsync(
            c => c.Id != id && c.Name.ToLower() == name.ToLower() && c.AcademicYearId == yearId,
            cancellationToken);

        if (duplicate)
        {
            return ApiResponse<SchoolClassDto>.Fail("DUPLICATE", $"ថ្នាក់រៀន \"{name}\" មានរួចហើយក្នុងឆ្នាំសិក្សានេះ។");
        }

        schoolClass.Name = name;
        schoolClass.GradeLevel = gradeLevel;
        schoolClass.AcademicYearId = yearId;
        schoolClass.HomeroomTeacherId = request.HomeroomTeacherId is > 0 ? request.HomeroomTeacherId : null;
        schoolClass.RoomNumber = string.IsNullOrWhiteSpace(request.RoomNumber) ? null : request.RoomNumber.Trim();
        schoolClass.Capacity = request.Capacity > 0 ? request.Capacity : schoolClass.Capacity;

        await _context.SaveChangesAsync(cancellationToken);
        await _auditService.LogAsync("Update", "SchoolClass", schoolClass.Id.ToString(), $"Updated class {schoolClass.Name}.", cancellationToken);

        var activeCount = await _context.Enrollments.CountAsync(e => e.ClassId == id && e.Status == EnrollmentStatus.Active, cancellationToken);
        return await MapClassDtoAsync(schoolClass, activeCount, cancellationToken);
    }

    public async Task<ApiResponse<bool>> DeleteClassAsync(long id, CancellationToken cancellationToken = default)
    {
        var schoolClass = await _context.SchoolClasses.FindAsync(new object[] { id }, cancellationToken);
        if (schoolClass == null)
            return ApiResponse<bool>.Fail("NOT_FOUND", "Class not found.");

        var exams = await _context.Exams.Where(e => e.ClassId == id).ToListAsync(cancellationToken);
        if (exams.Any())
        {
            var examIds = exams.Select(e => e.Id).ToList();
            var gradeRecords = await _context.GradeRecords.Where(g => examIds.Contains(g.ExamId)).ToListAsync(cancellationToken);
            if (gradeRecords.Any()) _context.GradeRecords.RemoveRange(gradeRecords);
            _context.Exams.RemoveRange(exams);
        }

        var timetables = await _context.Timetables.Where(t => t.ClassId == id).ToListAsync(cancellationToken);
        if (timetables.Any()) _context.Timetables.RemoveRange(timetables);

        var assignments = await _context.TeacherAssignments.Where(ta => ta.ClassId == id).ToListAsync(cancellationToken);
        if (assignments.Any()) _context.TeacherAssignments.RemoveRange(assignments);

        var classSubjects = await _context.ClassSubjects.Where(cs => cs.ClassId == id).ToListAsync(cancellationToken);
        if (classSubjects.Any()) _context.ClassSubjects.RemoveRange(classSubjects);

        var sessionLogs = await _context.AttendanceSessionLogs.Where(a => a.ClassId == id).ToListAsync(cancellationToken);
        if (sessionLogs.Any()) _context.AttendanceSessionLogs.RemoveRange(sessionLogs);

        var attendance = await _context.AttendanceRecords.Where(a => a.ClassId == id).ToListAsync(cancellationToken);
        if (attendance.Any()) _context.AttendanceRecords.RemoveRange(attendance);

        var enrollments = await _context.Enrollments.Where(e => e.ClassId == id).ToListAsync(cancellationToken);
        if (enrollments.Any()) _context.Enrollments.RemoveRange(enrollments);

        _context.SchoolClasses.Remove(schoolClass);
        await _context.SaveChangesAsync(cancellationToken);
        await _auditService.LogAsync("Delete", "SchoolClass", id.ToString(), $"Deleted class {schoolClass.Name}.", cancellationToken);

        return ApiResponse<bool>.Ok(true, $"Deleted class {schoolClass.Name}.");
    }

    public async Task<ApiResponse<bool>> PurgeAllDataAsync(CancellationToken cancellationToken = default)
    {
        if (await _context.GradeRecords.AnyAsync(cancellationToken))
        {
            _context.GradeRecords.RemoveRange(await _context.GradeRecords.ToListAsync(cancellationToken));
            await _context.SaveChangesAsync(cancellationToken);
        }
        if (await _context.Exams.AnyAsync(cancellationToken))
        {
            _context.Exams.RemoveRange(await _context.Exams.ToListAsync(cancellationToken));
            await _context.SaveChangesAsync(cancellationToken);
        }
        if (await _context.AttendanceSessionLogs.AnyAsync(cancellationToken))
        {
            _context.AttendanceSessionLogs.RemoveRange(await _context.AttendanceSessionLogs.ToListAsync(cancellationToken));
            await _context.SaveChangesAsync(cancellationToken);
        }
        if (await _context.AttendanceRecords.AnyAsync(cancellationToken))
        {
            _context.AttendanceRecords.RemoveRange(await _context.AttendanceRecords.ToListAsync(cancellationToken));
            await _context.SaveChangesAsync(cancellationToken);
        }
        if (await _context.Timetables.AnyAsync(cancellationToken))
        {
            _context.Timetables.RemoveRange(await _context.Timetables.ToListAsync(cancellationToken));
            await _context.SaveChangesAsync(cancellationToken);
        }
        if (await _context.StudentSubjectEnrollments.AnyAsync(cancellationToken))
        {
            _context.StudentSubjectEnrollments.RemoveRange(await _context.StudentSubjectEnrollments.ToListAsync(cancellationToken));
            await _context.SaveChangesAsync(cancellationToken);
        }
        if (await _context.Enrollments.AnyAsync(cancellationToken))
        {
            _context.Enrollments.RemoveRange(await _context.Enrollments.ToListAsync(cancellationToken));
            await _context.SaveChangesAsync(cancellationToken);
        }
        if (await _context.Payments.AnyAsync(cancellationToken))
        {
            _context.Payments.RemoveRange(await _context.Payments.ToListAsync(cancellationToken));
            await _context.SaveChangesAsync(cancellationToken);
        }
        if (await _context.InvoiceItems.AnyAsync(cancellationToken))
        {
            _context.InvoiceItems.RemoveRange(await _context.InvoiceItems.ToListAsync(cancellationToken));
            await _context.SaveChangesAsync(cancellationToken);
        }
        if (await _context.StudentInvoices.AnyAsync(cancellationToken))
        {
            _context.StudentInvoices.RemoveRange(await _context.StudentInvoices.ToListAsync(cancellationToken));
            await _context.SaveChangesAsync(cancellationToken);
        }
        if (await _context.Students.AnyAsync(cancellationToken))
        {
            _context.Students.RemoveRange(await _context.Students.ToListAsync(cancellationToken));
            await _context.SaveChangesAsync(cancellationToken);
        }
        if (await _context.TeacherAssignments.AnyAsync(cancellationToken))
        {
            _context.TeacherAssignments.RemoveRange(await _context.TeacherAssignments.ToListAsync(cancellationToken));
            await _context.SaveChangesAsync(cancellationToken);
        }
        if (await _context.ClassSubjects.AnyAsync(cancellationToken))
        {
            _context.ClassSubjects.RemoveRange(await _context.ClassSubjects.ToListAsync(cancellationToken));
            await _context.SaveChangesAsync(cancellationToken);
        }
        if (await _context.SchoolClasses.AnyAsync(cancellationToken))
        {
            _context.SchoolClasses.RemoveRange(await _context.SchoolClasses.ToListAsync(cancellationToken));
            await _context.SaveChangesAsync(cancellationToken);
        }
        if (await _context.Teachers.AnyAsync(cancellationToken))
        {
            _context.Teachers.RemoveRange(await _context.Teachers.ToListAsync(cancellationToken));
            await _context.SaveChangesAsync(cancellationToken);
        }
        if (await _context.Announcements.AnyAsync(cancellationToken))
        {
            _context.Announcements.RemoveRange(await _context.Announcements.ToListAsync(cancellationToken));
            await _context.SaveChangesAsync(cancellationToken);
        }
        var nonAdminUsers = await _context.Users.Where(u => u.Username != "admin").ToListAsync(cancellationToken);
        if (nonAdminUsers.Any())
        {
            _context.Users.RemoveRange(nonAdminUsers);
            await _context.SaveChangesAsync(cancellationToken);
        }

        return ApiResponse<bool>.Ok(true, "All data purged successfully.");
    }

    private async Task<ApiResponse<SchoolClassDto>> MapClassDtoAsync(SchoolClass schoolClass, int enrolledCount, CancellationToken cancellationToken)
    {
        var year = await _context.AcademicYears.FindAsync(new object[] { (long)schoolClass.AcademicYearId }, cancellationToken);
        var teacher = schoolClass.HomeroomTeacherId.HasValue
            ? await _context.Teachers.FindAsync(new object[] { schoolClass.HomeroomTeacherId.Value }, cancellationToken)
            : null;

        return ApiResponse<SchoolClassDto>.Ok(new SchoolClassDto
        {
            Id = schoolClass.Id,
            Name = schoolClass.Name,
            GradeLevel = schoolClass.GradeLevel,
            AcademicYearId = schoolClass.AcademicYearId,
            AcademicYearName = year?.Name ?? "",
            HomeroomTeacherId = schoolClass.HomeroomTeacherId,
            HomeroomTeacherName = teacher?.KhmerName,
            RoomNumber = schoolClass.RoomNumber,
            Capacity = schoolClass.Capacity,
            EnrolledStudentCount = enrolledCount
        });
    }

    // --- Subjects ---
    public async Task<ApiResponse<List<SubjectDto>>> GetSubjectsAsync(CancellationToken cancellationToken = default)
    {
        var subjects = await _context.Subjects
            .OrderBy(s => s.Code)
            .ToListAsync(cancellationToken);

        var assignments = await _context.TeacherAssignments
            .Include(ta => ta.Teacher)
            .ToListAsync(cancellationToken);

        var enrollmentCounts = await _context.StudentSubjectEnrollments
            .Where(sse => sse.IsActive)
            .GroupBy(sse => sse.SubjectId)
            .Select(g => new { SubjectId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.SubjectId, x => x.Count, cancellationToken);

        var dtos = subjects.Select(s => new SubjectDto
        {
            Id = s.Id,
            Code = s.Code,
            KhmerName = s.KhmerName,
            EnglishName = s.EnglishName,
            CreditHours = s.CreditHours,
            IsActive = s.IsActive,
            TeacherName = assignments.FirstOrDefault(a => a.SubjectId == s.Id)?.Teacher?.KhmerName,
            EnrolledCount = enrollmentCounts.TryGetValue(s.Id, out var c) ? c : 0
        }).ToList();

        return ApiResponse<List<SubjectDto>>.Ok(dtos);
    }

    // --- Student Subject Enrollments (Track & Elective Selection) ---
    public async Task<ApiResponse<List<StudentSubjectEnrollmentDto>>> GetStudentSubjectsAsync(long studentId, CancellationToken cancellationToken = default)
    {
        var studentExists = await _context.Students.AnyAsync(s => s.Id == studentId, cancellationToken);
        if (!studentExists)
        {
            return ApiResponse<List<StudentSubjectEnrollmentDto>>.Fail("NOT_FOUND", "Student not found.");
        }

        var items = await _context.StudentSubjectEnrollments
            .Include(sse => sse.Subject)
            .Where(sse => sse.StudentId == studentId && sse.IsActive)
            .OrderBy(sse => sse.Subject.Code)
            .ToListAsync(cancellationToken);

        var assignments = await _context.TeacherAssignments
            .Include(ta => ta.Teacher)
            .ToListAsync(cancellationToken);

        var dtos = items.Select(sse => new StudentSubjectEnrollmentDto
        {
            Id = sse.Id,
            StudentId = sse.StudentId,
            SubjectId = sse.SubjectId,
            Code = sse.Subject.Code,
            KhmerName = sse.Subject.KhmerName,
            EnglishName = sse.Subject.EnglishName,
            CreditHours = sse.Subject.CreditHours,
            TeacherName = assignments.FirstOrDefault(a => a.SubjectId == sse.SubjectId)?.Teacher?.KhmerName,
            EnrolledAtUtc = sse.EnrolledAtUtc
        }).ToList();

        return ApiResponse<List<StudentSubjectEnrollmentDto>>.Ok(dtos);
    }

    public async Task<ApiResponse<StudentSubjectEnrollmentDto>> EnrollStudentSubjectAsync(long studentId, long subjectId, CancellationToken cancellationToken = default)
    {
        var student = await _context.Students.FindAsync(new object[] { studentId }, cancellationToken);
        if (student == null) return ApiResponse<StudentSubjectEnrollmentDto>.Fail("NOT_FOUND", "Student not found.");

        var subject = await _context.Subjects.FindAsync(new object[] { subjectId }, cancellationToken);
        if (subject == null) return ApiResponse<StudentSubjectEnrollmentDto>.Fail("NOT_FOUND", "Subject not found.");

        var activeYear = await _context.AcademicYears.FirstOrDefaultAsync(y => y.IsActive, cancellationToken)
            ?? await _context.AcademicYears.FirstOrDefaultAsync(cancellationToken);
        if (activeYear == null) return ApiResponse<StudentSubjectEnrollmentDto>.Fail("VALIDATION_ERROR", "No academic year found.");

        var existing = await _context.StudentSubjectEnrollments
            .FirstOrDefaultAsync(sse => sse.StudentId == studentId && sse.SubjectId == subjectId, cancellationToken);

        if (existing != null)
        {
            if (existing.IsActive)
            {
                return ApiResponse<StudentSubjectEnrollmentDto>.Fail("DUPLICATE", "មុខវិជ្ជានេះត្រូវបានជ្រើសរើសរួចរាល់ហើយ!");
            }
            existing.IsActive = true;
            existing.EnrolledAtUtc = DateTime.UtcNow;
            existing.UpdatedAtUtc = DateTime.UtcNow;
        }
        else
        {
            existing = new StudentSubjectEnrollment
            {
                StudentId = studentId,
                SubjectId = subjectId,
                AcademicYearId = activeYear.Id,
                EnrolledAtUtc = DateTime.UtcNow,
                IsActive = true
            };
            _context.StudentSubjectEnrollments.Add(existing);
        }

        await _context.SaveChangesAsync(cancellationToken);
        await _auditService.LogAsync("EnrollSubject", "StudentSubjectEnrollment", existing.Id.ToString(), $"Enrolled {student.KhmerName} in subject {subject.KhmerName}.", cancellationToken);

        return ApiResponse<StudentSubjectEnrollmentDto>.Ok(new StudentSubjectEnrollmentDto
        {
            Id = existing.Id,
            StudentId = studentId,
            SubjectId = subjectId,
            Code = subject.Code,
            KhmerName = subject.KhmerName,
            EnglishName = subject.EnglishName,
            CreditHours = subject.CreditHours,
            EnrolledAtUtc = existing.EnrolledAtUtc
        });
    }

    public async Task<ApiResponse<bool>> DropStudentSubjectAsync(long studentId, long subjectId, CancellationToken cancellationToken = default)
    {
        var existing = await _context.StudentSubjectEnrollments
            .Include(sse => sse.Student)
            .Include(sse => sse.Subject)
            .FirstOrDefaultAsync(sse => sse.StudentId == studentId && sse.SubjectId == subjectId && sse.IsActive, cancellationToken);

        if (existing == null)
        {
            return ApiResponse<bool>.Fail("NOT_FOUND", "Subject enrollment not found.");
        }

        existing.IsActive = false;
        existing.UpdatedAtUtc = DateTime.UtcNow;
        await _context.SaveChangesAsync(cancellationToken);

        await _auditService.LogAsync("DropSubject", "StudentSubjectEnrollment", existing.Id.ToString(), $"Dropped subject {existing.Subject.KhmerName} for {existing.Student.KhmerName}.", cancellationToken);
        return ApiResponse<bool>.Ok(true, "Subject dropped successfully.");
    }

    public async Task<ApiResponse<SubjectDto>> CreateSubjectAsync(CreateSubjectDto request, CancellationToken cancellationToken = default)
    {
        var normalizedCode = request.Code.Trim().ToUpperInvariant();
        if (string.IsNullOrWhiteSpace(normalizedCode) || string.IsNullOrWhiteSpace(request.KhmerName))
        {
            return ApiResponse<SubjectDto>.Fail("VALIDATION_ERROR", "សូមបញ្ចូលកូដ និងឈ្មោះមុខវិជ្ជា (Subject code and Khmer name are required).");
        }

        var exists = await _context.Subjects.AnyAsync(s => s.Code == normalizedCode, cancellationToken);
        if (exists)
        {
            return ApiResponse<SubjectDto>.Fail("DUPLICATE", "A subject with this code already exists.");
        }

        var subject = new Subject
        {
            Code = normalizedCode,
            KhmerName = request.KhmerName.Trim(),
            EnglishName = request.EnglishName?.Trim(),
            CreditHours = Math.Max(1, request.CreditHours),
            IsActive = request.IsActive
        };

        _context.Subjects.Add(subject);
        await _context.SaveChangesAsync(cancellationToken);

        await _auditService.LogAsync("Create", "Subject", subject.Id.ToString(), $"Created subject {subject.Code}.", cancellationToken);

        return ApiResponse<SubjectDto>.Ok(new SubjectDto
        {
            Id = subject.Id,
            Code = subject.Code,
            KhmerName = subject.KhmerName,
            EnglishName = subject.EnglishName,
            CreditHours = subject.CreditHours,
            IsActive = subject.IsActive
        });
    }

    public async Task<ApiResponse<SubjectDto>> UpdateSubjectAsync(long id, CreateSubjectDto request, CancellationToken cancellationToken = default)
    {
        var subject = await _context.Subjects.FindAsync(new object[] { id }, cancellationToken);
        if (subject == null)
        {
            return ApiResponse<SubjectDto>.Fail("NOT_FOUND", "Subject not found.");
        }

        var normalizedCode = request.Code.Trim().ToUpperInvariant();
        if (string.IsNullOrWhiteSpace(normalizedCode) || string.IsNullOrWhiteSpace(request.KhmerName))
        {
            return ApiResponse<SubjectDto>.Fail("VALIDATION_ERROR", "សូមបញ្ចូលកូដ និងឈ្មោះមុខវិជ្ជា (Subject code and Khmer name are required).");
        }

        var duplicateCode = await _context.Subjects.AnyAsync(s => s.Code == normalizedCode && s.Id != id, cancellationToken);
        if (duplicateCode)
        {
            return ApiResponse<SubjectDto>.Fail("DUPLICATE", "មានមុខវិជ្ជាប្រើកូដនេះរួចហើយ (Subject code already exists).");
        }

        subject.Code = normalizedCode;
        subject.KhmerName = request.KhmerName.Trim();
        subject.EnglishName = request.EnglishName?.Trim();
        subject.CreditHours = Math.Max(1, request.CreditHours);
        subject.IsActive = request.IsActive;
        subject.UpdatedAtUtc = DateTime.UtcNow;

        await _context.SaveChangesAsync(cancellationToken);
        await _auditService.LogAsync("Update", "Subject", subject.Id.ToString(), $"Updated subject {subject.Code} ({subject.KhmerName}).", cancellationToken);

        return ApiResponse<SubjectDto>.Ok(new SubjectDto
        {
            Id = subject.Id,
            Code = subject.Code,
            KhmerName = subject.KhmerName,
            EnglishName = subject.EnglishName,
            CreditHours = subject.CreditHours,
            IsActive = subject.IsActive
        });
    }

    public async Task<ApiResponse<bool>> DeleteSubjectAsync(long id, CancellationToken cancellationToken = default)
    {
        var subject = await _context.Subjects.FindAsync(new object[] { id }, cancellationToken);
        if (subject == null)
        {
            return ApiResponse<bool>.Fail("NOT_FOUND", "Subject not found.");
        }

        var inUse =
            await _context.Exams.AnyAsync(e => e.SubjectId == id, cancellationToken) ||
            await _context.Timetables.AnyAsync(t => t.SubjectId == id, cancellationToken) ||
            await _context.StudentSubjectEnrollments.AnyAsync(s => s.SubjectId == id, cancellationToken);

        if (inUse)
        {
            return ApiResponse<bool>.Fail(
                "IN_USE",
                "មិនអាចលុបមុខវិជ្ជានេះបានទេ ព្រោះវាត្រូវបានប្រើក្នុងកាលវិភាគ ឬពិន្ទុប្រឡងរួចហើយ (សូមបិទស្ថានភាព Active ជំនួសវិញ)។");
        }

        var classLinks = await _context.ClassSubjects.Where(cs => cs.SubjectId == id).ToListAsync(cancellationToken);
        if (classLinks.Count > 0)
        {
            _context.ClassSubjects.RemoveRange(classLinks);
        }

        _context.Subjects.Remove(subject);
        await _context.SaveChangesAsync(cancellationToken);
        await _auditService.LogAsync("Delete", "Subject", subject.Id.ToString(), $"Deleted subject {subject.Code}.", cancellationToken);
        return ApiResponse<bool>.Ok(true, "Subject deleted successfully.");
    }

    // --- Enrollments ---
    public async Task<ApiResponse<EnrollmentDto>> EnrollStudentAsync(CreateEnrollmentDto request, CancellationToken cancellationToken = default)
    {
        var student = await _context.Students.FindAsync(new object[] { request.StudentId }, cancellationToken);
        if (student == null)
        {
            return ApiResponse<EnrollmentDto>.Fail("NOT_FOUND", "Student not found.");
        }

        var schoolClass = await _context.SchoolClasses.FindAsync(new object[] { request.ClassId }, cancellationToken);
        if (schoolClass == null)
        {
            return ApiResponse<EnrollmentDto>.Fail("NOT_FOUND", "Class not found.");
        }

        // Prevent duplicate active enrollment
        var alreadyEnrolled = await _context.Enrollments.AnyAsync(
            e => e.StudentId == request.StudentId && e.ClassId == request.ClassId && e.Status == EnrollmentStatus.Active,
            cancellationToken);

        if (alreadyEnrolled)
        {
            return ApiResponse<EnrollmentDto>.Fail("DUPLICATE_ENROLLMENT", "Student is already actively enrolled in this class.");
        }

        var enrollment = new Enrollment
        {
            StudentId = request.StudentId,
            ClassId = request.ClassId,
            AcademicYearId = request.AcademicYearId > 0 ? request.AcademicYearId : schoolClass.AcademicYearId,
            EnrolledAt = DateTime.UtcNow,
            Status = EnrollmentStatus.Active
        };

        _context.Enrollments.Add(enrollment);
        await _context.SaveChangesAsync(cancellationToken);

        await _auditService.LogAsync("Enroll", "Enrollment", enrollment.Id.ToString(), $"Enrolled student {student.KhmerName} in class {schoolClass.Name}.", cancellationToken);

        return ApiResponse<EnrollmentDto>.Ok(new EnrollmentDto
        {
            Id = enrollment.Id,
            StudentId = student.Id,
            StudentNameKhmer = student.KhmerName,
            StudentNameEnglish = student.EnglishName,
            AdmissionNumber = student.AdmissionNumber,
            ClassId = schoolClass.Id,
            ClassName = schoolClass.Name,
            AcademicYearId = enrollment.AcademicYearId,
            EnrolledAt = enrollment.EnrolledAt,
            Status = enrollment.Status
        });
    }

    // --- Timetables ---
    public async Task<ApiResponse<List<TimetableDto>>> GetTimetableAsync(long classId, CancellationToken cancellationToken = default)
    {
        var slots = await _context.Timetables
            .Include(t => t.Class)
            .Include(t => t.Subject)
            .Include(t => t.Teacher)
            .Where(t => t.ClassId == classId)
            .OrderBy(t => t.DayOfWeek)
            .ThenBy(t => t.StartTime)
            .ToListAsync(cancellationToken);

        var dtos = slots.Select(MapToTimetableDto).ToList();
        return ApiResponse<List<TimetableDto>>.Ok(dtos);
    }

    public async Task<ApiResponse<TimetableDto>> CreateTimetableSlotAsync(CreateTimetableDto request, CancellationToken cancellationToken = default)
    {
        var conflict = await _context.Timetables.AnyAsync(
            t => t.ClassId == request.ClassId && t.DayOfWeek == request.DayOfWeek && t.StartTime == request.StartTime,
            cancellationToken);
        if (conflict)
        {
            return ApiResponse<TimetableDto>.Fail("SLOT_OCCUPIED", "ថ្នាក់នេះមានម៉ោងសិក្សានៅពេលនេះរួចហើយ! សូមចុចកែប្រែប្រអប់ដែលមានស្រាប់។");
        }

        // Prevent single teacher from teaching 2 classes simultaneously
        var teacherConflict = await _context.Timetables
            .Include(t => t.Class)
            .Include(t => t.Teacher)
            .FirstOrDefaultAsync(
                t => t.TeacherId == request.TeacherId &&
                     t.DayOfWeek == request.DayOfWeek &&
                     t.StartTime == request.StartTime,
                cancellationToken);
        if (teacherConflict != null)
        {
            var tName = teacherConflict.Teacher?.KhmerName ?? "លោកគ្រូ/អ្នកគ្រូ";
            var cName = teacherConflict.Class?.Name ?? "ថ្នាក់ផ្សេង";
            return ApiResponse<TimetableDto>.Fail("TEACHER_BUSY", $"{tName} មានម៉ោងបង្រៀននៅ {cName} ក្នុងពេលនេះរួចហើយ! មិនអាចបង្រៀនជាន់ម៉ោងគ្នាបានទេ។");
        }

        var limitError = await ValidateTeacherTimetableRulesAsync(request.TeacherId, request.SubjectId, null, cancellationToken);
        if (limitError != null) return limitError;

        var slot = new Timetable
        {
            ClassId = request.ClassId,
            SubjectId = request.SubjectId,
            TeacherId = request.TeacherId,
            DayOfWeek = request.DayOfWeek,
            StartTime = request.StartTime,
            EndTime = request.EndTime,
            Room = string.IsNullOrWhiteSpace(request.Room) ? null : request.Room.Trim()
        };

        _context.Timetables.Add(slot);
        await _context.SaveChangesAsync(cancellationToken);
        await _auditService.LogAsync("CreateTimetableSlot", "Timetable", slot.Id.ToString(), $"Created slot ({slot.DayOfWeek} {slot.StartTime}-{slot.EndTime})", cancellationToken);

        return await GetTimetableSlotByIdAsync(slot.Id, cancellationToken);
    }

    public async Task<ApiResponse<TimetableDto>> UpdateTimetableSlotAsync(long id, CreateTimetableDto request, CancellationToken cancellationToken = default)
    {
        var slot = await _context.Timetables.FindAsync(new object[] { id }, cancellationToken);
        if (slot == null) return ApiResponse<TimetableDto>.Fail("NOT_FOUND", "Timetable slot not found.");

        var oldDay = slot.DayOfWeek;
        var oldStart = slot.StartTime;
        var oldEnd = slot.EndTime;

        // Prevent teacher overlap across different classes
        var teacherConflict = await _context.Timetables
            .Include(t => t.Class)
            .Include(t => t.Teacher)
            .FirstOrDefaultAsync(
                t => t.Id != id &&
                     t.ClassId != slot.ClassId &&
                     t.TeacherId == request.TeacherId &&
                     t.DayOfWeek == request.DayOfWeek &&
                     t.StartTime == request.StartTime,
                cancellationToken);
        if (teacherConflict != null)
        {
            var tName = teacherConflict.Teacher?.KhmerName ?? "លោកគ្រូ/អ្នកគ្រូ";
            var cName = teacherConflict.Class?.Name ?? "ថ្នាក់ផ្សេង";
            return ApiResponse<TimetableDto>.Fail("TEACHER_BUSY", $"{tName} មានម៉ោងបង្រៀននៅ {cName} ក្នុងពេលនេះរួចហើយ! មិនអាចបង្រៀនជាន់ម៉ោងគ្នាបានទេ។");
        }

        if (slot.TeacherId != request.TeacherId || slot.SubjectId != request.SubjectId)
        {
            var limitError = await ValidateTeacherTimetableRulesAsync(request.TeacherId, request.SubjectId, id, cancellationToken);
            if (limitError != null) return limitError;
        }

        // If moved into an occupied slot of the same class, swap the two slots cleanly
        var targetConflict = await _context.Timetables.FirstOrDefaultAsync(
            t => t.Id != id &&
                 t.ClassId == slot.ClassId &&
                 t.DayOfWeek == request.DayOfWeek &&
                 t.StartTime == request.StartTime,
            cancellationToken);

        if (targetConflict != null)
        {
            targetConflict.DayOfWeek = oldDay;
            targetConflict.StartTime = oldStart;
            targetConflict.EndTime = oldEnd;
        }

        slot.SubjectId = request.SubjectId;
        slot.TeacherId = request.TeacherId;
        slot.DayOfWeek = request.DayOfWeek;
        slot.StartTime = request.StartTime;
        slot.EndTime = request.EndTime;
        slot.Room = string.IsNullOrWhiteSpace(request.Room) ? null : request.Room.Trim();

        await _context.SaveChangesAsync(cancellationToken);
        await _auditService.LogAsync("UpdateTimetableSlot", "Timetable", id.ToString(), $"Updated slot ({slot.DayOfWeek} {slot.StartTime}-{slot.EndTime})", cancellationToken);

        return await GetTimetableSlotByIdAsync(slot.Id, cancellationToken);
    }

    public async Task<ApiResponse<bool>> DeleteTimetableSlotAsync(long id, CancellationToken cancellationToken = default)
    {
        var slot = await _context.Timetables.FindAsync(new object[] { id }, cancellationToken);
        if (slot == null) return ApiResponse<bool>.Fail("NOT_FOUND", "Timetable slot not found.");

        _context.Timetables.Remove(slot);
        await _context.SaveChangesAsync(cancellationToken);
        await _auditService.LogAsync("DeleteTimetableSlot", "Timetable", id.ToString(), "Removed timetable slot", cancellationToken);

        return ApiResponse<bool>.Ok(true, "Timetable slot removed.");
    }

    private async Task<ApiResponse<TimetableDto>?> ValidateTeacherTimetableRulesAsync(
        long teacherId,
        long subjectId,
        long? excludeSlotId,
        CancellationToken cancellationToken)
    {
        var query = _context.Timetables
            .Include(t => t.Subject)
            .AsNoTracking()
            .Where(t => t.TeacherId == teacherId);

        if (excludeSlotId.HasValue)
        {
            query = query.Where(t => t.Id != excludeSlotId.Value);
        }

        var existingSlots = await query.ToListAsync(cancellationToken);
        var teacher = await _context.Teachers.AsNoTracking()
            .FirstOrDefaultAsync(t => t.Id == teacherId, cancellationToken);
        var tName = teacher?.KhmerName ?? "លោកគ្រូ/អ្នកគ្រូ";

        if (existingSlots.Count >= MoeysTimetableBuilder.StandardHighSchoolWeeklyHours)
        {
            return ApiResponse<TimetableDto>.Fail(
                "TEACHER_OVERLOAD",
                $"{tName} បង្រៀនគ្រប់បទដ្ឋាន {MoeysTimetableBuilder.StandardHighSchoolWeeklyHours} ម៉ោង/សប្តាហ៍រួចហើយ! មិនអាចដាក់លើស ១៨ ម៉ោងបានទេ។");
        }

        var targetSubject = await _context.Subjects.AsNoTracking()
            .FirstOrDefaultAsync(s => s.Id == subjectId, cancellationToken);
        if (targetSubject != null && existingSlots.Count > 0)
        {
            var targetDisc = MoeysTimetableBuilder.GetSubjectDiscipline(targetSubject.Code);
            var conflictSlot = existingSlots.FirstOrDefault(s =>
                s.Subject != null &&
                MoeysTimetableBuilder.GetSubjectDiscipline(s.Subject.Code) != targetDisc);
            if (conflictSlot != null)
            {
                return ApiResponse<TimetableDto>.Fail(
                    "TEACHER_MULTI_SUBJECT",
                    $"{tName} កំពុងបង្រៀនមុខវិជ្ជា «{conflictSlot.Subject.KhmerName}» រួចហើយ! គ្រូម្នាក់បង្រៀនបានតែមួយមុខវិជ្ជាប៉ុណ្ណោះ។");
            }
        }

        return null;
    }

    public async Task<ApiResponse<int>> GenerateMoeysTimetablesAsync(long? classId = null, CancellationToken cancellationToken = default)
    {
        await MoeysTimetableBuilder.EnsureMoeysBaselineDataAsync(_context, cancellationToken);

        var classesQuery = _context.SchoolClasses.AsQueryable();
        var targetClasses = classId.HasValue
            ? await classesQuery.Where(c => c.Id == classId.Value).ToListAsync(cancellationToken)
            : await classesQuery.OrderBy(c => c.Id).ToListAsync(cancellationToken);

        if (!targetClasses.Any())
            return ApiResponse<int>.Fail("NOT_FOUND", "No target classes found to schedule.");

        var subjectsByCode = await _context.Subjects.ToDictionaryAsync(s => s.Code, s => s, cancellationToken);
        var teachers = await _context.Teachers.Where(t => t.Status == TeacherStatus.Active).ToListAsync(cancellationToken);
        if (!teachers.Any())
            return ApiResponse<int>.Fail("NO_TEACHERS", "No active teachers available to assign.");

        var targetIds = targetClasses.Select(c => c.Id).ToHashSet();
        var existingToRemove = await _context.Timetables
            .Where(t => targetIds.Contains(t.ClassId))
            .ToListAsync(cancellationToken);

        if (existingToRemove.Any())
        {
            _context.Timetables.RemoveRange(existingToRemove);
            await _context.SaveChangesAsync(cancellationToken);
        }

        var otherClassSlots = classId.HasValue
            ? await _context.Timetables.Where(t => !targetIds.Contains(t.ClassId)).ToListAsync(cancellationToken)
            : new List<Timetable>();

        var generated = MoeysTimetableBuilder.BuildTimetables(targetClasses, subjectsByCode, teachers, otherClassSlots);
        _context.Timetables.AddRange(generated);
        await _context.SaveChangesAsync(cancellationToken);

        await _auditService.LogAsync(
            "GenerateMoeysTimetable",
            "Timetable",
            classId?.ToString() ?? "ALL",
            $"Generated {generated.Count} official MoEYS Grades 7-12 timetable slots across {targetClasses.Count} class(es).",
            cancellationToken);

        return ApiResponse<int>.Ok(generated.Count, $"Generated {generated.Count} MoEYS timetable slots.");
    }

    public async Task<ApiResponse<BulkPromoteResultDto>> BulkPromoteStudentsAsync(BulkPromoteRequestDto request, CancellationToken cancellationToken = default)
    {
        if (request.Students == null || request.Students.Count == 0)
        {
            return ApiResponse<BulkPromoteResultDto>.Fail("VALIDATION_ERROR", "No students selected for year-end promotion.");
        }

        var studentIds = request.Students.Select(s => s.StudentId).Distinct().ToList();
        var studentsById = await _context.Students
            .Include(s => s.Enrollments)
            .Where(s => studentIds.Contains(s.Id))
            .ToDictionaryAsync(s => s.Id, cancellationToken);

        var targetClassIds = request.Students
            .Where(s => s.TargetClassId.HasValue && s.TargetClassId.Value > 0)
            .Select(s => s.TargetClassId!.Value)
            .Distinct()
            .ToList();

        var classesById = await _context.SchoolClasses
            .Where(c => targetClassIds.Contains(c.Id) || c.Id == request.SourceClassId)
            .ToDictionaryAsync(c => c.Id, cancellationToken);

        int promotedCount = 0;
        int repeatedCount = 0;
        int graduatedCount = 0;
        int skippedCount = 0;
        var now = DateTime.UtcNow;

        foreach (var item in request.Students)
        {
            if (!studentsById.TryGetValue(item.StudentId, out var student))
            {
                skippedCount++;
                continue;
            }

            var action = (item.Action ?? "Promote").Trim().ToLowerInvariant();
            var activeEnrollments = student.Enrollments.Where(e => e.Status == EnrollmentStatus.Active).ToList();

            if (action == "graduate")
            {
                foreach (var enr in activeEnrollments)
                {
                    enr.Status = EnrollmentStatus.Completed;
                }
                student.Status = StudentStatus.Graduated;
                student.UpdatedAtUtc = now;
                graduatedCount++;
                continue;
            }

            if (action == "repeat")
            {
                var targetId = item.TargetClassId.HasValue && item.TargetClassId.Value > 0
                    ? item.TargetClassId.Value
                    : activeEnrollments.FirstOrDefault()?.ClassId ?? request.SourceClassId;

                if (!classesById.TryGetValue(targetId, out var repeatClass))
                {
                    skippedCount++;
                    continue;
                }

                var repeatYearId = request.TargetAcademicYearId.HasValue && request.TargetAcademicYearId.Value > 0
                    ? request.TargetAcademicYearId.Value
                    : repeatClass.AcademicYearId;

                var existingSame = activeEnrollments.FirstOrDefault(e => e.ClassId == repeatClass.Id && e.AcademicYearId == repeatYearId);
                if (existingSame != null && activeEnrollments.Count == 1)
                {
                    student.Status = StudentStatus.Active;
                    student.UpdatedAtUtc = now;
                    repeatedCount++;
                    continue;
                }

                foreach (var enr in activeEnrollments)
                {
                    enr.Status = EnrollmentStatus.Completed;
                }
                _context.Enrollments.Add(new Enrollment
                {
                    StudentId = student.Id,
                    ClassId = repeatClass.Id,
                    AcademicYearId = repeatYearId,
                    EnrolledAt = now,
                    Status = EnrollmentStatus.Active
                });
                student.Status = StudentStatus.Active;
                student.UpdatedAtUtc = now;
                repeatedCount++;
                continue;
            }

            // Default: Promote to target class
            if (!item.TargetClassId.HasValue || !classesById.TryGetValue(item.TargetClassId.Value, out var targetClass))
            {
                return ApiResponse<BulkPromoteResultDto>.Fail("VALIDATION_ERROR", $"សូមជ្រើសរើសថ្នាក់គោលដៅសម្រាប់សិស្ស {student.KhmerName}។");
            }

            var nextYearId = request.TargetAcademicYearId.HasValue && request.TargetAcademicYearId.Value > 0
                ? request.TargetAcademicYearId.Value
                : targetClass.AcademicYearId;

            if (activeEnrollments.Count == 1 && activeEnrollments[0].ClassId == targetClass.Id && activeEnrollments[0].AcademicYearId == nextYearId && student.Status == StudentStatus.Active)
            {
                skippedCount++;
                continue;
            }

            foreach (var enr in activeEnrollments)
            {
                enr.Status = EnrollmentStatus.Completed;
            }

            _context.Enrollments.Add(new Enrollment
            {
                StudentId = student.Id,
                ClassId = targetClass.Id,
                AcademicYearId = nextYearId,
                EnrolledAt = now,
                Status = EnrollmentStatus.Active
            });
            student.Status = StudentStatus.Active;
            student.UpdatedAtUtc = now;
            promotedCount++;
        }

        await _context.SaveChangesAsync(cancellationToken);

        var summary = $"ឡើងថ្នាក់ {promotedCount} នាក់ • ត្រួតថ្នាក់ {repeatedCount} នាក់ • បញ្ចប់ការសិក្សា {graduatedCount} នាក់";
        await _auditService.LogAsync(
            "Promote",
            "Enrollment",
            request.SourceClassId.ToString(),
            $"Year-end promotion from class {request.SourceClassId}: {promotedCount} promoted, {repeatedCount} repeated, {graduatedCount} graduated.",
            cancellationToken);

        return ApiResponse<BulkPromoteResultDto>.Ok(new BulkPromoteResultDto
        {
            PromotedCount = promotedCount,
            RepeatedCount = repeatedCount,
            GraduatedCount = graduatedCount,
            SkippedCount = skippedCount,
            SummaryMessage = summary
        }, summary);
    }

    private static TimetableDto MapToTimetableDto(Timetable t) => new()
    {
        Id = t.Id,
        ClassId = t.ClassId,
        ClassName = t.Class?.Name ?? string.Empty,
        SubjectId = t.SubjectId,
        SubjectCode = t.Subject?.Code ?? string.Empty,
        SubjectName = t.Subject?.KhmerName ?? string.Empty,
        TeacherId = t.TeacherId,
        TeacherName = t.Teacher?.KhmerName ?? string.Empty,
        TeacherPhotoUrl = t.Teacher?.PhotoUrl,
        DayOfWeek = t.DayOfWeek,
        StartTime = t.StartTime,
        EndTime = t.EndTime,
        Room = t.Room
    };

    private async Task<ApiResponse<TimetableDto>> GetTimetableSlotByIdAsync(long id, CancellationToken cancellationToken)
    {
        var t = await _context.Timetables
            .Include(x => x.Class)
            .Include(x => x.Subject)
            .Include(x => x.Teacher)
            .FirstOrDefaultAsync(x => x.Id == id, cancellationToken);

        if (t == null) return ApiResponse<TimetableDto>.Fail("NOT_FOUND", "Slot not found.");

        return ApiResponse<TimetableDto>.Ok(MapToTimetableDto(t));
    }

    public async Task<ApiResponse<List<TimetableDto>>> GetTeacherTimetableAsync(long teacherId, CancellationToken cancellationToken = default)
    {
        var slots = await _context.Timetables
            .Include(t => t.Class)
            .Include(t => t.Subject)
            .Include(t => t.Teacher)
            .Where(t => t.TeacherId == teacherId)
            .OrderBy(t => t.DayOfWeek)
            .ThenBy(t => t.StartTime)
            .ToListAsync(cancellationToken);

        return ApiResponse<List<TimetableDto>>.Ok(slots.Select(MapToTimetableDto).ToList());
    }

    public async Task<long?> ResolveTeacherIdForUserAsync(long userId, CancellationToken cancellationToken = default)
    {
        var user = await _context.Users.AsNoTracking()
            .FirstOrDefaultAsync(u => u.Id == userId, cancellationToken);
        if (user == null) return null;
        if (user.TeacherId.HasValue) return user.TeacherId.Value;

        var emailLower = user.Email?.Trim().ToLowerInvariant();
        var khmerName = user.FullNameKhmer?.Trim();
        var teacher = await _context.Teachers.AsNoTracking()
            .FirstOrDefaultAsync(
                t => t.UserId == user.Id ||
                     (!string.IsNullOrEmpty(emailLower) && t.Email != null && t.Email.ToLower() == emailLower) ||
                     (!string.IsNullOrEmpty(khmerName) && t.KhmerName == khmerName),
                cancellationToken);
        return teacher?.Id;
    }
}
