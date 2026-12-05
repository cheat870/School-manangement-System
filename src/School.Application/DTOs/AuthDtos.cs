using School.Domain.Enums;

namespace School.Application.DTOs;

public class LoginRequestDto
{
    public string Username { get; set; } = string.Empty;
    public string Password { get; set; } = string.Empty;
    public string? LoginPortal { get; set; } // "Admin" | "Teacher"
}

public class LoginResponseDto
{
    public string AccessToken { get; set; } = string.Empty;
    public string RefreshToken { get; set; } = string.Empty;
    public DateTime ExpiresAtUtc { get; set; }
    public UserDto User { get; set; } = null!;
    public bool RequiresTwoFactor { get; set; }
    public string? ChallengeToken { get; set; }
    public string? MaskedEmail { get; set; }
}

public class VerifyAdminOtpRequestDto
{
    public string ChallengeToken { get; set; } = string.Empty;
    public string Code { get; set; } = string.Empty;
}

public class ResendAdminOtpRequestDto
{
    public string ChallengeToken { get; set; } = string.Empty;
}

public class RefreshTokenRequestDto
{
    public string AccessToken { get; set; } = string.Empty;
    public string RefreshToken { get; set; } = string.Empty;
}

public class UserDto
{
    public long Id { get; set; }
    public string Username { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string FullNameKhmer { get; set; } = string.Empty;
    public string FullNameEnglish { get; set; } = string.Empty;
    public string? Phone { get; set; }
    public UserRoleType Role { get; set; }
    public string RoleName => Role.ToString();
    public bool IsActive { get; set; }
    public long? StudentId { get; set; }
    public long? TeacherId { get; set; }
    public List<string> Permissions { get; set; } = new();
}

public class CreateUserDto
{
    public string Username { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string Password { get; set; } = string.Empty;
    public string FullNameKhmer { get; set; } = string.Empty;
    public string FullNameEnglish { get; set; } = string.Empty;
    public string? Phone { get; set; }
    public UserRoleType Role { get; set; }
    public long? StudentId { get; set; }
    public long? TeacherId { get; set; }
}

public class UpdateUserDto
{
    public string Email { get; set; } = string.Empty;
    public string FullNameKhmer { get; set; } = string.Empty;
    public string FullNameEnglish { get; set; } = string.Empty;
    public string? Phone { get; set; }
    public UserRoleType Role { get; set; }
    public bool IsActive { get; set; }
}

public class ChangePasswordDto
{
    public string CurrentPassword { get; set; } = string.Empty;
    public string NewPassword { get; set; } = string.Empty;
}

public class ForgotPasswordRequestDto
{
    public string Identifier { get; set; } = string.Empty; // Gmail, Username, EmployeeNumber, or Phone
    public string? Note { get; set; }
}
