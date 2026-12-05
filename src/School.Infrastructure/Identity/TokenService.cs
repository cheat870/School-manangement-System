using System.Collections.Concurrent;
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using Microsoft.Extensions.Configuration;
using Microsoft.IdentityModel.Tokens;
using School.Application.Common.Interfaces;
using School.Domain.Enums;

namespace School.Infrastructure.Identity;

public class TokenService : ITokenService
{
    private readonly IConfiguration _configuration;
    private static readonly ConcurrentDictionary<string, DateTime> UsedAlertNonces = new();

    public TokenService(IConfiguration configuration)
    {
        _configuration = configuration;
    }

    private string GetSecret() =>
        _configuration["Jwt:Secret"] ?? "SchoolManagementSystemSuperSecretKey2025!@#$%^&*";

    public string GenerateAccessToken(long userId, string username, string email, UserRoleType role, IEnumerable<string> permissions)
    {
        var secret = GetSecret();
        var issuer = _configuration["Jwt:Issuer"] ?? "SchoolManagementSystemApi";
        var audience = _configuration["Jwt:Audience"] ?? "SchoolManagementSystemClients";
        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(secret));
        var creds = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);

        var claims = new List<Claim>
        {
            new(ClaimTypes.NameIdentifier, userId.ToString()),
            new(ClaimTypes.Name, username),
            new(ClaimTypes.Email, email),
            new(ClaimTypes.Role, role.ToString())
        };

        foreach (var perm in permissions)
        {
            claims.Add(new Claim("permission", perm));
        }

        var token = new JwtSecurityToken(
            issuer: issuer,
            audience: audience,
            claims: claims,
            expires: DateTime.UtcNow.AddHours(4),
            signingCredentials: creds
        );

        return new JwtSecurityTokenHandler().WriteToken(token);
    }

    public string GenerateRefreshToken()
    {
        var randomBytes = new byte[64];
        using var rng = RandomNumberGenerator.Create();
        rng.GetBytes(randomBytes);
        return Convert.ToBase64String(randomBytes);
    }

    public ClaimsPrincipal? GetPrincipalFromExpiredToken(string token)
    {
        var secret = GetSecret();
        var tokenValidationParameters = new TokenValidationParameters
        {
            ValidateAudience = false,
            ValidateIssuer = false,
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(secret)),
            ValidateLifetime = false // want to validate expired token to get identity
        };

        var tokenHandler = new JwtSecurityTokenHandler();
        var principal = tokenHandler.ValidateToken(token, tokenValidationParameters, out var securityToken);

        if (securityToken is not JwtSecurityToken jwtSecurityToken ||
            !jwtSecurityToken.Header.Alg.Equals(SecurityAlgorithms.HmacSha256, StringComparison.InvariantCultureIgnoreCase))
        {
            throw new SecurityTokenException("Invalid token");
        }

        return principal;
    }

    public string GenerateSecurityAlertToken(string attemptedIdentifier, string reason)
    {
        var secret = GetSecret();
        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(secret));
        var creds = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);
        var jti = Guid.NewGuid().ToString("N");

        var claims = new[]
        {
            new Claim("purpose", "admin-security-alert"),
            new Claim("identifier", attemptedIdentifier),
            new Claim("reason", reason),
            new Claim(JwtRegisteredClaimNames.Jti, jti)
        };

        var token = new JwtSecurityToken(
            issuer: "SchoolSecurityAlert",
            audience: "SchoolSecurityAlert",
            claims: claims,
            expires: DateTime.UtcNow.AddMinutes(3),
            signingCredentials: creds
        );

        return new JwtSecurityTokenHandler().WriteToken(token);
    }

    public bool ValidateSecurityAlertToken(string token, out string attemptedIdentifier, out string reason)
    {
        attemptedIdentifier = string.Empty;
        reason = string.Empty;
        if (string.IsNullOrWhiteSpace(token)) return false;

        try
        {
            var now = DateTime.UtcNow;
            foreach (var entry in UsedAlertNonces)
            {
                if (entry.Value < now) UsedAlertNonces.TryRemove(entry.Key, out _);
            }

            var secret = GetSecret();
            var parameters = new TokenValidationParameters
            {
                ValidateIssuer = true,
                ValidIssuer = "SchoolSecurityAlert",
                ValidateAudience = true,
                ValidAudience = "SchoolSecurityAlert",
                ValidateIssuerSigningKey = true,
                IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(secret)),
                ValidateLifetime = true,
                ClockSkew = TimeSpan.FromSeconds(15)
            };

            var principal = new JwtSecurityTokenHandler().ValidateToken(token, parameters, out var validated);
            if (validated is not JwtSecurityToken jwt ||
                !jwt.Header.Alg.Equals(SecurityAlgorithms.HmacSha256, StringComparison.InvariantCultureIgnoreCase))
            {
                return false;
            }

            var purpose = principal.FindFirst("purpose")?.Value;
            var jti = principal.FindFirst(JwtRegisteredClaimNames.Jti)?.Value;
            if (purpose != "admin-security-alert" || string.IsNullOrWhiteSpace(jti))
            {
                return false;
            }

            if (!UsedAlertNonces.TryAdd(jti, jwt.ValidTo))
            {
                return false;
            }

            attemptedIdentifier = principal.FindFirst("identifier")?.Value ?? string.Empty;
            reason = principal.FindFirst("reason")?.Value ?? string.Empty;
            return true;
        }
        catch
        {
            return false;
        }
    }
}
