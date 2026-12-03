using Microsoft.EntityFrameworkCore;
using School.Application.Common;
using School.Application.Common.Interfaces;
using School.Application.DTOs;
using School.Domain.Entities;
using School.Domain.Enums;

namespace School.Application.Services;

public class AuthService
{
    private readonly IApplicationDbContext _context;
    private readonly IPasswordHasher _passwordHasher;
    private readonly ITokenService _tokenService;
    private readonly ICurrentUserService _currentUserService;
    private readonly IAuditService _auditService;

    public AuthService(
        IApplicationDbContext context,
        IPasswordHasher passwordHasher,
        ITokenService tokenService,
        ICurrentUserService currentUserService,
        IAuditService auditService)
    {
        _context = context;
        _passwordHasher = passwordHasher;
        _tokenService = tokenService;
        _currentUserService = currentUserService;
        _auditService = auditService;
    }

    public async Task<ApiResponse<LoginResponseDto>> LoginAsync(LoginRequestDto request, CancellationToken cancellationToken = default)
    {
        var input = request.Username?.Trim();
        if (string.IsNullOrWhiteSpace(input) || string.IsNullOrWhiteSpace(request.Password))
        {
            return ApiResponse<LoginResponseDto>.Fail("INVALID_CREDENTIALS", "Username or email and password are required.");
        }

        var inputLower = input.ToLowerInvariant();
        var user = await _context.Users
            .Include(u => u.RefreshTokens)
            .Include(u => u.Teacher)
            .FirstOrDefaultAsync(u => u.Username.ToLower() == inputLower 
                                   || u.Email.ToLower() == inputLower
                                   || (u.Phone != null && u.Phone == input), cancellationToken);

        // If user not found, auto-link/create User if a Teacher exists with this email or phone
        if (user == null)
        {
            var teacher = await _context.Teachers
                .FirstOrDefaultAsync(t => (t.Email != null && t.Email.ToLower() == inputLower)
                                       || (t.Phone != null && t.Phone == input), cancellationToken);
            if (teacher != null && !string.IsNullOrWhiteSpace(teacher.Email))
            {
                var email = teacher.Email.Trim().ToLowerInvariant();
                var pwd = !string.IsNullOrWhiteSpace(teacher.Phone) ? teacher.Phone.Trim() : "Teacher@123";
                user = new User
                {
                    Username = email,
                    Email = email,
                    PasswordHash = _passwordHasher.HashPassword(pwd),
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
        }

        if (user == null)
        {
            return ApiResponse<LoginResponseDto>.Fail("INVALID_CREDENTIALS", "Invalid username or password.");
        }

        if (!user.IsActive)
        {
            return ApiResponse<LoginResponseDto>.Fail("ACCOUNT_DEACTIVATED", "Your account has been deactivated. Please contact the administrator.");
        }

        if (user.LockoutEndUtc.HasValue && user.LockoutEndUtc.Value > DateTime.UtcNow)
        {
            var remaining = (int)(user.LockoutEndUtc.Value - DateTime.UtcNow).TotalMinutes;
            return ApiResponse<LoginResponseDto>.Fail("ACCOUNT_LOCKED", $"Account is locked due to multiple failed login attempts. Please try again in {remaining} minute(s).");
        }

        bool passwordMatches = _passwordHasher.VerifyPassword(request.Password, user.PasswordHash);
        if (!passwordMatches && user.Role == UserRoleType.Teacher)
        {
            // Allow teacher's phone number or default password as fallback
            var trimmedPass = request.Password.Trim();
            if ((!string.IsNullOrWhiteSpace(user.Phone) && trimmedPass == user.Phone.Trim()) 
                || trimmedPass == "Teacher@123")
            {
                passwordMatches = true;
                user.PasswordHash = _passwordHasher.HashPassword(trimmedPass);
                await _context.SaveChangesAsync(cancellationToken);
            }
        }

        if (!passwordMatches)
        {
            user.AccessFailedCount++;
            if (user.AccessFailedCount >= 5)
            {
                user.LockoutEndUtc = DateTime.UtcNow.AddMinutes(15);
            }
            await _context.SaveChangesAsync(cancellationToken);
            return ApiResponse<LoginResponseDto>.Fail("INVALID_CREDENTIALS", "Invalid username or password.");
        }

        // Reset failed count on success
        user.AccessFailedCount = 0;
        user.LockoutEndUtc = null;
        user.LastLoginAtUtc = DateTime.UtcNow;

        // Fetch permissions for user's role
        var permissions = await GetPermissionsForRoleAsync(user.Role, cancellationToken);

        var accessToken = _tokenService.GenerateAccessToken(user.Id, user.Username, user.Email, user.Role, permissions);
        var refreshTokenString = _tokenService.GenerateRefreshToken();

        var refreshToken = new UserRefreshToken
        {
            UserId = user.Id,
            Token = refreshTokenString,
            ExpiresAtUtc = DateTime.UtcNow.AddDays(7),
            CreatedByIp = _currentUserService.IpAddress
        };

        _context.RefreshTokens.Add(refreshToken);
        await _context.SaveChangesAsync(cancellationToken);

        await _auditService.LogAsync("Login", "User", user.Id.ToString(), $"User {user.Username} logged in successfully.", cancellationToken);

        var userDto = MapToUserDto(user, permissions);

        return ApiResponse<LoginResponseDto>.Ok(new LoginResponseDto
        {
            AccessToken = accessToken,
            RefreshToken = refreshTokenString,
            ExpiresAtUtc = DateTime.UtcNow.AddHours(2),
            User = userDto
        }, "Login successful.");
    }

    public async Task<ApiResponse<LoginResponseDto>> RefreshTokenAsync(RefreshTokenRequestDto request, CancellationToken cancellationToken = default)
    {
        var storedToken = await _context.RefreshTokens
            .Include(t => t.User)
            .FirstOrDefaultAsync(t => t.Token == request.RefreshToken, cancellationToken);

        if (storedToken == null || storedToken.IsRevoked || storedToken.ExpiresAtUtc < DateTime.UtcNow)
        {
            return ApiResponse<LoginResponseDto>.Fail("INVALID_REFRESH_TOKEN", "Invalid or expired refresh token.");
        }

        var user = storedToken.User;
        if (!user.IsActive)
        {
            return ApiResponse<LoginResponseDto>.Fail("ACCOUNT_DEACTIVATED", "Account is deactivated.");
        }

        // Revoke the used refresh token (token rotation)
        storedToken.IsRevoked = true;

        var permissions = await GetPermissionsForRoleAsync(user.Role, cancellationToken);
        var newAccessToken = _tokenService.GenerateAccessToken(user.Id, user.Username, user.Email, user.Role, permissions);
        var newRefreshToken = _tokenService.GenerateRefreshToken();

        _context.RefreshTokens.Add(new UserRefreshToken
        {
            UserId = user.Id,
            Token = newRefreshToken,
            ExpiresAtUtc = DateTime.UtcNow.AddDays(7),
            CreatedByIp = _currentUserService.IpAddress
        });

        await _context.SaveChangesAsync(cancellationToken);

        return ApiResponse<LoginResponseDto>.Ok(new LoginResponseDto
        {
            AccessToken = newAccessToken,
            RefreshToken = newRefreshToken,
            ExpiresAtUtc = DateTime.UtcNow.AddHours(2),
            User = MapToUserDto(user, permissions)
        });
    }

    public async Task<ApiResponse<bool>> LogoutAsync(string? refreshToken, CancellationToken cancellationToken = default)
    {
        if (!string.IsNullOrEmpty(refreshToken))
        {
            var token = await _context.RefreshTokens.FirstOrDefaultAsync(t => t.Token == refreshToken, cancellationToken);
            if (token != null)
            {
                token.IsRevoked = true;
                await _context.SaveChangesAsync(cancellationToken);
            }
        }

        if (_currentUserService.UserId.HasValue)
        {
            await _auditService.LogAsync("Logout", "User", _currentUserService.UserId.Value.ToString(), "User logged out.", cancellationToken);
        }

        return ApiResponse<bool>.Ok(true, "Logged out successfully.");
    }

    public async Task<ApiResponse<UserDto>> GetMeAsync(CancellationToken cancellationToken = default)
    {
        if (!_currentUserService.UserId.HasValue)
        {
            return ApiResponse<UserDto>.Fail("UNAUTHORIZED", "Not authenticated.");
        }

        var user = await _context.Users.FindAsync(new object[] { _currentUserService.UserId.Value }, cancellationToken);
        if (user == null)
        {
            return ApiResponse<UserDto>.Fail("NOT_FOUND", "User not found.");
        }

        var permissions = await GetPermissionsForRoleAsync(user.Role, cancellationToken);
        return ApiResponse<UserDto>.Ok(MapToUserDto(user, permissions));
    }

    public async Task<ApiResponse<bool>> ChangePasswordAsync(ChangePasswordDto request, CancellationToken cancellationToken = default)
    {
        if (!_currentUserService.UserId.HasValue)
        {
            return ApiResponse<bool>.Fail("UNAUTHORIZED", "Not authenticated.");
        }

        var user = await _context.Users.FindAsync(new object[] { _currentUserService.UserId.Value }, cancellationToken);
        if (user == null)
        {
            return ApiResponse<bool>.Fail("NOT_FOUND", "User not found.");
        }

        if (!_passwordHasher.VerifyPassword(request.CurrentPassword, user.PasswordHash))
        {
            return ApiResponse<bool>.Fail("INVALID_CURRENT_PASSWORD", "Current password does not match.");
        }

        if (string.IsNullOrWhiteSpace(request.NewPassword) || request.NewPassword.Trim().Length < 6)
        {
            return ApiResponse<bool>.Fail("VALIDATION_ERROR", "New password must be at least 6 characters.");
        }

        user.PasswordHash = _passwordHasher.HashPassword(request.NewPassword.Trim());
        user.UpdatedAtUtc = DateTime.UtcNow;
        await _context.SaveChangesAsync(cancellationToken);

        await _auditService.LogAsync("ChangePassword", "User", user.Id.ToString(), "User password updated.", cancellationToken);

        return ApiResponse<bool>.Ok(true, "Password changed successfully.");
    }

    public async Task<ApiResponse<bool>> RequestPasswordResetAsync(ForgotPasswordRequestDto request, CancellationToken cancellationToken = default)
    {
        var raw = request.Identifier?.Trim();
        if (string.IsNullOrWhiteSpace(raw))
        {
            return ApiResponse<bool>.Fail("VALIDATION_ERROR", "សូមបញ្ចូល Gmail ឈ្មោះគណនី ឬលេខទូរស័ព្ទ (Please enter Gmail, username, or phone).");
        }

        var lower = raw.ToLowerInvariant();
        var teacher = await _context.Teachers.AsNoTracking()
            .FirstOrDefaultAsync(
                t => (t.Email != null && t.Email.ToLower() == lower) ||
                     t.EmployeeNumber.ToLower() == lower ||
                     (t.Phone != null && t.Phone == raw),
                cancellationToken);

        var user = teacher?.UserId != null
            ? await _context.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == teacher.UserId.Value, cancellationToken)
            : await _context.Users.AsNoTracking().FirstOrDefaultAsync(
                u => u.Username.ToLower() == lower ||
                     u.Email.ToLower() == lower ||
                     (u.Phone != null && u.Phone == raw) ||
                     (teacher != null && u.TeacherId == teacher.Id),
                cancellationToken);

        if (teacher != null || user != null)
        {
            var targetTeacherId = teacher?.Id ?? user?.TeacherId;
            var linkTag = targetTeacherId.HasValue ? $"teacher:{targetTeacherId.Value}" : $"user:{user!.Id}";
            var tenMinsAgo = DateTime.UtcNow.AddMinutes(-10);

            var alreadyRequested = await _context.Notifications.AnyAsync(
                n => n.Type == "PasswordReset" && !n.IsRead && n.LinkUrl == linkTag && n.CreatedAtUtc >= tenMinsAgo,
                cancellationToken);

            if (!alreadyRequested)
            {
                var adminUsers = await _context.Users.AsNoTracking()
                    .Where(u => u.IsActive &&
                        (u.Role == UserRoleType.SuperAdmin || u.Role == UserRoleType.SchoolAdmin || u.Role == UserRoleType.Principal))
                    .Select(u => u.Id)
                    .ToListAsync(cancellationToken);

                var displayName = teacher?.KhmerName ?? user?.FullNameKhmer ?? raw;
                var contactInfo = teacher?.Email ?? user?.Email ?? raw;
                var extraNote = string.IsNullOrWhiteSpace(request.Note) ? string.Empty : $" | ចំណាំ៖ {request.Note.Trim()}";

                foreach (var adminUserId in adminUsers)
                {
                    _context.Notifications.Add(new Notification
                    {
                        UserId = adminUserId,
                        Title = $"សំណើ Reset Password៖ {displayName}",
                        Message = $"{displayName} ({contactInfo}) បានស្នើសុំ Reset ពាក្យសម្ងាត់ថ្មី។{extraNote}",
                        Type = "PasswordReset",
                        LinkUrl = linkTag,
                        IsRead = false
                    });
                }

                await _context.SaveChangesAsync(cancellationToken);
                await _auditService.LogAsync("ForgotPasswordRequest", "User", linkTag, $"Password reset requested for {displayName} ({contactInfo}).", cancellationToken);
            }
        }

        // Generic confirmation prevents exposing whether an account exists
        return ApiResponse<bool>.Ok(true, "សំណើសុំប្តូរពាក្យសម្ងាត់ត្រូវបានផ្ញើទៅកាន់ Admin / នាយករួចរាល់! សូមទាក់ទង Admin ដើម្បីទទួលលេខសម្ងាត់ថ្មី។");
    }

    public async Task<ApiResponse<UserDto>> CreateUserAsync(CreateUserDto request, CancellationToken cancellationToken = default)
    {
        // Enforce role creation constraints:
        // SuperAdmin cannot be created through standard API unless creator is SuperAdmin
        if (request.Role == UserRoleType.SuperAdmin && _currentUserService.Role != UserRoleType.SuperAdmin)
        {
            return ApiResponse<UserDto>.Fail("FORBIDDEN", "Only SuperAdmin can create another SuperAdmin account.");
        }

        var exists = await _context.Users.AnyAsync(u => u.Username == request.Username || u.Email == request.Email, cancellationToken);
        if (exists)
        {
            return ApiResponse<UserDto>.Fail("DUPLICATE_USER", "A user with this username or email already exists.");
        }

        var user = new User
        {
            Username = request.Username.Trim(),
            Email = request.Email.Trim().ToLowerInvariant(),
            PasswordHash = _passwordHasher.HashPassword(request.Password),
            FullNameKhmer = request.FullNameKhmer.Trim(),
            FullNameEnglish = request.FullNameEnglish.Trim(),
            Phone = request.Phone?.Trim(),
            Role = request.Role,
            IsActive = true,
            StudentId = request.StudentId,
            TeacherId = request.TeacherId
        };

        _context.Users.Add(user);
        await _context.SaveChangesAsync(cancellationToken);

        await _auditService.LogAsync("CreateUser", "User", user.Id.ToString(), $"Created user {user.Username} with role {user.Role}.", cancellationToken);

        var permissions = await GetPermissionsForRoleAsync(user.Role, cancellationToken);
        return ApiResponse<UserDto>.Ok(MapToUserDto(user, permissions), "User created successfully.");
    }

    public async Task<ApiResponse<PagedResult<UserDto>>> GetUsersAsync(int pageNumber = 1, int pageSize = 10, CancellationToken cancellationToken = default)
    {
        var query = _context.Users.AsNoTracking();
        var total = await query.CountAsync(cancellationToken);
        var users = await query
            .OrderByDescending(u => u.CreatedAtUtc)
            .Skip((pageNumber - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(cancellationToken);

        var userDtos = users.Select(u => MapToUserDto(u, new List<string>())).ToList();
        return ApiResponse<PagedResult<UserDto>>.Ok(new PagedResult<UserDto>(userDtos, total, pageNumber, pageSize));
    }

    private async Task<List<string>> GetPermissionsForRoleAsync(UserRoleType role, CancellationToken cancellationToken)
    {
        var roleEntity = await _context.Roles
            .Include(r => r.RolePermissions)
            .ThenInclude(rp => rp.Permission)
            .FirstOrDefaultAsync(r => r.Name == role.ToString(), cancellationToken);

        if (roleEntity != null && roleEntity.RolePermissions.Any())
        {
            return roleEntity.RolePermissions.Select(rp => rp.Permission.Code).ToList();
        }

        // Fallback default permissions
        return role switch
        {
            UserRoleType.SuperAdmin => new List<string> { "*" },
            UserRoleType.SchoolAdmin => new List<string> { "students.*", "teachers.*", "academics.*", "attendance.*", "grades.*", "finance.*", "reports.*", "announcements.*" },
            UserRoleType.Principal => new List<string> { "students.view", "teachers.view", "academics.view", "attendance.*", "grades.*", "reports.*", "announcements.*" },
            UserRoleType.Teacher => new List<string> { "students.view", "attendance.*", "grades.entry", "grades.view", "timetable.view", "announcements.view" },
            UserRoleType.Accountant => new List<string> { "students.view", "finance.*", "reports.finance", "announcements.view" },
            UserRoleType.Registrar => new List<string> { "students.*", "academics.enrollments", "reports.students", "announcements.view" },
            UserRoleType.Student => new List<string> { "portal.student", "grades.view_own", "attendance.view_own", "invoices.view_own", "timetable.view_own" },
            UserRoleType.Parent => new List<string> { "portal.parent", "grades.view_children", "attendance.view_children", "invoices.view_children" },
            _ => new List<string>()
        };
    }

    private static UserDto MapToUserDto(User user, List<string> permissions) =>
        new()
        {
            Id = user.Id,
            Username = user.Username,
            Email = user.Email,
            FullNameKhmer = user.FullNameKhmer,
            FullNameEnglish = user.FullNameEnglish,
            Phone = user.Phone,
            Role = user.Role,
            IsActive = user.IsActive,
            StudentId = user.StudentId,
            TeacherId = user.TeacherId,
            Permissions = permissions
        };
}
