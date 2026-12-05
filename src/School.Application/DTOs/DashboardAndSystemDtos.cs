namespace School.Application.DTOs;

public class AnnouncementDto
{
    public long Id { get; set; }
    public string TitleKhmer { get; set; } = string.Empty;
    public string TitleEnglish { get; set; } = string.Empty;
    public string ContentKhmer { get; set; } = string.Empty;
    public string ContentEnglish { get; set; } = string.Empty;
    public string TargetRole { get; set; } = "All";
    public bool IsPinned { get; set; }
    public DateTime PublishedAtUtc { get; set; }
    public string AuthorName { get; set; } = string.Empty;
}

public class CreateAnnouncementDto
{
    public string TitleKhmer { get; set; } = string.Empty;
    public string TitleEnglish { get; set; } = string.Empty;
    public string ContentKhmer { get; set; } = string.Empty;
    public string ContentEnglish { get; set; } = string.Empty;
    public string TargetRole { get; set; } = "All";
    public bool IsPinned { get; set; } = false;
}

public class NotificationDto
{
    public long Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Message { get; set; } = string.Empty;
    public bool IsRead { get; set; }
    public string Type { get; set; } = string.Empty;
    public string? LinkUrl { get; set; }
    public DateTime CreatedAtUtc { get; set; }
}

public class DashboardStatsDto
{
    public int TotalStudents { get; set; }
    public int TotalTeachers { get; set; }
    public int TotalClasses { get; set; }
    public int TotalSubjects { get; set; }
    public decimal TodayAttendanceRate { get; set; }
    public decimal TotalRevenue { get; set; }
    public decimal OutstandingTuition { get; set; }
    public decimal SchoolBudgetTotal { get; set; }
    public int ActiveAnnouncementsCount { get; set; }
    public List<MonthlyFinancialChartDto> RevenueChart { get; set; } = new();
    public List<AttendanceChartDto> AttendanceWeeklyChart { get; set; } = new();
    public List<GradeDistributionDto> GradeDistribution { get; set; } = new();
    public List<RecentActivityDto> RecentActivities { get; set; } = new();
}

public class GradeDistributionDto
{
    public string ClassName { get; set; } = string.Empty;
    public string GradeLevel { get; set; } = string.Empty;
    public int StudentCount { get; set; }
    public int Percent { get; set; }
}

public class MonthlyFinancialChartDto
{
    public string Month { get; set; } = string.Empty;
    public decimal Collected { get; set; }
    public decimal Invoiced { get; set; }
}

public class AttendanceChartDto
{
    public string Day { get; set; } = string.Empty;
    public int Present { get; set; }
    public int Absent { get; set; }
    public int Late { get; set; }
}

public class RecentActivityDto
{
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string TimeAgo { get; set; } = string.Empty;
    public string Type { get; set; } = string.Empty;
}

public class AuditLogDto
{
    public long Id { get; set; }
    public string? ActorUsername { get; set; }
    public string Action { get; set; } = string.Empty;
    public string EntityType { get; set; } = string.Empty;
    public string? EntityId { get; set; }
    public string? RequestId { get; set; }
    public string? Details { get; set; }
    public string? IpAddress { get; set; }
    public DateTime CreatedAtUtc { get; set; }
}

public class SchoolSettingDto
{
    public string SchoolNameKhmer { get; set; } = string.Empty;
    public string SchoolNameEnglish { get; set; } = string.Empty;
    public string Address { get; set; } = string.Empty;
    public string Phone { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string? Website { get; set; }
    public string? LogoUrl { get; set; }
    public string Currency { get; set; } = "USD";
    public long? CurrentAcademicYearId { get; set; }
    public string? CurrentAcademicYearName { get; set; }
}

public class UpdateSchoolSettingDto
{
    public string SchoolNameKhmer { get; set; } = string.Empty;
    public string SchoolNameEnglish { get; set; } = string.Empty;
    public string Address { get; set; } = string.Empty;
    public string Phone { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string? Website { get; set; }
    public string Currency { get; set; } = "USD";
    public long? CurrentAcademicYearId { get; set; }
}

public class TelegramSettingsDto
{
    public bool Enabled { get; set; }
    public bool HasBotToken { get; set; }
    public string? MaskedBotToken { get; set; }
    public string? ChatId { get; set; }
    public bool UsingEnvironmentToken { get; set; }
    public bool UsingEnvironmentChatId { get; set; }
    public bool NotifyAuth { get; set; } = true;
    public bool NotifySubmissions { get; set; } = true;
    public bool NotifyRecords { get; set; } = true;
    public string? LastError { get; set; }
    public DateTime? LastSentAtUtc { get; set; }
}

public class UpdateTelegramSettingsDto
{
    public bool Enabled { get; set; }
    public string? BotToken { get; set; }
    public bool ClearBotToken { get; set; }
    public string? ChatId { get; set; }
    public bool NotifyAuth { get; set; } = true;
    public bool NotifySubmissions { get; set; } = true;
    public bool NotifyRecords { get; set; } = true;
}

public class TelegramDetectChatsRequestDto
{
    public string? BotToken { get; set; }
}

public class TelegramDetectedChatDto
{
    public string ChatId { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string? Username { get; set; }
    public string Type { get; set; } = string.Empty;
    public string? LastMessage { get; set; }
}

public class TelegramDetectResultDto
{
    public string? BotUsername { get; set; }
    public string? BotName { get; set; }
    public List<TelegramDetectedChatDto> Chats { get; set; } = new();
}

public class TelegramTestRequestDto
{
    public string? BotToken { get; set; }
    public string? ChatId { get; set; }
}

public class AdminSecuritySettingsDto
{
    public bool AdminTwoFactorEnabled { get; set; }
    public string? AdminNotificationEmail { get; set; }
    public bool HasEmailWebhook { get; set; }
    public string? MaskedEmailWebhookUrl { get; set; }
    public bool HasEmailWebhookSecret { get; set; }
    public bool UsingEnvironmentWebhook { get; set; }
}

public class UpdateAdminSecuritySettingsDto
{
    public bool AdminTwoFactorEnabled { get; set; }
    public string? AdminNotificationEmail { get; set; }
    public string? EmailWebhookUrl { get; set; }
    public bool ClearEmailWebhook { get; set; }
    public string? EmailWebhookSecret { get; set; }
    public bool ClearEmailWebhookSecret { get; set; }
}

public class AdminSecurityTestEmailRequestDto
{
    public string? AdminNotificationEmail { get; set; }
    public string? EmailWebhookUrl { get; set; }
    public string? EmailWebhookSecret { get; set; }
}
