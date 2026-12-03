using Microsoft.EntityFrameworkCore;
using School.Application.Common;
using School.Application.Common.Interfaces;
using School.Application.DTOs;
using School.Domain.Entities;
using School.Domain.Enums;

namespace School.Application.Services;

public class AttendanceService
{
    private readonly IApplicationDbContext _context;
    private readonly ICurrentUserService _currentUserService;
    private readonly IAuditService _auditService;

    public AttendanceService(
        IApplicationDbContext context,
        ICurrentUserService currentUserService,
        IAuditService auditService)
    {
        _context = context;
        _currentUserService = currentUserService;
        _auditService = auditService;
    }

    public async Task<ApiResponse<List<AttendanceRecordDto>>> GetAttendanceRecordsAsync(AttendanceFilterDto filter, CancellationToken cancellationToken = default)
    {
        var query = _context.AttendanceRecords
            .Include(a => a.Student)
            .Include(a => a.Class)
            .AsNoTracking();

        if (filter.ClassId.HasValue)
        {
            query = query.Where(a => a.ClassId == filter.ClassId.Value);
        }

        if (filter.StudentId.HasValue)
        {
            query = query.Where(a => a.StudentId == filter.StudentId.Value);
        }

        if (filter.FromDate.HasValue)
        {
            var from = filter.FromDate.Value.Date;
            query = query.Where(a => a.AttendanceDate >= from);
        }

        if (filter.ToDate.HasValue)
        {
            var to = filter.ToDate.Value.Date;
            query = query.Where(a => a.AttendanceDate <= to);
        }

        var records = await query
            .OrderByDescending(a => a.AttendanceDate)
            .ThenBy(a => a.Student.KhmerName)
            .ToListAsync(cancellationToken);

        var dtos = records.Select(a => new AttendanceRecordDto
        {
            Id = a.Id,
            StudentId = a.StudentId,
            StudentNameKhmer = a.Student.KhmerName,
            StudentNameEnglish = a.Student.EnglishName,
            AdmissionNumber = a.Student.AdmissionNumber,
            ClassId = a.ClassId,
            ClassName = a.Class.Name,
            AttendanceDate = a.AttendanceDate,
            Status = a.Status,
            Remarks = a.Remarks
        }).ToList();

        return ApiResponse<List<AttendanceRecordDto>>.Ok(dtos);
    }

    public async Task<ApiResponse<AttendanceSummaryDto>> GetAttendanceSummaryAsync(long? classId, DateTime? date, CancellationToken cancellationToken = default)
    {
        var targetDate = (date ?? DateTime.UtcNow.AddHours(7)).Date;
        var query = _context.AttendanceRecords.Where(a => a.AttendanceDate.Date == targetDate);

        if (classId.HasValue)
        {
            query = query.Where(a => a.ClassId == classId.Value);
        }

        var records = await query.ToListAsync(cancellationToken);

        var summary = new AttendanceSummaryDto
        {
            TotalStudents = records.Count,
            PresentCount = records.Count(r => r.Status == AttendanceStatus.Present),
            AbsentCount = records.Count(r => r.Status == AttendanceStatus.Absent),
            LateCount = records.Count(r => r.Status == AttendanceStatus.Late),
            ExcusedCount = records.Count(r => r.Status == AttendanceStatus.Excused)
        };

        return ApiResponse<AttendanceSummaryDto>.Ok(summary);
    }

    private const string AttendanceSubmissionType = "AttendanceSubmission";
    private const string SubmitterSeparator = " បានបញ្ជូនវត្តមានថ្នាក់ ";

    public async Task<ApiResponse<int>> SaveBulkAttendanceAsync(BulkAttendanceDto request, CancellationToken cancellationToken = default)
    {
        var schoolClass = await _context.SchoolClasses
            .Include(c => c.HomeroomTeacher)
            .FirstOrDefaultAsync(c => c.Id == request.ClassId, cancellationToken);
        if (schoolClass == null)
        {
            return ApiResponse<int>.Fail("NOT_FOUND", "Class not found.");
        }

        var date = request.AttendanceDate.Date;
        var nextDate = date.AddDays(1);
        var studentIds = request.Records.Select(r => r.StudentId).ToList();

        // Get existing records for this class and date
        var existingRecords = await _context.AttendanceRecords
            .Where(a => a.ClassId == request.ClassId && a.AttendanceDate >= date && a.AttendanceDate < nextDate && studentIds.Contains(a.StudentId))
            .ToListAsync(cancellationToken);

        var existingMap = existingRecords.ToDictionary(r => r.StudentId);
        int affectedCount = 0;

        foreach (var item in request.Records)
        {
            if (existingMap.TryGetValue(item.StudentId, out var existing))
            {
                existing.Status = item.Status;
                existing.Remarks = item.Remarks;
                existing.RecordedByUserId = _currentUserService.UserId;
                existing.UpdatedAtUtc = DateTime.UtcNow;
                affectedCount++;
            }
            else
            {
                var newRecord = new AttendanceRecord
                {
                    ClassId = request.ClassId,
                    StudentId = item.StudentId,
                    AttendanceDate = date,
                    Status = item.Status,
                    Remarks = item.Remarks,
                    RecordedByUserId = _currentUserService.UserId
                };
                _context.AttendanceRecords.Add(newRecord);
                affectedCount++;
            }
        }

        var shouldNotifyAdmin = request.SubmitToAdmin || _currentUserService.Role == UserRoleType.Teacher;
        if (shouldNotifyAdmin)
        {
            foreach (var item in request.Records)
            {
                _context.AttendanceSessionLogs.Add(new AttendanceSessionLog
                {
                    ClassId = request.ClassId,
                    StudentId = item.StudentId,
                    AttendanceDate = date,
                    Status = item.Status,
                    RecordedByUserId = _currentUserService.UserId
                });
            }
        }
        else if (studentIds.Count > 0)
        {
            var existingDayLogs = await _context.AttendanceSessionLogs
                .Where(l => l.ClassId == request.ClassId && l.AttendanceDate >= date && l.AttendanceDate < nextDate && studentIds.Contains(l.StudentId))
                .ToListAsync(cancellationToken);

            var latestLogByStudent = existingDayLogs
                .GroupBy(l => l.StudentId)
                .ToDictionary(g => g.Key, g => g.OrderByDescending(x => x.CreatedAtUtc).ThenByDescending(x => x.Id).First());

            foreach (var item in request.Records)
            {
                if (latestLogByStudent.TryGetValue(item.StudentId, out var latestLog))
                {
                    latestLog.Status = item.Status;
                    latestLog.RecordedByUserId = _currentUserService.UserId;
                    latestLog.UpdatedAtUtc = DateTime.UtcNow;
                }
                else
                {
                    _context.AttendanceSessionLogs.Add(new AttendanceSessionLog
                    {
                        ClassId = request.ClassId,
                        StudentId = item.StudentId,
                        AttendanceDate = date,
                        Status = item.Status,
                        RecordedByUserId = _currentUserService.UserId
                    });
                }
            }
        }

        await _context.SaveChangesAsync(cancellationToken);

        if (shouldNotifyAdmin)
        {
            var submitterName = await ResolveCurrentSubmitterNameAsync(schoolClass, cancellationToken);
            int total = request.Records.Count;
            int present = request.Records.Count(r => r.Status == AttendanceStatus.Present);
            int late = request.Records.Count(r => r.Status == AttendanceStatus.Late);
            int absent = request.Records.Count(r => r.Status == AttendanceStatus.Absent);
            int excused = request.Records.Count(r => r.Status == AttendanceStatus.Excused);
            int rate = total > 0 ? (int)Math.Round((double)present / total * 100) : 0;

            var linkTag = BuildSubmissionLinkTag(schoolClass.Id, date);
            var title = $"បញ្ជូនវត្តមាន៖ {schoolClass.Name} ({date:dd/MM/yyyy})";
            var message = $"{submitterName}{SubmitterSeparator}{schoolClass.Name} ថ្ងៃទី {date:dd/MM/yyyy} • សរុប {total} នាក់ (វត្តមាន {present}, យឺត {late}, អវត្តមាន {absent}, ច្បាប់ {excused}) • អត្រា {rate}%";

            var adminUserIds = await _context.Users.AsNoTracking()
                .Where(u => u.IsActive &&
                    (u.Role == UserRoleType.SuperAdmin || u.Role == UserRoleType.SchoolAdmin || u.Role == UserRoleType.Principal))
                .Select(u => u.Id)
                .ToListAsync(cancellationToken);

            var existingUnread = await _context.Notifications
                .Where(n => n.Type == AttendanceSubmissionType && !n.IsRead && n.LinkUrl == linkTag)
                .ToListAsync(cancellationToken);
            var existingAdminIds = existingUnread.Select(n => n.UserId).ToHashSet();

            var nowUtc = DateTime.UtcNow;
            foreach (var notif in existingUnread)
            {
                notif.Title = title;
                notif.Message = message;
                notif.UpdatedAtUtc = nowUtc;
            }

            foreach (var adminUserId in adminUserIds)
            {
                if (!existingAdminIds.Contains(adminUserId))
                {
                    _context.Notifications.Add(new Notification
                    {
                        UserId = adminUserId,
                        Title = title,
                        Message = message,
                        Type = AttendanceSubmissionType,
                        LinkUrl = linkTag,
                        IsRead = false
                    });
                }
            }

            await _context.SaveChangesAsync(cancellationToken);

            await _auditService.LogAsync(
                "SubmitAttendance",
                "AttendanceRecord",
                request.ClassId.ToString(),
                $"{submitterName} submitted {affectedCount} attendance records for class {schoolClass.Name} on {date:yyyy-MM-dd} to administrator.",
                cancellationToken);

            return ApiResponse<int>.Ok(affectedCount, $"Submitted attendance for {affectedCount} students to administrator.");
        }

        await _auditService.LogAsync(
            "BulkAttendance",
            "AttendanceRecord",
            request.ClassId.ToString(),
            $"Saved {affectedCount} attendance records for class {schoolClass.Name} on {date:yyyy-MM-dd}.",
            cancellationToken);

        return ApiResponse<int>.Ok(affectedCount, $"Saved attendance for {affectedCount} students.");
    }

    public async Task<ApiResponse<List<AttendanceSubmissionNotificationDto>>> GetSubmittedAttendanceNotificationsAsync(
        bool includeRead = false,
        CancellationToken cancellationToken = default)
    {
        var query = _context.Notifications.AsNoTracking()
            .Where(n => n.Type == AttendanceSubmissionType);

        if (!includeRead)
        {
            query = query.Where(n => !n.IsRead);
        }

        var rows = await query
            .OrderByDescending(n => n.CreatedAtUtc)
            .Take(200)
            .ToListAsync(cancellationToken);

        var distinct = rows
            .GroupBy(n => n.LinkUrl ?? n.Id.ToString())
            .Select(g => g.OrderByDescending(x => x.UpdatedAtUtc ?? x.CreatedAtUtc).First())
            .OrderByDescending(n => n.UpdatedAtUtc ?? n.CreatedAtUtc)
            .ToList();

        var parsedTags = distinct
            .Select(n => new { Notification = n, Parsed = ParseSubmissionLinkTag(n.LinkUrl) })
            .Where(x => x.Parsed.HasValue)
            .ToList();

        var classIds = parsedTags.Select(x => x.Parsed!.Value.ClassId).Distinct().ToList();
        var classMap = classIds.Count > 0
            ? await _context.SchoolClasses.AsNoTracking()
                .Where(c => classIds.Contains(c.Id))
                .ToDictionaryAsync(c => c.Id, cancellationToken)
            : new Dictionary<long, SchoolClass>();

        var result = new List<AttendanceSubmissionNotificationDto>();
        foreach (var item in parsedTags)
        {
            var (classId, attDate) = item.Parsed!.Value;
            var nextDate = attDate.AddDays(1);
            var sessionLogs = await _context.AttendanceSessionLogs.AsNoTracking()
                .Where(l => l.ClassId == classId && l.AttendanceDate >= attDate && l.AttendanceDate < nextDate)
                .ToListAsync(cancellationToken);

            var className = classMap.TryGetValue(classId, out var cls) ? cls.Name : $"Class #{classId}";

            int totalCount;
            int presentTotal;
            int lateTotal;
            int absentTotal;
            int excusedTotal;

            if (sessionLogs.Count > 0)
            {
                totalCount = sessionLogs.Count;
                presentTotal = sessionLogs.Count(r => r.Status == AttendanceStatus.Present);
                lateTotal = sessionLogs.Count(r => r.Status == AttendanceStatus.Late);
                absentTotal = sessionLogs.Count(r => r.Status == AttendanceStatus.Absent);
                excusedTotal = sessionLogs.Count(r => r.Status == AttendanceStatus.Excused);
            }
            else
            {
                var dayRecords = await _context.AttendanceRecords.AsNoTracking()
                    .Where(a => a.ClassId == classId && a.AttendanceDate >= attDate && a.AttendanceDate < nextDate)
                    .ToListAsync(cancellationToken);

                totalCount = dayRecords.Count;
                presentTotal = dayRecords.Count(r => r.Status == AttendanceStatus.Present);
                lateTotal = dayRecords.Count(r => r.Status == AttendanceStatus.Late);
                absentTotal = dayRecords.Count(r => r.Status == AttendanceStatus.Absent);
                excusedTotal = dayRecords.Count(r => r.Status == AttendanceStatus.Excused);
            }

            result.Add(new AttendanceSubmissionNotificationDto
            {
                NotificationId = item.Notification.Id,
                ClassId = classId,
                ClassName = className,
                AttendanceDate = attDate.ToString("yyyy-MM-dd"),
                SubmittedByName = ExtractSubmitterName(item.Notification.Message),
                TotalStudents = totalCount,
                PresentCount = presentTotal,
                LateCount = lateTotal,
                AbsentCount = absentTotal,
                ExcusedCount = excusedTotal,
                Title = item.Notification.Title,
                Message = item.Notification.Message,
                CreatedAtUtc = item.Notification.UpdatedAtUtc ?? item.Notification.CreatedAtUtc,
                IsRead = item.Notification.IsRead
            });
        }

        return ApiResponse<List<AttendanceSubmissionNotificationDto>>.Ok(result);
    }

    public async Task<ApiResponse<AttendanceSubmissionStatusDto>> GetSubmissionStatusAsync(
        long classId,
        DateTime date,
        CancellationToken cancellationToken = default)
    {
        var normalizedDate = date.Date;
        var linkTag = BuildSubmissionLinkTag(classId, normalizedDate);

        var notifications = await _context.Notifications.AsNoTracking()
            .Where(n => n.Type == AttendanceSubmissionType && n.LinkUrl == linkTag)
            .OrderByDescending(n => n.CreatedAtUtc)
            .ToListAsync(cancellationToken);

        if (notifications.Count == 0)
        {
            return ApiResponse<AttendanceSubmissionStatusDto>.Ok(new AttendanceSubmissionStatusDto
            {
                ClassId = classId,
                AttendanceDate = normalizedDate.ToString("yyyy-MM-dd"),
                IsSubmitted = false,
                IsAcknowledged = false
            });
        }

        var latest = notifications
            .OrderByDescending(n => n.UpdatedAtUtc ?? n.CreatedAtUtc)
            .First();

        return ApiResponse<AttendanceSubmissionStatusDto>.Ok(new AttendanceSubmissionStatusDto
        {
            ClassId = classId,
            AttendanceDate = normalizedDate.ToString("yyyy-MM-dd"),
            IsSubmitted = true,
            IsAcknowledged = !notifications.Any(n => !n.IsRead),
            SubmittedByName = ExtractSubmitterName(latest.Message),
            SubmittedAtUtc = latest.UpdatedAtUtc ?? latest.CreatedAtUtc
        });
    }

    public async Task<ApiResponse<bool>> DismissAttendanceSubmissionAsync(
        long notificationId,
        CancellationToken cancellationToken = default)
    {
        var target = await _context.Notifications
            .FirstOrDefaultAsync(n => n.Id == notificationId && n.Type == AttendanceSubmissionType, cancellationToken);
        if (target == null)
        {
            return ApiResponse<bool>.Fail("NOT_FOUND", "Attendance submission notification not found.");
        }

        var siblings = !string.IsNullOrEmpty(target.LinkUrl)
            ? await _context.Notifications
                .Where(n => n.Type == AttendanceSubmissionType && !n.IsRead && n.LinkUrl == target.LinkUrl)
                .ToListAsync(cancellationToken)
            : new List<Notification> { target };

        var nowUtc = DateTime.UtcNow;
        foreach (var item in siblings)
        {
            item.IsRead = true;
            item.UpdatedAtUtc = nowUtc;
        }

        await _context.SaveChangesAsync(cancellationToken);

        await _auditService.LogAsync(
            "AcknowledgeAttendance",
            "Notification",
            target.LinkUrl ?? target.Id.ToString(),
            $"Administrator acknowledged attendance submission ({target.Title}).",
            cancellationToken);

        return ApiResponse<bool>.Ok(true);
    }

    public async Task<ApiResponse<List<StudentAttendanceCountDto>>> GetStudentAttendanceCountsAsync(
        long classId,
        CancellationToken cancellationToken = default)
    {
        var sessionLogs = await _context.AttendanceSessionLogs.AsNoTracking()
            .Where(l => l.ClassId == classId)
            .Select(l => new { l.StudentId, l.AttendanceDate, l.Status })
            .ToListAsync(cancellationToken);

        var dailyRecords = await _context.AttendanceRecords.AsNoTracking()
            .Where(a => a.ClassId == classId)
            .Select(a => new { a.StudentId, a.AttendanceDate, a.Status })
            .ToListAsync(cancellationToken);

        var counts = new Dictionary<long, StudentAttendanceCountDto>();
        var coveredStudentDates = new HashSet<(long StudentId, DateTime Date)>();

        void Increment(long studentId, AttendanceStatus status)
        {
            if (!counts.TryGetValue(studentId, out var dto))
            {
                dto = new StudentAttendanceCountDto { StudentId = studentId };
                counts[studentId] = dto;
            }
            switch (status)
            {
                case AttendanceStatus.Present: dto.PresentCount++; break;
                case AttendanceStatus.Late: dto.LateCount++; break;
                case AttendanceStatus.Absent: dto.AbsentCount++; break;
                case AttendanceStatus.Excused: dto.ExcusedCount++; break;
            }
        }

        foreach (var log in sessionLogs)
        {
            coveredStudentDates.Add((log.StudentId, log.AttendanceDate.Date));
            Increment(log.StudentId, log.Status);
        }

        foreach (var rec in dailyRecords)
        {
            if (!coveredStudentDates.Contains((rec.StudentId, rec.AttendanceDate.Date)))
            {
                Increment(rec.StudentId, rec.Status);
            }
        }

        return ApiResponse<List<StudentAttendanceCountDto>>.Ok(counts.Values.ToList());
    }

    private async Task<string> ResolveCurrentSubmitterNameAsync(SchoolClass schoolClass, CancellationToken cancellationToken)
    {
        if (_currentUserService.UserId.HasValue)
        {
            var user = await _context.Users.AsNoTracking()
                .Include(u => u.Teacher)
                .FirstOrDefaultAsync(u => u.Id == _currentUserService.UserId.Value, cancellationToken);

            if (user != null)
            {
                if (!string.IsNullOrWhiteSpace(user.Teacher?.KhmerName))
                    return user.Teacher.KhmerName;
                if (!string.IsNullOrWhiteSpace(user.FullNameKhmer))
                    return user.FullNameKhmer;
                if (!string.IsNullOrWhiteSpace(user.FullNameEnglish))
                    return user.FullNameEnglish;
                if (!string.IsNullOrWhiteSpace(user.Username))
                    return user.Username;
            }
        }

        return !string.IsNullOrWhiteSpace(_currentUserService.Username)
            ? _currentUserService.Username!
            : (!string.IsNullOrWhiteSpace(schoolClass.HomeroomTeacher?.KhmerName) ? schoolClass.HomeroomTeacher.KhmerName : "លោកគ្រូ / អ្នកគ្រូ");
    }

    private static string BuildSubmissionLinkTag(long classId, DateTime date) =>
        $"attendance:{classId}:{date:yyyy-MM-dd}";

    private static (long ClassId, DateTime Date)? ParseSubmissionLinkTag(string? linkUrl)
    {
        if (string.IsNullOrWhiteSpace(linkUrl) || !linkUrl.StartsWith("attendance:", StringComparison.OrdinalIgnoreCase))
            return null;

        var parts = linkUrl.Split(':');
        if (parts.Length != 3 ||
            !long.TryParse(parts[1], out var classId) ||
            !DateTime.TryParseExact(parts[2], "yyyy-MM-dd", System.Globalization.CultureInfo.InvariantCulture, System.Globalization.DateTimeStyles.None, out var date))
        {
            return null;
        }

        return (classId, date.Date);
    }

    private static string ExtractSubmitterName(string message)
    {
        if (string.IsNullOrWhiteSpace(message)) return string.Empty;
        var idx = message.IndexOf(SubmitterSeparator, StringComparison.Ordinal);
        return idx > 0 ? message[..idx].Trim() : string.Empty;
    }
}
