using School.Domain.Enums;

namespace School.Application.DTOs;

public class AttendanceRecordDto
{
    public long Id { get; set; }
    public long StudentId { get; set; }
    public string StudentNameKhmer { get; set; } = string.Empty;
    public string? StudentNameEnglish { get; set; }
    public string AdmissionNumber { get; set; } = string.Empty;
    public long ClassId { get; set; }
    public string ClassName { get; set; } = string.Empty;
    public DateTime AttendanceDate { get; set; }
    public AttendanceStatus Status { get; set; }
    public string StatusName => Status.ToString();
    public string? Remarks { get; set; }
}

public class MarkAttendanceDto
{
    public long StudentId { get; set; }
    public long ClassId { get; set; }
    public DateTime AttendanceDate { get; set; }
    public AttendanceStatus Status { get; set; }
    public string? Remarks { get; set; }
}

public class BulkAttendanceItemDto
{
    public long StudentId { get; set; }
    public AttendanceStatus Status { get; set; } = AttendanceStatus.Present;
    public string? Remarks { get; set; }
}

public class BulkAttendanceDto
{
    public long ClassId { get; set; }
    public DateTime AttendanceDate { get; set; }
    public List<BulkAttendanceItemDto> Records { get; set; } = new();
    public bool SubmitToAdmin { get; set; } = false;
}

public class AttendanceSubmissionNotificationDto
{
    public long NotificationId { get; set; }
    public long ClassId { get; set; }
    public string ClassName { get; set; } = string.Empty;
    public string AttendanceDate { get; set; } = string.Empty;
    public string SubmittedByName { get; set; } = string.Empty;
    public int TotalStudents { get; set; }
    public int PresentCount { get; set; }
    public int LateCount { get; set; }
    public int AbsentCount { get; set; }
    public int ExcusedCount { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Message { get; set; } = string.Empty;
    public DateTime CreatedAtUtc { get; set; }
    public bool IsRead { get; set; }
}

public class AttendanceSubmissionStatusDto
{
    public long ClassId { get; set; }
    public string AttendanceDate { get; set; } = string.Empty;
    public bool IsSubmitted { get; set; }
    public bool IsAcknowledged { get; set; }
    public string SubmittedByName { get; set; } = string.Empty;
    public DateTime? SubmittedAtUtc { get; set; }
}

public class StudentAttendanceCountDto
{
    public long StudentId { get; set; }
    public int PresentCount { get; set; }
    public int LateCount { get; set; }
    public int AbsentCount { get; set; }
    public int ExcusedCount { get; set; }
    public int TotalCount => PresentCount + LateCount + AbsentCount + ExcusedCount;
}

public class AttendanceFilterDto
{
    public long? ClassId { get; set; }
    public long? StudentId { get; set; }
    public DateTime? FromDate { get; set; }
    public DateTime? ToDate { get; set; }
}

public class AttendanceSummaryDto
{
    public int TotalStudents { get; set; }
    public int PresentCount { get; set; }
    public int AbsentCount { get; set; }
    public int LateCount { get; set; }
    public int ExcusedCount { get; set; }
    public decimal AttendanceRatePercentage => TotalStudents > 0 ? Math.Round((decimal)PresentCount / TotalStudents * 100, 2) : 0;
}
