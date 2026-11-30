using Microsoft.EntityFrameworkCore;
using School.Application.Common;
using School.Application.Common.Interfaces;
using School.Application.DTOs;
using School.Domain.Entities;
using School.Domain.Enums;

namespace School.Application.Services;

public class TeacherService
{
    private readonly IApplicationDbContext _context;
    private readonly IAuditService _auditService;

    public TeacherService(IApplicationDbContext context, IAuditService auditService)
    {
        _context = context;
        _auditService = auditService;
    }

    public async Task<ApiResponse<List<TeacherDto>>> GetTeachersAsync(string? search = null, TeacherStatus? status = null, CancellationToken cancellationToken = default)
    {
        var query = _context.Teachers
            .Include(t => t.HomeroomClasses)
            .Include(t => t.TeacherAssignments)
                .ThenInclude(ta => ta.Class)
            .Include(t => t.TeacherAssignments)
                .ThenInclude(ta => ta.Subject)
            .AsNoTracking();

        if (!string.IsNullOrWhiteSpace(search))
        {
            var s = search.Trim().ToLower();
            query = query.Where(t =>
                t.EmployeeNumber.ToLower().Contains(s) ||
                t.KhmerName.ToLower().Contains(s) ||
                (t.EnglishName != null && t.EnglishName.ToLower().Contains(s)) ||
                (t.Department != null && t.Department.ToLower().Contains(s)));
        }

        if (status.HasValue)
        {
            query = query.Where(t => t.Status == status.Value);
        }
        else
        {
            query = query.Where(t => t.Status != TeacherStatus.Terminated);
        }

        var teachers = await query.OrderBy(t => t.KhmerName).ToListAsync(cancellationToken);
        var dtos = teachers.Select(MapToTeacherDto).ToList();
        return ApiResponse<List<TeacherDto>>.Ok(dtos);
    }

    public async Task<ApiResponse<TeacherDto>> GetTeacherByIdAsync(long id, CancellationToken cancellationToken = default)
    {
        var teacher = await _context.Teachers
            .Include(t => t.HomeroomClasses)
            .Include(t => t.TeacherAssignments)
                .ThenInclude(ta => ta.Class)
            .Include(t => t.TeacherAssignments)
                .ThenInclude(ta => ta.Subject)
            .AsNoTracking()
            .FirstOrDefaultAsync(t => t.Id == id, cancellationToken);

        if (teacher == null)
        {
            return ApiResponse<TeacherDto>.Fail("NOT_FOUND", "Teacher not found.");
        }

        return ApiResponse<TeacherDto>.Ok(MapToTeacherDto(teacher));
    }

    public async Task<ApiResponse<TeacherDto>> CreateTeacherAsync(CreateTeacherDto request, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(request.KhmerName))
        {
            return ApiResponse<TeacherDto>.Fail("VALIDATION_ERROR", "Khmer name is required.");
        }

        var employeeNo = request.EmployeeNumber?.Trim();
        if (string.IsNullOrWhiteSpace(employeeNo))
        {
            var count = await _context.Teachers.CountAsync(cancellationToken) + 1;
            employeeNo = $"TEA-{DateTime.UtcNow.Year}-{count:D4}";
        }

        var teacher = new Teacher
        {
            EmployeeNumber = employeeNo,
            KhmerName = request.KhmerName.Trim(),
            EnglishName = request.EnglishName?.Trim(),
            Email = request.Email?.Trim().ToLowerInvariant(),
            Phone = request.Phone?.Trim(),
            Department = request.Department?.Trim(),
            Specialization = request.Specialization?.Trim(),
            HireDate = request.HireDate ?? DateTime.UtcNow,
            Status = TeacherStatus.Active
        };

        _context.Teachers.Add(teacher);
        await _context.SaveChangesAsync(cancellationToken);

        await _auditService.LogAsync("Create", "Teacher", teacher.Id.ToString(), $"Registered teacher {teacher.KhmerName} ({teacher.EmployeeNumber}).", cancellationToken);

        return await GetTeacherByIdAsync(teacher.Id, cancellationToken);
    }

    public async Task<ApiResponse<TeacherDto>> UpdateTeacherAsync(long id, UpdateTeacherDto request, CancellationToken cancellationToken = default)
    {
        var teacher = await _context.Teachers.FindAsync(new object[] { id }, cancellationToken);
        if (teacher == null)
        {
            return ApiResponse<TeacherDto>.Fail("NOT_FOUND", "Teacher not found.");
        }

        teacher.KhmerName = request.KhmerName.Trim();
        teacher.EnglishName = request.EnglishName?.Trim();
        teacher.Email = request.Email?.Trim().ToLowerInvariant();
        teacher.Phone = request.Phone?.Trim();
        teacher.Department = request.Department?.Trim();
        teacher.Specialization = request.Specialization?.Trim();
        teacher.Status = request.Status;
        teacher.HireDate = request.HireDate;
        teacher.UpdatedAtUtc = DateTime.UtcNow;

        await _context.SaveChangesAsync(cancellationToken);
        await _auditService.LogAsync("Update", "Teacher", teacher.Id.ToString(), $"Updated teacher {teacher.KhmerName}.", cancellationToken);

        return await GetTeacherByIdAsync(teacher.Id, cancellationToken);
    }

    public async Task<ApiResponse<bool>> DeleteTeacherAsync(long id, CancellationToken cancellationToken = default)
    {
        var teacher = await _context.Teachers
            .Include(t => t.TeacherAssignments)
            .Include(t => t.HomeroomClasses)
            .FirstOrDefaultAsync(t => t.Id == id, cancellationToken);
        if (teacher == null)
        {
            return ApiResponse<bool>.Fail("NOT_FOUND", "Teacher not found.");
        }

        if (teacher.TeacherAssignments.Any())
        {
            _context.TeacherAssignments.RemoveRange(teacher.TeacherAssignments);
        }
        foreach (var c in teacher.HomeroomClasses)
        {
            c.HomeroomTeacherId = null;
        }

        _context.Teachers.Remove(teacher);
        await _context.SaveChangesAsync(cancellationToken);

        await _auditService.LogAsync("Delete", "Teacher", teacher.Id.ToString(), $"Deleted teacher {teacher.KhmerName}.", cancellationToken);
        return ApiResponse<bool>.Ok(true, "Teacher deleted successfully.");
    }

    private static TeacherDto MapToTeacherDto(Teacher teacher)
    {
        var classes = teacher.HomeroomClasses.Select(c => $"{c.Name} (Homeroom)")
            .Concat(teacher.TeacherAssignments.Select(ta => ta.Class.Name))
            .Distinct()
            .ToList();

        var subjects = teacher.TeacherAssignments.Select(ta => ta.Subject.KhmerName).Distinct().ToList();
        var workload = teacher.TeacherAssignments.Sum(ta => ta.Subject.CreditHours);

        return new TeacherDto
        {
            Id = teacher.Id,
            EmployeeNumber = teacher.EmployeeNumber,
            KhmerName = teacher.KhmerName,
            EnglishName = teacher.EnglishName,
            Email = teacher.Email,
            Phone = teacher.Phone,
            Department = teacher.Department,
            Specialization = teacher.Specialization,
            Status = teacher.Status,
            HireDate = teacher.HireDate,
            AssignedClasses = classes,
            AssignedSubjects = subjects,
            ActiveWorkloadHours = workload
        };
    }
}
