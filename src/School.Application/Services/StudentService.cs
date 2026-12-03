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

    public async Task<ApiResponse<PagedResult<StudentDto>>> GetStudentsAsync(StudentFilterDto filter, CancellationToken cancellationToken = default)
    {
        var query = _context.Students
            .Include(s => s.Enrollments)
                .ThenInclude(e => e.Class)
            .AsNoTracking();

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

    public async Task<ApiResponse<StudentDto>> GetStudentByIdAsync(long id, CancellationToken cancellationToken = default)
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

        return await GetStudentByIdAsync(student.Id, cancellationToken);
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

        return await GetStudentByIdAsync(student.Id, cancellationToken);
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

    private async Task<string> GenerateAdmissionNumberAsync(CancellationToken cancellationToken)
    {
        var year = DateTime.UtcNow.Year;
        var count = await _context.Students.CountAsync(cancellationToken) + 1;
        string candidate;
        do
        {
            candidate = $"SEC-{year}-{count:D4}";
            count++;
        } while (await _context.Students.AnyAsync(s => s.AdmissionNumber == candidate, cancellationToken));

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
