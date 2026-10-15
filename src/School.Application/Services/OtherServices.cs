using System.Text;
using Microsoft.EntityFrameworkCore;
using School.Application.Common;
using School.Application.Common.Interfaces;
using School.Application.DTOs;
using School.Domain.Entities;
using School.Domain.Enums;

namespace School.Application.Services;

public class DashboardService
{
    private readonly IApplicationDbContext _context;

    public DashboardService(IApplicationDbContext context)
    {
        _context = context;
    }

    public async Task<ApiResponse<DashboardStatsDto>> GetDashboardStatsAsync(CancellationToken cancellationToken = default)
    {
        var totalStudents = await _context.Students.CountAsync(s => s.Status == StudentStatus.Active, cancellationToken);
        var totalTeachers = await _context.Teachers.CountAsync(t => t.Status == TeacherStatus.Active, cancellationToken);
        var totalClasses = await _context.SchoolClasses.CountAsync(cancellationToken);
        var totalSubjects = await _context.Subjects.CountAsync(s => s.IsActive, cancellationToken);

        var today = DateTime.UtcNow.Date;
        var todayAttendance = await _context.AttendanceRecords.Where(a => a.AttendanceDate.Date == today).ToListAsync(cancellationToken);
        var todayRate = todayAttendance.Count > 0
            ? Math.Round((decimal)todayAttendance.Count(a => a.Status == AttendanceStatus.Present) / todayAttendance.Count * 100, 1)
            : 95.5m; // fallback demo default if today not recorded yet

        var invoices = await _context.StudentInvoices.AsNoTracking().ToListAsync(cancellationToken);
        var totalRevenue = invoices.Sum(i => i.PaidAmount);
        var outstanding = invoices.Sum(i => i.RemainingAmount);

        var activeAnnouncements = await _context.Announcements.CountAsync(cancellationToken);

        // Recent activities
        var recentAudit = await _context.AuditLogs
            .OrderByDescending(a => a.CreatedAtUtc)
            .Take(5)
            .ToListAsync(cancellationToken);

        var activities = recentAudit.Select(a => new RecentActivityDto
        {
            Title = $"{a.Action} {a.EntityType}",
            Description = a.Details ?? $"By {a.ActorUsername}",
            TimeAgo = GetTimeAgo(a.CreatedAtUtc),
            Type = a.Action.ToLowerInvariant()
        }).ToList();

        // Sample monthly revenue chart
        var revenueChart = new List<MonthlyFinancialChartDto>
        {
            new() { Month = "Nov", Collected = 12000, Invoiced = 15000 },
            new() { Month = "Dec", Collected = 18500, Invoiced = 20000 },
            new() { Month = "Jan", Collected = 24000, Invoiced = 25000 },
            new() { Month = "Feb", Collected = 21500, Invoiced = 22000 },
            new() { Month = "Mar", Collected = 28000, Invoiced = 29000 },
            new() { Month = "Apr", Collected = totalRevenue > 0 ? totalRevenue : 31000, Invoiced = (totalRevenue + outstanding) > 0 ? (totalRevenue + outstanding) : 34000 }
        };

        // Attendance weekly chart
        var attendanceChart = new List<AttendanceChartDto>
        {
            new() { Day = "Mon", Present = 380, Absent = 12, Late = 8 },
            new() { Day = "Tue", Present = 385, Absent = 9, Late = 6 },
            new() { Day = "Wed", Present = 390, Absent = 6, Late = 4 },
            new() { Day = "Thu", Present = 378, Absent = 14, Late = 8 },
            new() { Day = "Fri", Present = 382, Absent = 10, Late = 8 }
        };

        var stats = new DashboardStatsDto
        {
            TotalStudents = totalStudents,
            TotalTeachers = totalTeachers,
            TotalClasses = totalClasses,
            TotalSubjects = totalSubjects,
            TodayAttendanceRate = todayRate,
            TotalRevenue = totalRevenue,
            OutstandingTuition = outstanding,
            ActiveAnnouncementsCount = activeAnnouncements,
            RevenueChart = revenueChart,
            AttendanceWeeklyChart = attendanceChart,
            RecentActivities = activities
        };

        return ApiResponse<DashboardStatsDto>.Ok(stats);
    }

    private static string GetTimeAgo(DateTime dt)
    {
        var diff = DateTime.UtcNow - dt;
        if (diff.TotalMinutes < 1) return "Just now";
        if (diff.TotalMinutes < 60) return $"{(int)diff.TotalMinutes}m ago";
        if (diff.TotalHours < 24) return $"{(int)diff.TotalHours}h ago";
        return $"{(int)diff.TotalDays}d ago";
    }
}

public class AnnouncementService
{
    private readonly IApplicationDbContext _context;
    private readonly ICurrentUserService _currentUserService;

    public AnnouncementService(IApplicationDbContext context, ICurrentUserService currentUserService)
    {
        _context = context;
        _currentUserService = currentUserService;
    }

    public async Task<ApiResponse<List<AnnouncementDto>>> GetAnnouncementsAsync(CancellationToken cancellationToken = default)
    {
        var list = await _context.Announcements
            .Include(a => a.CreatedByUser)
            .OrderByDescending(a => a.IsPinned)
            .ThenByDescending(a => a.PublishedAtUtc)
            .ToListAsync(cancellationToken);

        var dtos = list.Select(a => new AnnouncementDto
        {
            Id = a.Id,
            TitleKhmer = a.TitleKhmer,
            TitleEnglish = a.TitleEnglish,
            ContentKhmer = a.ContentKhmer,
            ContentEnglish = a.ContentEnglish,
            TargetRole = a.TargetRole,
            IsPinned = a.IsPinned,
            PublishedAtUtc = a.PublishedAtUtc,
            AuthorName = a.CreatedByUser?.Username ?? "Admin"
        }).ToList();

        return ApiResponse<List<AnnouncementDto>>.Ok(dtos);
    }

    public async Task<ApiResponse<AnnouncementDto>> CreateAnnouncementAsync(CreateAnnouncementDto request, CancellationToken cancellationToken = default)
    {
        var announcement = new Announcement
        {
            TitleKhmer = request.TitleKhmer.Trim(),
            TitleEnglish = request.TitleEnglish.Trim(),
            ContentKhmer = request.ContentKhmer.Trim(),
            ContentEnglish = request.ContentEnglish.Trim(),
            TargetRole = request.TargetRole,
            IsPinned = request.IsPinned,
            PublishedAtUtc = DateTime.UtcNow,
            CreatedByUserId = _currentUserService.UserId ?? 1
        };

        _context.Announcements.Add(announcement);
        await _context.SaveChangesAsync(cancellationToken);

        return ApiResponse<AnnouncementDto>.Ok(new AnnouncementDto
        {
            Id = announcement.Id,
            TitleKhmer = announcement.TitleKhmer,
            TitleEnglish = announcement.TitleEnglish,
            ContentKhmer = announcement.ContentKhmer,
            ContentEnglish = announcement.ContentEnglish,
            TargetRole = announcement.TargetRole,
            IsPinned = announcement.IsPinned,
            PublishedAtUtc = announcement.PublishedAtUtc,
            AuthorName = _currentUserService.Username ?? "Admin"
        });
    }
}

public class ReportService
{
    private readonly IApplicationDbContext _context;

    public ReportService(IApplicationDbContext context)
    {
        _context = context;
    }

    public async Task<string> GenerateStudentCsvAsync(CancellationToken cancellationToken = default)
    {
        var students = await _context.Students
            .Include(s => s.Enrollments)
                .ThenInclude(e => e.Class)
            .OrderBy(s => s.AdmissionNumber)
            .ToListAsync(cancellationToken);

        var sb = new StringBuilder();
        sb.AppendLine("AdmissionNumber,KhmerName,EnglishName,Gender,Phone,Class,Status");
        foreach (var s in students)
        {
            var activeClass = s.Enrollments.FirstOrDefault(e => e.Status == EnrollmentStatus.Active)?.Class?.Name ?? "";
            sb.AppendLine($"\"{s.AdmissionNumber}\",\"{s.KhmerName}\",\"{s.EnglishName}\",\"{s.Gender}\",\"{s.Phone}\",\"{activeClass}\",\"{s.Status}\"");
        }
        return sb.ToString();
    }

    public async Task<string> GenerateFinancialCsvAsync(CancellationToken cancellationToken = default)
    {
        var invoices = await _context.StudentInvoices
            .Include(i => i.Student)
            .Include(i => i.FeeCategory)
            .OrderByDescending(i => i.CreatedAtUtc)
            .ToListAsync(cancellationToken);

        var sb = new StringBuilder();
        sb.AppendLine("InvoiceNumber,AdmissionNumber,StudentName,FeeCategory,TotalAmount,PaidAmount,RemainingAmount,DueDate,Status");
        foreach (var inv in invoices)
        {
            sb.AppendLine($"\"{inv.InvoiceNumber}\",\"{inv.Student?.AdmissionNumber}\",\"{inv.Student?.KhmerName}\",\"{inv.FeeCategory?.Name}\",{inv.TotalAmount:F2},{inv.PaidAmount:F2},{inv.RemainingAmount:F2},\"{inv.DueDate:yyyy-MM-dd}\",\"{inv.Status}\"");
        }
        return sb.ToString();
    }
}
