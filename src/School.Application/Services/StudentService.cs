using Microsoft.EntityFrameworkCore;
using School.Application.Common;
using School.Application.Common.Interfaces;
using School.Application.DTOs;
using School.Domain.Entities;
using School.Domain.Enums;

namespace School.Application.Services;

public class StudentService
{
    private readonly IApplicationDbContext _context;
    private readonly IAuditService _auditService;

    public StudentService(IApplicationDbContext context, IAuditService auditService)
    {
        _context = context;
        _auditService = auditService;
    }

    public async Task<List<long>> GetHomeroomClassIdsForUserAsync(long userId, CancellationToken cancellationToken = default)
    {
        var user = await _context.Users.AsNoTracking()
            .FirstOrDefaultAsync(u => u.Id == userId, cancellationToken);
        if (user == null)
        {
            return new List<long>();
        }

        long? teacherId = user.TeacherId;
        if (!teacherId.HasValue)
        {
            var emailLower = user.Email?.Trim().ToLowerInvariant();
            var khmerName = user.FullNameKhmer?.Trim();
            var matchedTeacher = await _context.Teachers.AsNoTracking()
                .FirstOrDefaultAsync(
                    t => t.UserId == user.Id ||
                         (!string.IsNullOrEmpty(emailLower) && t.Email != null && t.Email.ToLower() == emailLower) ||
                         (!string.IsNullOrEmpty(khmerName) && t.KhmerName == khmerName),
                    cancellationToken);
            teacherId = matchedTeacher?.Id;
        }

        if (!teacherId.HasValue)
        {
            return new List<long>();
        }

        return await _context.SchoolClasses.AsNoTracking()
            .Where(c => c.HomeroomTeacherId == teacherId.Value)
            .Select(c => c.Id)
            .ToListAsync(cancellationToken);
    }

    public async Task<ApiResponse<PagedResult<StudentDto>>> GetStudentsAsync(
        StudentFilterDto filter,
        long? actingUserId = null,
        bool isTeacherOnly = false,
        CancellationToken cancellationToken = default)
    {
        var query = _context.Students
            .Include(s => s.Enrollments)
                .ThenInclude(e => e.Class)
            .AsNoTracking();

        if (isTeacherOnly && actingUserId.HasValue)
        {
            var homeroomClassIds = await GetHomeroomClassIdsForUserAsync(actingUserId.Value, cancellationToken);
            if (homeroomClassIds.Count > 0)
            {
                query = query.Where(s => s.Enrollments.Any(e =>
                    homeroomClassIds.Contains(e.ClassId) && e.Status == EnrollmentStatus.Active));
            }
        }

        if (!string.IsNullOrWhiteSpace(filter.Search))
        {
            var search = filter.Search.Trim().ToLower();
            query = query.Where(s =>
                s.AdmissionNumber.ToLower().Contains(search) ||
                s.KhmerName.ToLower().Contains(search) ||
                (s.EnglishName != null && s.EnglishName.ToLower().Contains(search)) ||
                (s.Phone != null && s.Phone.Contains(search)) ||
                (s.GuardianName != null && s.GuardianName.ToLower().Contains(search)));
        }

        // Default to showing active students unless a specific status filter is requested
        if (filter.Status.HasValue)
        {
            query = query.Where(s => s.Status == filter.Status.Value);
        }
        else
        {
            query = query.Where(s => s.Status != StudentStatus.Inactive);
        }

        if (filter.Gender.HasValue)
        {
            query = query.Where(s => s.Gender == filter.Gender.Value);
        }

        if (filter.ClassId.HasValue)
        {
            query = query.Where(s => s.Enrollments.Any(e => e.ClassId == filter.ClassId.Value && e.Status == EnrollmentStatus.Active));
        }

        var total = await query.CountAsync(cancellationToken);
        var page = filter.PageNumber > 0 ? filter.PageNumber : 1;
        var size = filter.PageSize > 0 ? filter.PageSize : 10;

        var items = await query
            .OrderByDescending(s => s.Id)
            .Skip((page - 1) * size)
            .Take(size)
            .ToListAsync(cancellationToken);

        var dtos = items.Select(MapToStudentDto).ToList();
        return ApiResponse<PagedResult<StudentDto>>.Ok(new PagedResult<StudentDto>(dtos, total, page, size));
    }

    public async Task<ApiResponse<StudentDto>> GetStudentByIdAsync(
        long id,
        long? actingUserId = null,
        bool isTeacherOnly = false,
        CancellationToken cancellationToken = default)
    {
        var student = await _context.Students
            .Include(s => s.Enrollments)
                .ThenInclude(e => e.Class)
            .AsNoTracking()
            .FirstOrDefaultAsync(s => s.Id == id, cancellationToken);

        if (student == null)
        {
            return ApiResponse<StudentDto>.Fail("NOT_FOUND", "Student not found.");
        }

        if (isTeacherOnly && actingUserId.HasValue)
        {
            var homeroomClassIds = await GetHomeroomClassIdsForUserAsync(actingUserId.Value, cancellationToken);
            if (homeroomClassIds.Count > 0 &&
                !student.Enrollments.Any(e => homeroomClassIds.Contains(e.ClassId) && e.Status == EnrollmentStatus.Active))
            {
                return ApiResponse<StudentDto>.Fail("FORBIDDEN", "Homeroom teachers can only view students in their assigned class.");
            }
        }

        return ApiResponse<StudentDto>.Ok(MapToStudentDto(student));
    }

    public async Task<ApiResponse<StudentDto>> CreateStudentAsync(CreateStudentDto request, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(request.KhmerName))
        {
            return ApiResponse<StudentDto>.Fail("VALIDATION_ERROR", "Khmer name is required.");
        }

        var admissionNo = request.AdmissionNumber?.Trim();
        if (string.IsNullOrWhiteSpace(admissionNo))
        {
            admissionNo = await GenerateAdmissionNumberAsync(cancellationToken);
        }
        else
        {
            var exists = await _context.Students.AnyAsync(s => s.AdmissionNumber == admissionNo, cancellationToken);
            if (exists)
            {
                return ApiResponse<StudentDto>.Fail("DUPLICATE_ADMISSION", "A student with this admission number already exists.");
            }
        }

        var student = new Student
        {
            AdmissionNumber = admissionNo,
            KhmerName = request.KhmerName.Trim(),
            EnglishName = request.EnglishName?.Trim(),
            DateOfBirth = request.DateOfBirth,
            Gender = request.Gender,
            Phone = request.Phone?.Trim(),
            Email = request.Email?.Trim().ToLowerInvariant(),
            Address = request.Address?.Trim(),
            GuardianName = request.GuardianName?.Trim(),
            GuardianPhone = request.GuardianPhone?.Trim(),
            GuardianRelationship = request.GuardianRelationship?.Trim(),
            PhotoUrl = request.PhotoUrl,
            Status = StudentStatus.Active
        };

        _context.Students.Add(student);
        await _context.SaveChangesAsync(cancellationToken);

        // If class specified, enroll the student
        if (request.ClassId.HasValue)
        {
            var schoolClass = await _context.SchoolClasses.FindAsync(new object[] { request.ClassId.Value }, cancellationToken);
            if (schoolClass != null)
            {
                var enrollment = new Enrollment
                {
                    StudentId = student.Id,
                    ClassId = schoolClass.Id,
                    AcademicYearId = schoolClass.AcademicYearId,
                    EnrolledAt = DateTime.UtcNow,
                    Status = EnrollmentStatus.Active
                };
                _context.Enrollments.Add(enrollment);
                await _context.SaveChangesAsync(cancellationToken);
            }
        }

        await _auditService.LogAsync("Create", "Student", student.Id.ToString(), $"Registered student {student.KhmerName} ({student.AdmissionNumber}).", cancellationToken);

        return await GetStudentByIdAsync(student.Id, cancellationToken: cancellationToken);
    }

    public async Task<ApiResponse<BulkStudentImportResultDto>> BulkCreateStudentsAsync(BulkStudentImportRequestDto request, CancellationToken cancellationToken = default)
    {
        if (request.Students == null || request.Students.Count == 0)
        {
            return ApiResponse<BulkStudentImportResultDto>.Fail("VALIDATION_ERROR", "មិនមានទិន្នន័យសិស្សសម្រាប់បញ្ចូលទេ (No student rows submitted).");
        }

        var existingAdmissions = new HashSet<string>(
            await _context.Students.Select(s => s.AdmissionNumber).ToListAsync(cancellationToken),
            StringComparer.OrdinalIgnoreCase);

        var classes = await _context.SchoolClasses.AsNoTracking().ToListAsync(cancellationToken);
        var classesById = classes.ToDictionary(c => c.Id, c => c);

        static string NormalizeClassText(string? raw)
        {
            if (string.IsNullOrWhiteSpace(raw)) return string.Empty;
            return raw.Trim()
                .Replace('០', '0').Replace('១', '1').Replace('២', '2').Replace('៣', '3').Replace('៤', '4')
                .Replace('៥', '5').Replace('៦', '6').Replace('៧', '7').Replace('៨', '8').Replace('៩', '9')
                .ToLowerInvariant();
        }

        SchoolClass? ResolveTargetClass(long? rowClassId, string? rowClassName)
        {
            if (rowClassId.HasValue && classesById.TryGetValue(rowClassId.Value, out var byId))
            {
                return byId;
            }
            if (!string.IsNullOrWhiteSpace(rowClassName))
            {
                var q = NormalizeClassText(rowClassName);
                var exact = classes.FirstOrDefault(c =>
                    NormalizeClassText(c.Name) == q || NormalizeClassText(c.GradeLevel) == q);
                if (exact != null) return exact;

                var partial = classes.FirstOrDefault(c =>
                    NormalizeClassText(c.Name).Contains(q) ||
                    q.Contains(NormalizeClassText(c.Name)) ||
                    NormalizeClassText(c.GradeLevel).Contains(q));
                if (partial != null) return partial;
            }
            if (request.DefaultClassId.HasValue && classesById.TryGetValue(request.DefaultClassId.Value, out var def))
            {
                return def;
            }
            return classes.FirstOrDefault();
        }

        var nextSeq = existingAdmissions.Count + 1;
        string NextAdmissionNo()
        {
            string candidate;
            do
            {
                candidate = $"{nextSeq:D4}";
                nextSeq++;
            } while (existingAdmissions.Contains(candidate) ||
                     existingAdmissions.Any(a => a.EndsWith($"-{candidate}", StringComparison.OrdinalIgnoreCase)));
            return candidate;
        }

        var createdEntries = new List<(Student Student, SchoolClass? Class)>();
        var errors = new List<string>();
        int skippedCount = 0;

        for (int i = 0; i < request.Students.Count; i++)
        {
            var item = request.Students[i];
            var rowNo = i + 1;
            if (string.IsNullOrWhiteSpace(item.KhmerName))
            {
                skippedCount++;
                errors.Add($"ជួរទី {rowNo}: ខ្វះឈ្មោះសិស្សជាភាសាខ្មែរ (Skipped).");
                continue;
            }

            var admissionNo = item.AdmissionNumber?.Trim();
            if (string.IsNullOrWhiteSpace(admissionNo))
            {
                admissionNo = NextAdmissionNo();
            }
            else if (existingAdmissions.Contains(admissionNo))
            {
                skippedCount++;
                errors.Add($"ជួរទី {rowNo} ({item.KhmerName}): អត្តលេខ {admissionNo} មានរួចហើយ (Duplicate skipped).");
                continue;
            }

            existingAdmissions.Add(admissionNo);
            var targetClass = ResolveTargetClass(item.ClassId, item.ClassName);

            var student = new Student
            {
                AdmissionNumber = admissionNo,
                KhmerName = item.KhmerName.Trim(),
                EnglishName = item.EnglishName?.Trim(),
                DateOfBirth = item.DateOfBirth,
                Gender = item.Gender,
                Phone = item.Phone?.Trim(),
                Email = item.Email?.Trim().ToLowerInvariant(),
                Address = item.Address?.Trim(),
                GuardianName = item.GuardianName?.Trim(),
                GuardianPhone = item.GuardianPhone?.Trim(),
                GuardianRelationship = item.GuardianRelationship?.Trim(),
                Status = StudentStatus.Active
            };

            _context.Students.Add(student);
            createdEntries.Add((student, targetClass));
        }

        if (createdEntries.Count > 0)
        {
            await _context.SaveChangesAsync(cancellationToken);

            var now = DateTime.UtcNow;
            var enrollments = createdEntries
                .Where(e => e.Class != null)
                .Select(e => new Enrollment
                {
                    StudentId = e.Student.Id,
                    ClassId = e.Class!.Id,
                    AcademicYearId = e.Class.AcademicYearId,
                    EnrolledAt = now,
                    Status = EnrollmentStatus.Active
                })
                .ToList();

            if (enrollments.Count > 0)
            {
                _context.Enrollments.AddRange(enrollments);
                await _context.SaveChangesAsync(cancellationToken);
            }

            await _auditService.LogAsync(
                "BulkImport",
                "Student",
                "Bulk",
                $"Bulk imported {createdEntries.Count} student(s) via Excel/CSV ({skippedCount} skipped).",
                cancellationToken);
        }

        var summary = $"បានបញ្ចូលសិស្សថ្មីចំនួន {createdEntries.Count} នាក់ដោយជោគជ័យ" +
            (skippedCount > 0 ? $" (រំលង {skippedCount} នាក់)" : "។");

        return ApiResponse<BulkStudentImportResultDto>.Ok(new BulkStudentImportResultDto
        {
            CreatedCount = createdEntries.Count,
            SkippedCount = skippedCount,
            Errors = errors,
            SummaryMessage = summary
        }, summary);
    }

    public async Task<ApiResponse<StudentDto>> UpdateStudentAsync(long id, UpdateStudentDto request, CancellationToken cancellationToken = default)
    {
        var student = await _context.Students
            .Include(s => s.Enrollments)
            .FirstOrDefaultAsync(s => s.Id == id, cancellationToken);

        if (student == null)
        {
            return ApiResponse<StudentDto>.Fail("NOT_FOUND", "Student not found.");
        }

        student.KhmerName = request.KhmerName.Trim();
        student.EnglishName = request.EnglishName?.Trim();
        student.DateOfBirth = request.DateOfBirth;
        student.Gender = request.Gender;
        student.Phone = request.Phone?.Trim();
        student.Email = request.Email?.Trim().ToLowerInvariant();
        student.Address = request.Address?.Trim();
        student.GuardianName = request.GuardianName?.Trim();
        student.GuardianPhone = request.GuardianPhone?.Trim();
        student.GuardianRelationship = request.GuardianRelationship?.Trim();
        if (request.PhotoUrl != null)
        {
            student.PhotoUrl = request.PhotoUrl;
        }
        student.Status = request.Status;
        student.UpdatedAtUtc = DateTime.UtcNow;

        if (request.ClassId.HasValue)
        {
            var activeEnrollment = student.Enrollments.FirstOrDefault(e => e.Status == EnrollmentStatus.Active);
            if (activeEnrollment == null || activeEnrollment.ClassId != request.ClassId.Value)
            {
                if (activeEnrollment != null)
                {
                    activeEnrollment.Status = EnrollmentStatus.Transferred;
                }

                var schoolClass = await _context.SchoolClasses.FindAsync(new object[] { request.ClassId.Value }, cancellationToken);
                if (schoolClass != null)
                {
                    _context.Enrollments.Add(new Enrollment
                    {
                        StudentId = student.Id,
                        ClassId = schoolClass.Id,
                        AcademicYearId = schoolClass.AcademicYearId,
                        EnrolledAt = DateTime.UtcNow,
                        Status = EnrollmentStatus.Active
                    });
                }
            }
        }

        await _context.SaveChangesAsync(cancellationToken);
        await _auditService.LogAsync("Update", "Student", student.Id.ToString(), $"Updated student {student.KhmerName}.", cancellationToken);

        return await GetStudentByIdAsync(student.Id, cancellationToken: cancellationToken);
    }

    public async Task<ApiResponse<bool>> DeleteStudentAsync(long id, CancellationToken cancellationToken = default)
    {
        var student = await _context.Students
            .Include(s => s.Enrollments)
            .Include(s => s.GradeRecords)
            .Include(s => s.AttendanceRecords)
            .Include(s => s.Invoices)
            .Include(s => s.Payments)
            .FirstOrDefaultAsync(s => s.Id == id, cancellationToken);
        if (student == null)
        {
            return ApiResponse<bool>.Fail("NOT_FOUND", "Student not found.");
        }

        var subjectEnrollments = await _context.StudentSubjectEnrollments.Where(se => se.StudentId == id).ToListAsync(cancellationToken);
        if (subjectEnrollments.Any()) _context.StudentSubjectEnrollments.RemoveRange(subjectEnrollments);

        var sessionLogs = await _context.AttendanceSessionLogs.Where(a => a.StudentId == id).ToListAsync(cancellationToken);
        if (sessionLogs.Any()) _context.AttendanceSessionLogs.RemoveRange(sessionLogs);

        if (student.GradeRecords.Any()) _context.GradeRecords.RemoveRange(student.GradeRecords);
        if (student.AttendanceRecords.Any()) _context.AttendanceRecords.RemoveRange(student.AttendanceRecords);
        if (student.Invoices.Any()) _context.StudentInvoices.RemoveRange(student.Invoices);
        if (student.Payments.Any()) _context.Payments.RemoveRange(student.Payments);
        if (student.Enrollments.Any()) _context.Enrollments.RemoveRange(student.Enrollments);

        _context.Students.Remove(student);
        await _context.SaveChangesAsync(cancellationToken);

        await _auditService.LogAsync("Delete", "Student", student.Id.ToString(), $"Deleted student {student.KhmerName}.", cancellationToken);
        return ApiResponse<bool>.Ok(true, "Student deleted successfully.");
    }

    /// <summary>
    /// Removes all students and their dependent enrollments, attendance, grade, and billing records in FK-safe order.
    /// </summary>
    public async Task<ApiResponse<int>> DeleteAllStudentsAsync(CancellationToken cancellationToken = default)
    {
        var allStudents = await _context.Students.ToListAsync(cancellationToken);
        if (allStudents.Count == 0)
        {
            return ApiResponse<int>.Ok(0, "មិនមានទិន្នន័យសិស្សសម្រាប់លុបទេ (No students to delete).");
        }

        var count = allStudents.Count;

        var gradeRecords = await _context.GradeRecords.ToListAsync(cancellationToken);
        if (gradeRecords.Count > 0) _context.GradeRecords.RemoveRange(gradeRecords);

        var attendanceSessionLogs = await _context.AttendanceSessionLogs.ToListAsync(cancellationToken);
        if (attendanceSessionLogs.Count > 0) _context.AttendanceSessionLogs.RemoveRange(attendanceSessionLogs);

        var attendanceRecords = await _context.AttendanceRecords.ToListAsync(cancellationToken);
        if (attendanceRecords.Count > 0) _context.AttendanceRecords.RemoveRange(attendanceRecords);

        var subjectEnrollments = await _context.StudentSubjectEnrollments.ToListAsync(cancellationToken);
        if (subjectEnrollments.Count > 0) _context.StudentSubjectEnrollments.RemoveRange(subjectEnrollments);

        var enrollments = await _context.Enrollments.ToListAsync(cancellationToken);
        if (enrollments.Count > 0) _context.Enrollments.RemoveRange(enrollments);

        var payments = await _context.Payments.ToListAsync(cancellationToken);
        if (payments.Count > 0) _context.Payments.RemoveRange(payments);

        var invoiceItems = await _context.InvoiceItems.ToListAsync(cancellationToken);
        if (invoiceItems.Count > 0) _context.InvoiceItems.RemoveRange(invoiceItems);

        var invoices = await _context.StudentInvoices.ToListAsync(cancellationToken);
        if (invoices.Count > 0) _context.StudentInvoices.RemoveRange(invoices);

        var studentParents = await _context.StudentParents.ToListAsync(cancellationToken);
        if (studentParents.Count > 0) _context.StudentParents.RemoveRange(studentParents);

        var linkedUsers = await _context.Users.Where(u => u.StudentId != null).ToListAsync(cancellationToken);
        foreach (var u in linkedUsers)
        {
            u.StudentId = null;
        }

        _context.Students.RemoveRange(allStudents);
        await _context.SaveChangesAsync(cancellationToken);

        await _auditService.LogAsync("DeleteAll", "Student", "All", $"Deleted all {count} student(s).", cancellationToken);
        return ApiResponse<int>.Ok(count, $"បានលុបសិស្សទាំងអស់ចំនួន {count} នាក់ដោយជោគជ័យ។");
    }

    private async Task<string> GenerateAdmissionNumberAsync(CancellationToken cancellationToken)
    {
        var count = await _context.Students.CountAsync(cancellationToken) + 1;
        string candidate;
        do
        {
            candidate = $"{count:D4}";
            count++;
        } while (await _context.Students.AnyAsync(
                     s => s.AdmissionNumber == candidate || s.AdmissionNumber.EndsWith($"-{candidate}"),
                     cancellationToken));

        return candidate;
    }

    private static StudentDto MapToStudentDto(Student student)
    {
        var activeEnrollment = student.Enrollments.FirstOrDefault(e => e.Status == EnrollmentStatus.Active);
        var displayEnrollment = activeEnrollment
            ?? student.Enrollments.OrderByDescending(e => e.EnrolledAt).FirstOrDefault();
        return new StudentDto
        {
            Id = student.Id,
            AdmissionNumber = student.AdmissionNumber,
            KhmerName = student.KhmerName,
            EnglishName = student.EnglishName,
            DateOfBirth = student.DateOfBirth,
            Gender = student.Gender,
            Phone = student.Phone,
            Email = student.Email,
            Address = student.Address,
            GuardianName = student.GuardianName,
            GuardianPhone = student.GuardianPhone,
            GuardianRelationship = student.GuardianRelationship,
            PhotoUrl = student.PhotoUrl,
            Status = student.Status,
            CurrentClassName = displayEnrollment?.Class?.Name,
            CurrentGradeLevel = displayEnrollment?.Class?.GradeLevel,
            CurrentClassId = activeEnrollment?.ClassId,
            CreatedAtUtc = student.CreatedAtUtc
        };
    }
}
