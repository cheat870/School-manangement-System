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
        var targetDate = (date ?? DateTime.UtcNow).Date;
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

    public async Task<ApiResponse<int>> SaveBulkAttendanceAsync(BulkAttendanceDto request, CancellationToken cancellationToken = default)
    {
        var schoolClass = await _context.SchoolClasses.FindAsync(new object[] { request.ClassId }, cancellationToken);
        if (schoolClass == null)
        {
            return ApiResponse<int>.Fail("NOT_FOUND", "Class not found.");
        }

        var date = request.AttendanceDate.Date;
        var studentIds = request.Records.Select(r => r.StudentId).ToList();

        // Get existing records for this class and date
        var existingRecords = await _context.AttendanceRecords
            .Where(a => a.ClassId == request.ClassId && a.AttendanceDate.Date == date && studentIds.Contains(a.StudentId))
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

        await _context.SaveChangesAsync(cancellationToken);

        await _auditService.LogAsync(
            "BulkAttendance",
            "AttendanceRecord",
            request.ClassId.ToString(),
            $"Saved {affectedCount} attendance records for class {schoolClass.Name} on {date:yyyy-MM-dd}.",
            cancellationToken);

        return ApiResponse<int>.Ok(affectedCount, $"Saved attendance for {affectedCount} students.");
    }
}
