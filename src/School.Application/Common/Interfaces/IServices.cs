using School.Application.Common;
using School.Application.DTOs;
using School.Domain.Enums;

namespace School.Application.Common.Interfaces;

public interface ICurrentUserService
{
    long? UserId { get; }
    string? Username { get; }
    UserRoleType? Role { get; }
    bool IsAuthenticated { get; }
    string? IpAddress { get; }
}

public interface ITokenService
{
    string GenerateAccessToken(long userId, string username, string email, UserRoleType role, IEnumerable<string> permissions);
    string GenerateRefreshToken();
    System.Security.Claims.ClaimsPrincipal? GetPrincipalFromExpiredToken(string token);
    string GenerateSecurityAlertToken(string attemptedIdentifier, string reason);
    bool ValidateSecurityAlertToken(string token, out string attemptedIdentifier, out string reason);
}

public interface IPasswordHasher
{
    string HashPassword(string password);
    bool VerifyPassword(string password, string passwordHash);
}

public interface IAuditService
{
    Task LogAsync(string action, string entityType, string? entityId, string? details, CancellationToken cancellationToken = default);
}

public interface ITelegramNotificationService
{
    ValueTask EnqueueAuditEventAsync(
        string action,
        string entityType,
        string? entityId,
        string? details,
        string actorUsername,
        DateTime createdAtUtc,
        CancellationToken cancellationToken = default);

    Task<TelegramSettingsDto> GetSettingsAsync(CancellationToken cancellationToken = default);
    Task<ApiResponse<TelegramSettingsDto>> UpdateSettingsAsync(UpdateTelegramSettingsDto request, CancellationToken cancellationToken = default);
    Task<ApiResponse<TelegramDetectResultDto>> DetectChatsAsync(string? providedBotToken, CancellationToken cancellationToken = default);
    Task<ApiResponse<bool>> SendTestNotificationAsync(string? providedBotToken, string? providedChatId, CancellationToken cancellationToken = default);

    ValueTask EnqueueSecurityAlertAsync(
        string titleKh,
        string attemptedIdentifier,
        string reason,
        string? ipAddress,
        string? userAgent,
        DateTime createdAtUtc,
        CancellationToken cancellationToken = default);

    Task<ApiResponse<bool>> SendSecurityCaptureAsync(
        byte[]? photoBytes,
        string? photoFileName,
        double? latitude,
        double? longitude,
        double? accuracyMeters,
        string attemptedIdentifier,
        string reason,
        string? ipAddress,
        string? userAgent,
        CancellationToken cancellationToken = default);
}

public interface IEmailSenderService
{
    Task<bool> IsAdminTwoFactorEnabledAsync(CancellationToken cancellationToken = default);
    Task<string?> ResolveAdminNotificationEmailAsync(string fallbackUserEmail, CancellationToken cancellationToken = default);
    Task<(bool Success, string? Error)> SendAdminOtpEmailAsync(string toEmail, string code9Digits, string schoolName, CancellationToken cancellationToken = default);
    Task<AdminSecuritySettingsDto> GetAdminSecuritySettingsAsync(CancellationToken cancellationToken = default);
    Task<ApiResponse<AdminSecuritySettingsDto>> UpdateAdminSecuritySettingsAsync(UpdateAdminSecuritySettingsDto request, CancellationToken cancellationToken = default);
    Task<ApiResponse<bool>> SendTestEmailAsync(AdminSecurityTestEmailRequestDto? request, CancellationToken cancellationToken = default);
}
