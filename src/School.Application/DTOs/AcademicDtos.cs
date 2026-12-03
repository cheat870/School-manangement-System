using School.Domain.Enums;

namespace School.Application.DTOs;

public class AcademicYearDto
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public DateTime StartDate { get; set; }
    public DateTime EndDate { get; set; }
    public bool IsActive { get; set; }
    public int ClassCount { get; set; }
    public int StudentCount { get; set; }
}

public class CreateAcademicYearDto
{
    public string Name { get; set; } = string.Empty;
    public DateTime StartDate { get; set; }
    public DateTime EndDate { get; set; }
    public bool IsActive { get; set; }
}

public class SchoolClassDto
{
    public long Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string GradeLevel { get; set; } = string.Empty;
    public long AcademicYearId { get; set; }
    public string AcademicYearName { get; set; } = string.Empty;
    public long? HomeroomTeacherId { get; set; }
    public string? HomeroomTeacherName { get; set; }
    public string? RoomNumber { get; set; }
    public int Capacity { get; set; }
    public int EnrolledStudentCount { get; set; }
}

public class CreateSchoolClassDto
{
    public string Name { get; set; } = string.Empty;
    public string GradeLevel { get; set; } = string.Empty;
    public long AcademicYearId { get; set; }
    public long? HomeroomTeacherId { get; set; }
    public string? RoomNumber { get; set; }
    public int Capacity { get; set; } = 40;
}

public class SubjectDto
{
    public long Id { get; set; }
    public string Code { get; set; } = string.Empty;
    public string KhmerName { get; set; } = string.Empty;
    public string? EnglishName { get; set; }
    public int CreditHours { get; set; }
    public bool IsActive { get; set; }
    public string? TeacherName { get; set; }
    public int EnrolledCount { get; set; }
}

public class CreateSubjectDto
{
    public string Code { get; set; } = string.Empty;
    public string KhmerName { get; set; } = string.Empty;
    public string? EnglishName { get; set; }
    public int CreditHours { get; set; } = 3;
    public bool IsActive { get; set; } = true;
}

public class StudentSubjectEnrollmentDto
{
    public long Id { get; set; }
    public long StudentId { get; set; }
    public long SubjectId { get; set; }
    public string Code { get; set; } = string.Empty;
    public string KhmerName { get; set; } = string.Empty;
    public string? EnglishName { get; set; }
    public int CreditHours { get; set; }
    public string? TeacherName { get; set; }
    public DateTime EnrolledAtUtc { get; set; }
}

public class EnrollSubjectDto
{
    public long SubjectId { get; set; }
}

public class EnrollmentDto
{
    public long Id { get; set; }
    public long StudentId { get; set; }
    public string StudentNameKhmer { get; set; } = string.Empty;
    public string? StudentNameEnglish { get; set; }
    public string AdmissionNumber { get; set; } = string.Empty;
    public long ClassId { get; set; }
    public string ClassName { get; set; } = string.Empty;
    public long AcademicYearId { get; set; }
    public DateTime EnrolledAt { get; set; }
    public EnrollmentStatus Status { get; set; }
    public string StatusName => Status.ToString();
}

public class CreateEnrollmentDto
{
    public long StudentId { get; set; }
    public long ClassId { get; set; }
    public long AcademicYearId { get; set; }
}

public class TimetableDto
{
    public long Id { get; set; }
    public long ClassId { get; set; }
    public string ClassName { get; set; } = string.Empty;
    public long SubjectId { get; set; }
    public string SubjectCode { get; set; } = string.Empty;
    public string SubjectName { get; set; } = string.Empty;
    public long TeacherId { get; set; }
    public string TeacherName { get; set; } = string.Empty;
    public string? TeacherPhotoUrl { get; set; }
    public DayOfWeek DayOfWeek { get; set; }
    public string DayName => DayOfWeek.ToString();
    public string StartTime { get; set; } = string.Empty;
    public string EndTime { get; set; } = string.Empty;
    public string? Room { get; set; }
}

public class CreateTimetableDto
{
    public long ClassId { get; set; }
    public long SubjectId { get; set; }
    public long TeacherId { get; set; }
    public DayOfWeek DayOfWeek { get; set; }
    public string StartTime { get; set; } = "08:00";
    public string EndTime { get; set; } = "09:30";
    public string? Room { get; set; }
}

public class PromoteStudentItemDto
{
    public long StudentId { get; set; }
    public string Action { get; set; } = "Promote"; // Promote | Repeat | Graduate
    public long? TargetClassId { get; set; }
}

public class BulkPromoteRequestDto
{
    public long SourceClassId { get; set; }
    public long? TargetAcademicYearId { get; set; }
    public List<PromoteStudentItemDto> Students { get; set; } = new();
}

public class BulkPromoteResultDto
{
    public int PromotedCount { get; set; }
    public int RepeatedCount { get; set; }
    public int GraduatedCount { get; set; }
    public int SkippedCount { get; set; }
    public string SummaryMessage { get; set; } = string.Empty;
}
