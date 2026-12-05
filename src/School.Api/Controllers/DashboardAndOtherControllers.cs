using System.Text;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using School.Application.Common;
using School.Application.Common.Interfaces;
using School.Application.DTOs;
using School.Application.Services;
using School.Domain.Entities;

namespace School.Api.Controllers;

[ApiController]
[Route("api/v1/dashboard")]
[Authorize]
public class DashboardController : ControllerBase
{
    private readonly DashboardService _dashboardService;

    public DashboardController(DashboardService dashboardService)
    {
        _dashboardService = dashboardService;
    }

    [HttpGet("stats")]
    public async Task<ActionResult<ApiResponse<DashboardStatsDto>>> GetStats(CancellationToken cancellationToken)
    {
        var result = await _dashboardService.GetDashboardStatsAsync(cancellationToken);
        return Ok(result);
    }
}

[ApiController]
[Route("api/v1/announcements")]
[Authorize]
public class AnnouncementsController : ControllerBase
{
    private readonly AnnouncementService _announcementService;

    public AnnouncementsController(AnnouncementService announcementService)
    {
        _announcementService = announcementService;
    }

    [HttpGet]
    public async Task<ActionResult<ApiResponse<List<AnnouncementDto>>>> GetAnnouncements(CancellationToken cancellationToken)
    {
        var result = await _announcementService.GetAnnouncementsAsync(cancellationToken);
        return Ok(result);
    }

    [HttpPost]
    [Authorize(Roles = "SuperAdmin,SchoolAdmin,Principal")]
    public async Task<ActionResult<ApiResponse<AnnouncementDto>>> CreateAnnouncement([FromBody] CreateAnnouncementDto request, CancellationToken cancellationToken)
    {
        var result = await _announcementService.CreateAnnouncementAsync(request, cancellationToken);
        return Ok(result);
    }

    [HttpDelete("{id:long}")]
    [Authorize(Roles = "SuperAdmin,SchoolAdmin,Principal")]
    public async Task<ActionResult<ApiResponse<bool>>> DeleteAnnouncement(long id, CancellationToken cancellationToken)
    {
        var result = await _announcementService.DeleteAnnouncementAsync(id, cancellationToken);
        if (!result.Success) return NotFound(result);
        return Ok(result);
    }
}

[ApiController]
[Route("api/v1/reports")]
[Authorize]
public class ReportsController : ControllerBase
{
    private readonly ReportService _reportService;

    public ReportsController(ReportService reportService)
    {
        _reportService = reportService;
    }

    [HttpGet("students/csv")]
    public async Task<IActionResult> DownloadStudentsCsv(CancellationToken cancellationToken)
    {
        var csv = await _reportService.GenerateStudentCsvAsync(cancellationToken);
        var bytes = Encoding.UTF8.GetPreamble().Concat(Encoding.UTF8.GetBytes(csv)).ToArray();
        return File(bytes, "text/csv", $"students_export_{DateTime.UtcNow.AddHours(7):yyyyMMdd}.csv");
    }

    [HttpGet("teachers/csv")]
    public async Task<IActionResult> DownloadTeachersCsv(CancellationToken cancellationToken)
    {
        var csv = await _reportService.GenerateTeachersCsvAsync(cancellationToken);
        var bytes = Encoding.UTF8.GetPreamble().Concat(Encoding.UTF8.GetBytes(csv)).ToArray();
        return File(bytes, "text/csv", $"teachers_export_{DateTime.UtcNow.AddHours(7):yyyyMMdd}.csv");
    }

    [HttpGet("finance/csv")]
    [Authorize(Roles = "SuperAdmin,SchoolAdmin,Accountant")]
    public async Task<IActionResult> DownloadFinanceCsv(CancellationToken cancellationToken)
    {
        var csv = await _reportService.GenerateFinancialCsvAsync(cancellationToken);
        var bytes = Encoding.UTF8.GetPreamble().Concat(Encoding.UTF8.GetBytes(csv)).ToArray();
        return File(bytes, "text/csv", $"finance_export_{DateTime.UtcNow.AddHours(7):yyyyMMdd}.csv");
    }

    [HttpGet("attendance/csv")]
    public async Task<IActionResult> DownloadAttendanceCsv([FromQuery] long? classId, [FromQuery] DateTime? date, CancellationToken cancellationToken)
    {
        var csv = await _reportService.GenerateAttendanceCsvAsync(classId, date, cancellationToken);
        var bytes = Encoding.UTF8.GetPreamble().Concat(Encoding.UTF8.GetBytes(csv)).ToArray();
        var fileName = classId.HasValue 
            ? $"class_{classId.Value}_attendance_{DateTime.UtcNow.AddHours(7):yyyyMMdd}.csv"
            : $"attendance_export_{DateTime.UtcNow.AddHours(7):yyyyMMdd}.csv";
        return File(bytes, "text/csv", fileName);
    }

    [HttpGet("grades/csv")]
    public async Task<IActionResult> DownloadGradesCsv([FromQuery] long? classId, [FromQuery] string? period, CancellationToken cancellationToken)
    {
        var csv = await _reportService.GenerateClassGradesCsvAsync(classId, period, cancellationToken);
        var bytes = Encoding.UTF8.GetPreamble().Concat(Encoding.UTF8.GetBytes(csv)).ToArray();
        var periodPart = string.IsNullOrWhiteSpace(period) ? "" : $"_{period}";
        var fileName = classId.HasValue 
            ? $"class_{classId.Value}{periodPart}_grades_{DateTime.UtcNow.AddHours(7):yyyyMMdd}.csv"
            : $"all_classes{periodPart}_grades_{DateTime.UtcNow.AddHours(7):yyyyMMdd}.csv";
        return File(bytes, "text/csv", fileName);
    }
}

[ApiController]
[Route("api/v1/users")]
[Authorize(Roles = "SuperAdmin,SchoolAdmin")]
public class UsersController : ControllerBase
{
    private readonly AuthService _authService;

    public UsersController(AuthService authService)
    {
        _authService = authService;
    }

    [HttpGet]
    public async Task<ActionResult<ApiResponse<PagedResult<UserDto>>>> GetUsers([FromQuery] int pageNumber = 1, [FromQuery] int pageSize = 10, CancellationToken cancellationToken = default)
    {
        var result = await _authService.GetUsersAsync(pageNumber, pageSize, cancellationToken);
        return Ok(result);
    }

    [HttpPost]
    public async Task<ActionResult<ApiResponse<UserDto>>> CreateUser([FromBody] CreateUserDto request, CancellationToken cancellationToken)
    {
        var result = await _authService.CreateUserAsync(request, cancellationToken);
        if (!result.Success) return BadRequest(result);
        return Ok(result);
    }
}

[ApiController]
[Route("api/v1/settings")]
[Authorize]
public class SettingsController : ControllerBase
{
    private readonly IApplicationDbContext _context;
    private readonly ITelegramNotificationService _telegramService;
    private readonly IEmailSenderService _emailSenderService;

    public SettingsController(
        IApplicationDbContext context,
        ITelegramNotificationService telegramService,
        IEmailSenderService emailSenderService)
    {
        _context = context;
        _telegramService = telegramService;
        _emailSenderService = emailSenderService;
    }

    [HttpGet]
    public async Task<ActionResult<ApiResponse<SchoolSettingDto>>> GetSettings(CancellationToken cancellationToken)
    {
        var setting = await _context.SchoolSettings.FirstOrDefaultAsync(cancellationToken);
        if (setting == null)
        {
            setting = new SchoolSetting();
            _context.SchoolSettings.Add(setting);
            await _context.SaveChangesAsync(cancellationToken);
        }

        return Ok(ApiResponse<SchoolSettingDto>.Ok(new SchoolSettingDto
        {
            SchoolNameKhmer = setting.SchoolNameKhmer,
            SchoolNameEnglish = setting.SchoolNameEnglish,
            Address = setting.Address,
            Phone = setting.Phone,
            Email = setting.Email,
            Website = setting.Website,
            LogoUrl = setting.LogoUrl,
            Currency = setting.Currency,
            CurrentAcademicYearId = setting.CurrentAcademicYearId
        }));
    }

    [HttpGet("telegram")]
    [Authorize(Roles = "SuperAdmin,SchoolAdmin,Principal")]
    public async Task<ActionResult<ApiResponse<TelegramSettingsDto>>> GetTelegramSettings(CancellationToken cancellationToken)
    {
        var settings = await _telegramService.GetSettingsAsync(cancellationToken);
        return Ok(ApiResponse<TelegramSettingsDto>.Ok(settings));
    }

    [HttpPut("telegram")]
    [Authorize(Roles = "SuperAdmin,SchoolAdmin,Principal")]
    public async Task<ActionResult<ApiResponse<TelegramSettingsDto>>> UpdateTelegramSettings(
        [FromBody] UpdateTelegramSettingsDto request,
        CancellationToken cancellationToken)
    {
        var result = await _telegramService.UpdateSettingsAsync(request, cancellationToken);
        return Ok(result);
    }

    [HttpPost("telegram/detect-chats")]
    [Authorize(Roles = "SuperAdmin,SchoolAdmin,Principal")]
    public async Task<ActionResult<ApiResponse<TelegramDetectResultDto>>> DetectTelegramChats(
        [FromBody] TelegramDetectChatsRequestDto? request,
        CancellationToken cancellationToken)
    {
        var result = await _telegramService.DetectChatsAsync(request?.BotToken, cancellationToken);
        if (!result.Success) return BadRequest(result);
        return Ok(result);
    }

    [HttpPost("telegram/test")]
    [Authorize(Roles = "SuperAdmin,SchoolAdmin,Principal")]
    public async Task<ActionResult<ApiResponse<bool>>> TestTelegramNotification(
        [FromBody] TelegramTestRequestDto? request,
        CancellationToken cancellationToken)
    {
        var result = await _telegramService.SendTestNotificationAsync(request?.BotToken, request?.ChatId, cancellationToken);
        if (!result.Success) return BadRequest(result);
        return Ok(result);
    }

    [HttpGet("admin-security")]
    [Authorize(Roles = "SuperAdmin,SchoolAdmin,Principal")]
    public async Task<ActionResult<ApiResponse<AdminSecuritySettingsDto>>> GetAdminSecuritySettings(CancellationToken cancellationToken)
    {
        var settings = await _emailSenderService.GetAdminSecuritySettingsAsync(cancellationToken);
        return Ok(ApiResponse<AdminSecuritySettingsDto>.Ok(settings));
    }

    [HttpPut("admin-security")]
    [Authorize(Roles = "SuperAdmin,SchoolAdmin,Principal")]
    public async Task<ActionResult<ApiResponse<AdminSecuritySettingsDto>>> UpdateAdminSecuritySettings(
        [FromBody] UpdateAdminSecuritySettingsDto request,
        CancellationToken cancellationToken)
    {
        var result = await _emailSenderService.UpdateAdminSecuritySettingsAsync(request, cancellationToken);
        if (!result.Success) return BadRequest(result);
        return Ok(result);
    }

    [HttpPost("admin-security/test-email")]
    [Authorize(Roles = "SuperAdmin,SchoolAdmin,Principal")]
    public async Task<ActionResult<ApiResponse<bool>>> TestAdminSecurityEmail(
        [FromBody] AdminSecurityTestEmailRequestDto? request,
        CancellationToken cancellationToken)
    {
        var result = await _emailSenderService.SendTestEmailAsync(request, cancellationToken);
        if (!result.Success) return BadRequest(result);
        return Ok(result);
    }

    [HttpGet("health")]
    [AllowAnonymous]
    public ActionResult<ApiResponse<object>> GetHealth()
    {
        return Ok(ApiResponse<object>.Ok(new
        {
            status = "Healthy",
            timestamp = DateTime.UtcNow,
            version = "1.0.0",
            system = "SchoolManagementSystem API"
        }));
    }
}
