using System.Security.Cryptography;
using System.Text;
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
    private readonly ITelegramNotificationService? _telegramService;
    private readonly IEmailSenderService? _emailSenderService;

    public AuthService(
        IApplicationDbContext context,
        IPasswordHasher passwordHasher,
        ITokenService tokenService,
        ICurrentUserService currentUserService,
        IAuditService auditService,
        ITelegramNotificationService? telegramService = null,
        IEmailSenderService? emailSenderService = null)
    {
        _context = context;
        _passwordHasher = passwordHasher;
        _tokenService = tokenService;
        _currentUserService = currentUserService;
        _auditService = auditService;
        _telegramService = telegramService;
        _emailSenderService = emailSenderService;
    }

    public async Task<ApiResponse<LoginResponseDto>> LoginAsync(
        LoginRequestDto request,
        CancellationToken cancellationToken = default,
        string? userAgent = null)
    {
        var input = request.Username?.Trim();
        if (string.IsNullOrWhiteSpace(input) || string.IsNullOrWhiteSpace(request.Password))
        {
            return ApiResponse<LoginResponseDto>.Fail("INVALID_CREDENTIALS", "Username or email and password are required.");
        }

        var portal = request.LoginPortal?.Trim();
        var isAdminPortal = string.Equals(portal, "Admin", StringComparison.OrdinalIgnoreCase);
        var isTeacherPortal = string.Equals(portal, "Teacher", StringComparison.OrdinalIgnoreCase);
        var inputLower = input.ToLowerInvariant();

        User? user;
        if (isAdminPortal)
        {
            user = await _context.Users
                .Include(u => u.RefreshTokens)
                .Include(u => u.Teacher)
                .Where(u => u.Role != UserRoleType.Teacher)
                .OrderBy(u => u.Id)
                .FirstOrDefaultAsync(
                    u => u.Username.ToLower() == inputLower ||
                         u.Email.ToLower() == inputLower ||
                         (u.Phone != null && u.Phone == input),
                    cancellationToken);

            // Allow logging in with the configured AdminNotificationEmail on the Admin portal
            // even when a Teacher account separately holds that same Gmail in Users.Email.
            if (user == null)
            {
                var settingAdminEmail = await _context.SchoolSettings.AsNoTracking()
                    .Select(s => s.AdminNotificationEmail)
                    .FirstOrDefaultAsync(cancellationToken);
                var serviceAdminEmail = _emailSenderService != null
                    ? await _emailSenderService.ResolveAdminNotificationEmailAsync(string.Empty, cancellationToken)
                    : null;

                var matchesConfiguredAdminEmail =
                    (!string.IsNullOrWhiteSpace(settingAdminEmail) &&
                     string.Equals(settingAdminEmail.Trim(), inputLower, StringComparison.OrdinalIgnoreCase)) ||
                    (!string.IsNullOrWhiteSpace(serviceAdminEmail) &&
                     string.Equals(serviceAdminEmail.Trim(), inputLower, StringComparison.OrdinalIgnoreCase));

                if (matchesConfiguredAdminEmail)
                {
                    user = await _context.Users
                        .Include(u => u.RefreshTokens)
                        .Include(u => u.Teacher)
                        .Where(u => u.Role == UserRoleType.SuperAdmin && u.IsActive)
                        .OrderBy(u => u.Username == "admin" ? 0 : 1)
                        .ThenBy(u => u.Id)
                        .FirstOrDefaultAsync(cancellationToken);
                }
            }

            if (user == null)
            {
                user = await _context.Users
                    .Include(u => u.RefreshTokens)
                    .Include(u => u.Teacher)
                    .FirstOrDefaultAsync(
                        u => u.Username.ToLower() == inputLower ||
                             u.Email.ToLower() == inputLower ||
                             (u.Phone != null && u.Phone == input),
                        cancellationToken);
            }
        }
        else if (isTeacherPortal)
        {
            user = await _context.Users
                .Include(u => u.RefreshTokens)
                .Include(u => u.Teacher)
                .Where(u => u.Role == UserRoleType.Teacher)
                .FirstOrDefaultAsync(
                    u => u.Username.ToLower() == inputLower ||
                         u.Email.ToLower() == inputLower ||
                         (u.Phone != null && u.Phone == input),
                    cancellationToken);
        }
        else
        {
            user = await _context.Users
                .Include(u => u.RefreshTokens)
                .Include(u => u.Teacher)
                .FirstOrDefaultAsync(u => u.Username.ToLower() == inputLower
                                       || u.Email.ToLower() == inputLower
                                       || (u.Phone != null && u.Phone == input), cancellationToken);
        }

        // If user not found and not explicitly Admin portal, auto-link/create User if a Teacher exists with this email or phone
        if (user == null && !isAdminPortal)
        {
            var teacher = await _context.Teachers
                .FirstOrDefaultAsync(t => (t.Email != null && t.Email.ToLower() == inputLower)
                                       || (t.Phone != null && t.Phone == input), cancellationToken);
            if (teacher != null && !string.IsNullOrWhiteSpace(teacher.Email))
            {
                var email = teacher.Email.Trim().ToLowerInvariant();
                var emailAlreadyUsed = await _context.Users.AnyAsync(u => u.Email.ToLower() == email || u.Username.ToLower() == email, cancellationToken);
                if (!emailAlreadyUsed)
                {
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
        }

        if (user == null && isTeacherPortal)
        {
            user = await _context.Users
                .Include(u => u.RefreshTokens)
                .Include(u => u.Teacher)
                .FirstOrDefaultAsync(
                    u => u.Username.ToLower() == inputLower ||
                         u.Email.ToLower() == inputLower ||
                         (u.Phone != null && u.Phone == input),
                    cancellationToken);
        }

        if (user == null)
        {
            if (isAdminPortal)
            {
                var alertToken = await TriggerAdminSecurityAlertAsync(
                    "🚨 ការព្យាយាមចូល Admin ខុស (គណនីមិនត្រឹមត្រូវ)",
                    input,
                    "រកមិនឃើញគណនី Admin នេះក្នុងប្រព័ន្ធ",
                    userAgent,
                    cancellationToken);
                return ApiResponse<LoginResponseDto>.Fail("INVALID_CREDENTIALS", "Gmail ឬពាក្យសម្ងាត់ Admin មិនត្រឹមត្រូវទេ!", alertToken: alertToken);
            }
            return ApiResponse<LoginResponseDto>.Fail("INVALID_CREDENTIALS", "Invalid username or password.");
        }

        if (isTeacherPortal && user.Role != UserRoleType.Teacher)
        {
            return ApiResponse<LoginResponseDto>.Fail(
                "PORTAL_MISMATCH",
                "គណនីនេះជាអ្នកគ្រប់គ្រង (Admin) — សូមជ្រើសជម្រើស «Admin» ដើម្បីចូលប្រើប្រាស់។");
        }

        if (isAdminPortal && user.Role == UserRoleType.Teacher)
        {
            return ApiResponse<LoginResponseDto>.Fail(
                "PORTAL_MISMATCH",
                "គណនីនេះជាលោកគ្រូ-អ្នកគ្រូ — សូមជ្រើសជម្រើស «Teacher» ដើម្បីចូលប្រើប្រាស់។");
        }

        if (!user.IsActive)
        {
            return ApiResponse<LoginResponseDto>.Fail("ACCOUNT_DEACTIVATED", "Your account has been deactivated. Please contact the administrator.");
        }

        if (user.LockoutEndUtc.HasValue && user.LockoutEndUtc.Value > DateTime.UtcNow)
        {
            var remaining = (int)Math.Max(1, (user.LockoutEndUtc.Value - DateTime.UtcNow).TotalMinutes);
            if (isAdminPortal || user.Role != UserRoleType.Teacher)
            {
                var alertToken = await TriggerAdminSecurityAlertAsync(
                    "🔒 មានការព្យាយាមចូល Admin ខណៈពេលគណនីជាប់ Lock",
                    input,
                    $"គណនីកំពុងជាប់ Lock ({remaining} នាទីទៀត)",
                    userAgent,
                    cancellationToken);
                return ApiResponse<LoginResponseDto>.Fail("ACCOUNT_LOCKED", $"គណនីត្រូវបានផ្អាកបណ្តោះអាសន្ន។ សូមព្យាយាមម្តងទៀតក្រោយ {remaining} នាទី។", alertToken: alertToken);
            }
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

            if (isAdminPortal || user.Role != UserRoleType.Teacher)
            {
                var alertToken = await TriggerAdminSecurityAlertAsync(
                    "🚨 ការព្យាយាមចូល Admin ខុស (ពាក្យសម្ងាត់មិនត្រឹមត្រូវ)",
                    input,
                    $"បញ្ចូលពាក្យសម្ងាត់ខុស (លើកទី {user.AccessFailedCount})",
                    userAgent,
                    cancellationToken);
                return ApiResponse<LoginResponseDto>.Fail("INVALID_CREDENTIALS", "Gmail ឬពាក្យសម្ងាត់ Admin មិនត្រឹមត្រូវទេ!", alertToken: alertToken);
            }

            return ApiResponse<LoginResponseDto>.Fail("INVALID_CREDENTIALS", "Invalid username or password.");
        }

        // Reset failed count on success
        user.AccessFailedCount = 0;
        user.LockoutEndUtc = null;
        user.LastLoginAtUtc = DateTime.UtcNow;

        var requiresTwoFactor = user.Role != UserRoleType.Teacher &&
                                _emailSenderService != null &&
                                await _emailSenderService.IsAdminTwoFactorEnabledAsync(cancellationToken);

        if (requiresTwoFactor)
        {
            await _context.SaveChangesAsync(cancellationToken);
            return await CreateAndSendAdminOtpChallengeAsync(user, cancellationToken);
        }

        return await IssueSessionTokensAsync(user, "Login", $"User {user.Username} logged in successfully.", cancellationToken);
    }

    public async Task<ApiResponse<LoginResponseDto>> VerifyAdminOtpAsync(
        VerifyAdminOtpRequestDto request,
        CancellationToken cancellationToken = default,
        string? userAgent = null)
    {
        if (string.IsNullOrWhiteSpace(request.ChallengeToken) || string.IsNullOrWhiteSpace(request.Code))
        {
            return ApiResponse<LoginResponseDto>.Fail("INVALID_OTP", "សូមបញ្ចូលលេខកូដផ្ទៀងផ្ទាត់ 9 ខ្ទង។");
        }

        var cleanCode = new string(request.Code.Where(char.IsDigit).ToArray());
        var challenge = await _context.AdminOtpChallenges
            .FirstOrDefaultAsync(c => c.ChallengeToken == request.ChallengeToken, cancellationToken);

        if (challenge == null || challenge.IsUsed || challenge.ExpiresAtUtc <= DateTime.UtcNow)
        {
            var alertToken = await TriggerAdminSecurityAlertAsync(
                "🚨 លេខកូដ 9 ខ្ទង Admin ផុតកំណត់ ឬមិនត្រឹមត្រូវ",
                challenge?.TargetEmail ?? "Admin",
                "ព្យាយាមផ្ទៀងផ្ទាត់លេខកូដ 9 ខ្ទងដែលផុតកំណត់ ឬមិនត្រឹមត្រូវ",
                userAgent,
                cancellationToken);
            return ApiResponse<LoginResponseDto>.Fail(
                "OTP_EXPIRED",
                "លេខកូដ 9 ខ្ទងបានផុតកំណត់ ឬមិនត្រឹមត្រូវ។ សូមត្រឡប់ក្រោយហើយ Login ម្តងទៀត។",
                alertToken: alertToken);
        }

        if (cleanCode.Length != 9 || !string.Equals(ComputeOtpHash(cleanCode, challenge.ChallengeToken), challenge.CodeHash, StringComparison.Ordinal))
        {
            challenge.AttemptCount++;
            if (challenge.AttemptCount >= 5)
            {
                challenge.IsUsed = true;
            }
            await _context.SaveChangesAsync(cancellationToken);

            var alertToken = await TriggerAdminSecurityAlertAsync(
                "🚨 វាយលេខកូដផ្ទៀងផ្ទាត់ 9 ខ្ទង (Gmail OTP) ខុស!",
                challenge.TargetEmail,
                $"បញ្ចូលលេខកូដ 9 ខ្ទងមិនត្រឹមត្រូវ (លើកទី {challenge.AttemptCount}/5)",
                userAgent,
                cancellationToken);

            return ApiResponse<LoginResponseDto>.Fail(
                "INVALID_OTP",
                challenge.IsUsed
                    ? "វាយលេខកូដ 9 ខ្ទងខុសច្រើនដងពេក។ សូម Login ម្តងទៀត។"
                    : $"លេខកូដ 9 ខ្ទងមិនត្រឹមត្រូវទេ (លើកទី {challenge.AttemptCount}/5)!",
                alertToken: alertToken);
        }

        challenge.IsUsed = true;
        var user = await _context.Users.FirstOrDefaultAsync(u => u.Id == challenge.UserId && u.IsActive, cancellationToken);
        if (user == null)
        {
            await _context.SaveChangesAsync(cancellationToken);
            return ApiResponse<LoginResponseDto>.Fail("UNAUTHORIZED", "Account not found or inactive.");
        }

        user.LastLoginAtUtc = DateTime.UtcNow;
        await _context.SaveChangesAsync(cancellationToken);

        return await IssueSessionTokensAsync(user, "Login", $"Admin {user.Username} verified 9-digit Gmail OTP and logged in.", cancellationToken);
    }

    public async Task<ApiResponse<LoginResponseDto>> ResendAdminOtpAsync(
        ResendAdminOtpRequestDto request,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(request.ChallengeToken))
        {
            return ApiResponse<LoginResponseDto>.Fail("INVALID_CHALLENGE", "Challenge token is required.");
        }

        var challenge = await _context.AdminOtpChallenges
            .FirstOrDefaultAsync(c => c.ChallengeToken == request.ChallengeToken && !c.IsUsed, cancellationToken);

        if (challenge == null || challenge.ExpiresAtUtc <= DateTime.UtcNow)
        {
            return ApiResponse<LoginResponseDto>.Fail("OTP_EXPIRED", "វគ្គផ្ទៀងផ្ទាត់បានផុតកំណត់។ សូម Login ម្តងទៀត។");
        }

        var secondsSinceLast = (DateTime.UtcNow - challenge.LastSentAtUtc).TotalSeconds;
        if (secondsSinceLast < 20)
        {
            var wait = (int)Math.Ceiling(20 - secondsSinceLast);
            return ApiResponse<LoginResponseDto>.Fail("OTP_COOLDOWN", $"សូមរង់ចាំ {wait} វិនាទី មុនពេលផ្ញើលេខកូដម្តងទៀត។");
        }

        if (_emailSenderService == null)
        {
            return ApiResponse<LoginResponseDto>.Fail("EMAIL_NOT_CONFIGURED", "Email service is not available.");
        }

        var code9 = RandomNumberGenerator.GetInt32(100_000_000, 1_000_000_000).ToString();
        challenge.CodeHash = ComputeOtpHash(code9, challenge.ChallengeToken);
        challenge.LastSentAtUtc = DateTime.UtcNow;
        challenge.ExpiresAtUtc = DateTime.UtcNow.AddMinutes(10);
        challenge.AttemptCount = 0;

        var schoolName = await ResolveSchoolNameAsync(cancellationToken);
        var (sent, err) = await _emailSenderService.SendAdminOtpEmailAsync(challenge.TargetEmail, code9, schoolName, cancellationToken);
        if (!sent)
        {
            return ApiResponse<LoginResponseDto>.Fail("EMAIL_SEND_FAILED", err ?? "មិនអាចផ្ញើលេខកូដ 9 ខ្ទងទៅ Gmail បានទេ។");
        }

        await _context.SaveChangesAsync(cancellationToken);
        return ApiResponse<LoginResponseDto>.Ok(new LoginResponseDto
        {
            RequiresTwoFactor = true,
            ChallengeToken = challenge.ChallengeToken,
            MaskedEmail = MaskEmail(challenge.TargetEmail)
        }, "បានផ្ញើលេខកូដ 9 ខ្ទងថ្មីទៅ Gmail របស់អ្នកហើយ!");
    }

    public async Task<ApiResponse<bool>> ReportAdminSecurityCaptureAsync(
        string alertToken,
        byte[]? photoBytes,
        string? photoFileName,
        double? latitude,
        double? longitude,
        double? accuracyMeters,
        string? userAgent,
        CancellationToken cancellationToken = default)
    {
        if (!_tokenService.ValidateSecurityAlertToken(alertToken, out var attemptedId, out var reason))
        {
            return ApiResponse<bool>.Fail("INVALID_ALERT_TOKEN", "Invalid or expired security alert token.");
        }

        if (_telegramService == null)
        {
            return ApiResponse<bool>.Ok(false);
        }

        return await _telegramService.SendSecurityCaptureAsync(
            photoBytes,
            photoFileName,
            latitude,
            longitude,
            accuracyMeters,
            attemptedId,
            reason,
            _currentUserService.IpAddress,
            userAgent,
            cancellationToken);
    }

    private async Task<ApiResponse<LoginResponseDto>> CreateAndSendAdminOtpChallengeAsync(
        User user,
        CancellationToken cancellationToken)
    {
        var targetEmail = await _emailSenderService!.ResolveAdminNotificationEmailAsync(user.Email, cancellationToken);
        if (string.IsNullOrWhiteSpace(targetEmail) || !targetEmail.Contains('@'))
        {
            return ApiResponse<LoginResponseDto>.Fail(
                "EMAIL_NOT_CONFIGURED",
                "មិនទាន់បានកំណត់ Gmail សម្រាប់ទទួលលេខកូដ 9 ខ្ទងទេ។");
        }

        var oldChallenges = await _context.AdminOtpChallenges
            .Where(c => c.UserId == user.Id && !c.IsUsed)
            .ToListAsync(cancellationToken);
        foreach (var old in oldChallenges)
        {
            old.IsUsed = true;
        }

        var challengeToken = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32))
            .Replace("+", "-")
            .Replace("/", "_")
            .TrimEnd('=');
        var code9 = RandomNumberGenerator.GetInt32(100_000_000, 1_000_000_000).ToString();

        var challenge = new AdminOtpChallenge
        {
            UserId = user.Id,
            ChallengeToken = challengeToken,
            TargetEmail = targetEmail.Trim(),
            CodeHash = ComputeOtpHash(code9, challengeToken),
            ExpiresAtUtc = DateTime.UtcNow.AddMinutes(10),
            LastSentAtUtc = DateTime.UtcNow
        };
        _context.AdminOtpChallenges.Add(challenge);

        var schoolName = await ResolveSchoolNameAsync(cancellationToken);
        var (sent, error) = await _emailSenderService.SendAdminOtpEmailAsync(challenge.TargetEmail, code9, schoolName, cancellationToken);
        if (!sent)
        {
            return ApiResponse<LoginResponseDto>.Fail(
                "EMAIL_SEND_FAILED",
                error ?? "មិនអាចផ្ញើលេខកូដ 9 ខ្ទងទៅ Gmail បានទេ។ សូមពិនិត្យការកំណត់ Email Webhook ។");
        }

        await _context.SaveChangesAsync(cancellationToken);

        return ApiResponse<LoginResponseDto>.Ok(new LoginResponseDto
        {
            RequiresTwoFactor = true,
            ChallengeToken = challengeToken,
            MaskedEmail = MaskEmail(challenge.TargetEmail)
        }, "បានផ្ញើលេខកូដ 9 ខ្ទងទៅ Gmail របស់អ្នកហើយ។");
    }

    private async Task<ApiResponse<LoginResponseDto>> IssueSessionTokensAsync(
        User user,
        string auditAction,
        string auditDetails,
        CancellationToken cancellationToken)
    {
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

        await _auditService.LogAsync(auditAction, "User", user.Id.ToString(), auditDetails, cancellationToken);

        var userDto = MapToUserDto(user, permissions);

        return ApiResponse<LoginResponseDto>.Ok(new LoginResponseDto
        {
            AccessToken = accessToken,
            RefreshToken = refreshTokenString,
            ExpiresAtUtc = DateTime.UtcNow.AddHours(2),
            User = userDto
        }, "Login successful.");
    }

    private async Task<string> TriggerAdminSecurityAlertAsync(
        string titleKh,
        string attemptedIdentifier,
        string reason,
        string? userAgent,
        CancellationToken cancellationToken)
    {
        if (_telegramService != null)
        {
            await _telegramService.EnqueueSecurityAlertAsync(
                titleKh,
                attemptedIdentifier,
                reason,
                _currentUserService.IpAddress,
                userAgent,
                DateTime.UtcNow,
                cancellationToken);
        }

        return _tokenService.GenerateSecurityAlertToken(attemptedIdentifier, reason);
    }

    private async Task<string> ResolveSchoolNameAsync(CancellationToken cancellationToken)
    {
        var row = await _context.SchoolSettings.AsNoTracking()
            .Select(s => new { s.SchoolNameKhmer, s.SchoolNameEnglish })
            .FirstOrDefaultAsync(cancellationToken);
        if (row == null) return "SSMS";
        return !string.IsNullOrWhiteSpace(row.SchoolNameKhmer)
            ? row.SchoolNameKhmer
            : (!string.IsNullOrWhiteSpace(row.SchoolNameEnglish) ? row.SchoolNameEnglish : "SSMS");
    }

    private static string ComputeOtpHash(string code, string salt)
    {
        var bytes = SHA256.HashData(Encoding.UTF8.GetBytes($"{salt}:{code}"));
        return Convert.ToHexString(bytes);
    }

    private static string MaskEmail(string email)
    {
        var at = email.IndexOf('@');
        if (at <= 1) return email;
        var local = email[..at];
        var domain = email[at..];
        var head = local.Length > 2 ? local[..2] : local[..1];
        return $"{head}***{local[^1]}{domain}";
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
