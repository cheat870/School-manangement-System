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
