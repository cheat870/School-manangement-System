using System.Security.Cryptography;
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
    private readonly IPasswordHasher _passwordHasher;

    public TeacherService(IApplicationDbContext context, IAuditService auditService, IPasswordHasher passwordHasher)
    {
        _context = context;
        _auditService = auditService;
        _passwordHasher = passwordHasher;
    }

    public async Task<ApiResponse<List<TeacherDto>>> GetTeachersAsync(string? search = null, TeacherStatus? status = null, CancellationToken cancellationToken = default)
    {
        var query = _context.Teachers
            .Include(t => t.HomeroomClasses)
            .Include(t => t.TeacherAssignments)
                .ThenInclude(ta => ta.Class)
            .Include(t => t.TeacherAssignments)
                .ThenInclude(ta => ta.Subject)
            .Include(t => t.Timetables)
                .ThenInclude(tt => tt.Class)
            .Include(t => t.Timetables)
                .ThenInclude(tt => tt.Subject)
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

        // Auto-provision missing User accounts for active teachers with an email
        var pendingTeachers = await _context.Teachers
            .Where(t => t.Status == TeacherStatus.Active && t.Email != null && t.Email != "" && t.UserId == null)
            .ToListAsync(cancellationToken);

        if (pendingTeachers.Any())
        {
            foreach (var t in pendingTeachers)
            {
                var emailLower = t.Email!.Trim().ToLowerInvariant();
                var user = await _context.Users.FirstOrDefaultAsync(u => u.Email.ToLower() == emailLower || u.Username.ToLower() == emailLower, cancellationToken);
                if (user != null)
                {
                    user.TeacherId = t.Id;
                    user.Role = UserRoleType.Teacher;
                    t.UserId = user.Id;
                }
                else
                {
                    var password = !string.IsNullOrWhiteSpace(t.Phone) ? t.Phone.Trim() : "Teacher@123";
                    var newUser = new User
                    {
                        Username = emailLower,
                        Email = emailLower,
                        PasswordHash = _passwordHasher.HashPassword(password),
                        FullNameKhmer = t.KhmerName,
                        FullNameEnglish = string.IsNullOrWhiteSpace(t.EnglishName) ? t.KhmerName : t.EnglishName,
                        Phone = t.Phone,
                        Role = UserRoleType.Teacher,
                        TeacherId = t.Id,
                        IsActive = true
                    };
                    _context.Users.Add(newUser);
                    await _context.SaveChangesAsync(cancellationToken);
                    t.UserId = newUser.Id;
                }
            }
            await _context.SaveChangesAsync(cancellationToken);
        }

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
            .Include(t => t.Timetables)
                .ThenInclude(tt => tt.Class)
            .Include(t => t.Timetables)
                .ThenInclude(tt => tt.Subject)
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
            PhotoUrl = string.IsNullOrWhiteSpace(request.PhotoUrl) ? null : request.PhotoUrl,
            Status = TeacherStatus.Active
        };

        _context.Teachers.Add(teacher);
        await _context.SaveChangesAsync(cancellationToken);

        // Auto-create User account for Teacher if Email is provided
        if (!string.IsNullOrWhiteSpace(teacher.Email))
        {
            var emailLower = teacher.Email.ToLowerInvariant();
            var existingUser = await _context.Users.FirstOrDefaultAsync(u => u.Email.ToLower() == emailLower || u.Username.ToLower() == emailLower, cancellationToken);
            if (existingUser == null)
            {
                var password = string.IsNullOrWhiteSpace(request.Password) ? "Teacher@123" : request.Password.Trim();
                var user = new User
                {
                    Username = emailLower,
                    Email = emailLower,
                    PasswordHash = _passwordHasher.HashPassword(password),
                    FullNameKhmer = teacher.KhmerName,
                    FullNameEnglish = string.IsNullOrWhiteSpace(teacher.EnglishName) ? teacher.KhmerName : teacher.EnglishName,
                    Phone = teacher.Phone,
                    Role = UserRoleType.Teacher,
                    TeacherId = teacher.Id,
                    IsActive = true
                };
                _context.Users.Add(user);
                await _context.SaveChangesAsync(cancellationToken);

                teacher.UserId = user.Id;
                await _context.SaveChangesAsync(cancellationToken);
            }
            else
            {
                existingUser.TeacherId = teacher.Id;
                existingUser.Role = UserRoleType.Teacher;
                if (!string.IsNullOrWhiteSpace(request.Password))
                {
                    existingUser.PasswordHash = _passwordHasher.HashPassword(request.Password.Trim());
                }
                teacher.UserId = existingUser.Id;
                await _context.SaveChangesAsync(cancellationToken);
            }
        }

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
        if (request.PhotoUrl != null)
        {
            teacher.PhotoUrl = string.IsNullOrWhiteSpace(request.PhotoUrl) ? null : request.PhotoUrl;
        }
        teacher.UpdatedAtUtc = DateTime.UtcNow;

        if (!string.IsNullOrWhiteSpace(request.Password) && teacher.UserId.HasValue)
        {
            var user = await _context.Users.FirstOrDefaultAsync(u => u.Id == teacher.UserId.Value, cancellationToken);
            if (user != null)
            {
                user.PasswordHash = _passwordHasher.HashPassword(request.Password.Trim());
            }
        }

        // Auto-provision or update teacher's user account if Email is present
        if (!string.IsNullOrWhiteSpace(teacher.Email))
        {
            var emailLower = teacher.Email.ToLowerInvariant();
            User? user = null;
            if (teacher.UserId.HasValue)
            {
                user = await _context.Users.FirstOrDefaultAsync(u => u.Id == teacher.UserId.Value, cancellationToken);
            }
            if (user == null)
            {
                user = await _context.Users.FirstOrDefaultAsync(u => u.Email.ToLower() == emailLower || u.Username.ToLower() == emailLower, cancellationToken);
            }

            if (user != null)
            {
                user.Username = emailLower;
                user.Email = emailLower;
                user.FullNameKhmer = teacher.KhmerName;
                user.FullNameEnglish = string.IsNullOrWhiteSpace(teacher.EnglishName) ? teacher.KhmerName : teacher.EnglishName;
                user.Phone = teacher.Phone;
                user.Role = UserRoleType.Teacher;
                user.TeacherId = teacher.Id;
                user.IsActive = true;
                if (!string.IsNullOrWhiteSpace(request.Password))
                {
                    user.PasswordHash = _passwordHasher.HashPassword(request.Password.Trim());
                }
                teacher.UserId = user.Id;
            }
            else
            {
                var password = !string.IsNullOrWhiteSpace(request.Password)
                    ? request.Password.Trim()
                    : (!string.IsNullOrWhiteSpace(teacher.Phone) ? teacher.Phone.Trim() : "Teacher@123");

                user = new User
                {
                    Username = emailLower,
                    Email = emailLower,
                    PasswordHash = _passwordHasher.HashPassword(password),
                    FullNameKhmer = teacher.KhmerName,
                    FullNameEnglish = string.IsNullOrWhiteSpace(teacher.EnglishName) ? teacher.KhmerName : teacher.EnglishName,
                    Phone = teacher.Phone,
                    Role = UserRoleType.Teacher,
                    TeacherId = teacher.Id,
                    IsActive = true
                };
                _context.Users.Add(user);
                await _context.SaveChangesAsync(cancellationToken);
                teacher.UserId = user.Id;
            }
        }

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

        if (teacher.UserId.HasValue)
        {
            var linkedUser = await _context.Users.FirstOrDefaultAsync(u => u.Id == teacher.UserId.Value, cancellationToken);
            if (linkedUser != null)
            {
                _context.Users.Remove(linkedUser);
            }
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
            .Concat(teacher.Timetables.Where(tt => tt.Class != null).Select(tt => tt.Class.Name))
            .Distinct()
            .ToList();

        var subjects = teacher.TeacherAssignments.Select(ta => ta.Subject.KhmerName)
            .Concat(teacher.Timetables.Where(tt => tt.Subject != null).Select(tt => tt.Subject.KhmerName))
            .Distinct()
            .ToList();

        // Count actual scheduled weekly teaching periods (50-min periods), falling back to TeacherAssignments
        var workload = teacher.Timetables.Count > 0
            ? teacher.Timetables.Count
            : teacher.TeacherAssignments.Sum(ta => ta.Subject.CreditHours);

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
            PhotoUrl = teacher.PhotoUrl,
            AssignedClasses = classes,
            AssignedSubjects = subjects,
            ActiveWorkloadHours = workload,
            StandardWorkloadHours = MoeysTimetableBuilder.StandardHighSchoolWeeklyHours,
            HasUserAccount = teacher.UserId.HasValue
        };
    }

    public async Task<ApiResponse<TeacherDto>> UpdateTeacherPhotoAsync(
        long id,
        string photoUrl,
        long? actingUserId = null,
        bool isAdmin = true,
        CancellationToken cancellationToken = default)
    {
        var teacher = await _context.Teachers.FirstOrDefaultAsync(t => t.Id == id, cancellationToken);
        if (teacher == null)
        {
            return ApiResponse<TeacherDto>.Fail("NOT_FOUND", "Teacher not found.");
        }

        if (!isAdmin)
        {
            var isOwner = actingUserId.HasValue && (
                teacher.UserId == actingUserId.Value ||
                await _context.Users.AnyAsync(
                    u => u.Id == actingUserId.Value &&
                         (u.TeacherId == id || (!string.IsNullOrWhiteSpace(teacher.Email) && u.Email == teacher.Email)),
                    cancellationToken));
            if (!isOwner)
            {
                return ApiResponse<TeacherDto>.Fail("FORBIDDEN", "You can only update your own profile photo.");
            }
        }

        teacher.PhotoUrl = string.IsNullOrWhiteSpace(photoUrl) ? null : photoUrl;
        await _context.SaveChangesAsync(cancellationToken);
        return await GetTeacherByIdAsync(id, cancellationToken);
    }

    public async Task<ApiResponse<List<PasswordResetNotificationDto>>> GetPasswordResetRequestsAsync(CancellationToken cancellationToken = default)
    {
        var unread = await _context.Notifications.AsNoTracking()
            .Where(n => n.Type == "PasswordReset" && !n.IsRead)
            .OrderByDescending(n => n.CreatedAtUtc)
            .ToListAsync(cancellationToken);

        // Deduplicate per target teacher/user since one notification row is created per active admin
        var distinct = unread
            .GroupBy(n => n.LinkUrl ?? n.Id.ToString())
            .Select(g => g.First())
            .ToList();

        var teacherIds = distinct
            .Select(n => n.LinkUrl != null && n.LinkUrl.StartsWith("teacher:") && long.TryParse(n.LinkUrl[8..], out var tid) ? tid : (long?)null)
            .Where(tid => tid.HasValue)
            .Select(tid => tid!.Value)
            .Distinct()
            .ToList();

        var teachersById = await _context.Teachers.AsNoTracking()
            .Where(t => teacherIds.Contains(t.Id))
            .ToDictionaryAsync(t => t.Id, cancellationToken);

        var result = distinct.Select(n =>
        {
            long? tid = n.LinkUrl != null && n.LinkUrl.StartsWith("teacher:") && long.TryParse(n.LinkUrl[8..], out var parsed)
                ? parsed
                : null;
            var tch = tid.HasValue && teachersById.TryGetValue(tid.Value, out var matched) ? matched : null;
            return new PasswordResetNotificationDto
            {
                NotificationId = n.Id,
                TeacherId = tid,
                KhmerName = tch?.KhmerName ?? n.Title.Replace("សំណើ Reset Password៖ ", string.Empty),
                Email = tch?.Email,
                Title = n.Title,
                Message = n.Message,
                CreatedAtUtc = n.CreatedAtUtc,
                IsRead = n.IsRead
            };
        }).ToList();

        return ApiResponse<List<PasswordResetNotificationDto>>.Ok(result);
    }

    public async Task<ApiResponse<bool>> DismissPasswordResetRequestAsync(long notificationId, CancellationToken cancellationToken = default)
    {
        var target = await _context.Notifications.FirstOrDefaultAsync(n => n.Id == notificationId && n.Type == "PasswordReset", cancellationToken);
        if (target == null)
        {
            return ApiResponse<bool>.Fail("NOT_FOUND", "Password reset notification not found.");
        }

        var siblings = !string.IsNullOrEmpty(target.LinkUrl)
            ? await _context.Notifications.Where(n => n.Type == "PasswordReset" && !n.IsRead && n.LinkUrl == target.LinkUrl).ToListAsync(cancellationToken)
            : new List<Notification> { target };

        foreach (var item in siblings)
        {
            item.IsRead = true;
            item.UpdatedAtUtc = DateTime.UtcNow;
        }
        await _context.SaveChangesAsync(cancellationToken);
        return ApiResponse<bool>.Ok(true);
    }

    public async Task<ApiResponse<ResetTeacherPasswordResultDto>> ResetTeacherPasswordAsync(
        long id,
        string? customPassword = null,
        CancellationToken cancellationToken = default)
    {
        var teacher = await _context.Teachers.FirstOrDefaultAsync(t => t.Id == id, cancellationToken);
        if (teacher == null)
        {
            return ApiResponse<ResetTeacherPasswordResultDto>.Fail("NOT_FOUND", "Teacher not found.");
        }

        string tempPassword;
        if (!string.IsNullOrWhiteSpace(customPassword))
        {
            tempPassword = customPassword.Trim();
            if (tempPassword.Length < 6)
            {
                return ApiResponse<ResetTeacherPasswordResultDto>.Fail("VALIDATION_ERROR", "Password must be at least 6 characters.");
            }
        }
        else
        {
            tempPassword = $"Tea@{RandomNumberGenerator.GetInt32(1000, 9999)}";
        }

        User? user = teacher.UserId.HasValue
            ? await _context.Users.FirstOrDefaultAsync(u => u.Id == teacher.UserId.Value, cancellationToken)
            : null;

        if (user == null)
        {
            var emailLower = teacher.Email?.Trim().ToLowerInvariant();
            user = await _context.Users.FirstOrDefaultAsync(
                u => u.TeacherId == teacher.Id ||
                     (!string.IsNullOrEmpty(emailLower) && (u.Email.ToLower() == emailLower || u.Username.ToLower() == emailLower)),
                cancellationToken);
        }

        if (user == null)
        {
            var loginIdentifier = !string.IsNullOrWhiteSpace(teacher.Email)
                ? teacher.Email.Trim().ToLowerInvariant()
                : teacher.EmployeeNumber.Trim().ToLowerInvariant();
            user = new User
            {
                Username = loginIdentifier,
                Email = !string.IsNullOrWhiteSpace(teacher.Email) ? teacher.Email.Trim().ToLowerInvariant() : $"{loginIdentifier}@school.local",
                PasswordHash = _passwordHasher.HashPassword(tempPassword),
                FullNameKhmer = teacher.KhmerName,
                FullNameEnglish = string.IsNullOrWhiteSpace(teacher.EnglishName) ? teacher.KhmerName : teacher.EnglishName,
                Phone = teacher.Phone,
                Role = UserRoleType.Teacher,
                TeacherId = teacher.Id,
                IsActive = true
            };
            _context.Users.Add(user);
            await _context.SaveChangesAsync(cancellationToken);
            teacher.UserId = user.Id;
        }
        else
        {
            user.PasswordHash = _passwordHasher.HashPassword(tempPassword);
            user.IsActive = true;
            user.TeacherId ??= teacher.Id;
            user.UpdatedAtUtc = DateTime.UtcNow;
            teacher.UserId ??= user.Id;
        }

        var linkTag = $"teacher:{teacher.Id}";
        var pendingNotifs = await _context.Notifications
            .Where(n => n.Type == "PasswordReset" && !n.IsRead && (n.LinkUrl == linkTag || n.LinkUrl == $"user:{user.Id}"))
            .ToListAsync(cancellationToken);
        foreach (var notif in pendingNotifs)
        {
            notif.IsRead = true;
            notif.UpdatedAtUtc = DateTime.UtcNow;
        }

        await _context.SaveChangesAsync(cancellationToken);
        await _auditService.LogAsync("ResetTeacherPassword", "Teacher", teacher.Id.ToString(), $"Admin reset password for {teacher.KhmerName}.", cancellationToken);

        return ApiResponse<ResetTeacherPasswordResultDto>.Ok(new ResetTeacherPasswordResultDto
        {
            TeacherId = teacher.Id,
            KhmerName = teacher.KhmerName,
            Username = user.Username,
            Email = teacher.Email ?? user.Email,
            TemporaryPassword = tempPassword
        }, "Teacher password reset successfully.");
    }
}
