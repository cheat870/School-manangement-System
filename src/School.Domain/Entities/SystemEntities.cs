using School.Domain.Enums;

namespace School.Domain.Entities;

public class Announcement : BaseEntity
{
    public string TitleKhmer { get; set; } = string.Empty;
    public string TitleEnglish { get; set; } = string.Empty;
    public string ContentKhmer { get; set; } = string.Empty;
    public string ContentEnglish { get; set; } = string.Empty;
    public string TargetRole { get; set; } = "All"; // All, Teachers, Students, Parents
    public bool IsPinned { get; set; } = false;
    public DateTime PublishedAtUtc { get; set; } = DateTime.UtcNow;
    public long CreatedByUserId { get; set; }
    public User CreatedByUser { get; set; } = null!;
}

public class Notification : BaseEntity
{
    public long UserId { get; set; }
    public User User { get; set; } = null!;
    public string Title { get; set; } = string.Empty;
    public string Message { get; set; } = string.Empty;
    public bool IsRead { get; set; } = false;
    public string Type { get; set; } = "System"; // System, Grade, Attendance, Payment
    public string? LinkUrl { get; set; }
}

public class AuditLog : BaseEntity
{
    public long? ActorUserId { get; set; }
    public User? ActorUser { get; set; }
    public string ActorUsername { get; set; } = string.Empty;
    public string Action { get; set; } = string.Empty; // Create, Update, Delete, Login, Reverse
    public string EntityType { get; set; } = string.Empty; // Student, Invoice, Payment, Grade
    public string? EntityId { get; set; }
    public string? RequestId { get; set; }
    public string? Details { get; set; } // JSON or summary of changed values
    public string? IpAddress { get; set; }
}

public class SchoolSetting : BaseEntity
{
    public string SchoolNameKhmer { get; set; } = "វិទ្យាល័យគំរូ";
    public string SchoolNameEnglish { get; set; } = "Model High School";
    public string Address { get; set; } = "Phnom Penh, Cambodia";
    public string Phone { get; set; } = "+855 23 888 999";
    public string Email { get; set; } = "info@school.edu.kh";
    public string? Website { get; set; } = "https://school.edu.kh";
    public string? LogoUrl { get; set; }
    public string Currency { get; set; } = "USD"; // USD, KHR
    public long? CurrentAcademicYearId { get; set; }
    public bool TelegramEnabled { get; set; } = true;
    public string? TelegramBotToken { get; set; }
    public string? TelegramChatId { get; set; }
    public bool TelegramNotifyAuth { get; set; } = true;
    public bool TelegramNotifySubmissions { get; set; } = true;
    public bool TelegramNotifyRecords { get; set; } = true;
    public bool AdminTwoFactorEnabled { get; set; } = false;
    public string? AdminNotificationEmail { get; set; }
    public string? EmailWebhookUrl { get; set; }
    public string? EmailWebhookSecret { get; set; }
}

public class AdminOtpChallenge : BaseEntity
{
    public long UserId { get; set; }
    public string ChallengeToken { get; set; } = string.Empty;
    public string TargetEmail { get; set; } = string.Empty;
    public string CodeHash { get; set; } = string.Empty;
    public DateTime ExpiresAtUtc { get; set; }
    public DateTime LastSentAtUtc { get; set; } = DateTime.UtcNow;
    public int AttemptCount { get; set; } = 0;
    public bool IsUsed { get; set; } = false;
}
