using School.Domain.Enums;

namespace School.Application.DTOs;

public class StudentDto
{
    public long Id { get; set; }
    public string AdmissionNumber { get; set; } = string.Empty;
    public string KhmerName { get; set; } = string.Empty;
    public string? EnglishName { get; set; }
    public DateTime? DateOfBirth { get; set; }
    public Gender Gender { get; set; }
    public string GenderName => Gender.ToString();
    public string? Phone { get; set; }
    public string? Email { get; set; }
    public string? Address { get; set; }
    public string? GuardianName { get; set; }
    public string? GuardianPhone { get; set; }
    public string? GuardianRelationship { get; set; }
    public string? PhotoUrl { get; set; }
    public StudentStatus Status { get; set; }
    public string StatusName => Status.ToString();
    public string? CurrentClassName { get; set; }
    public string? CurrentGradeLevel { get; set; }
    public long? CurrentClassId { get; set; }
    public DateTime CreatedAtUtc { get; set; }
}

public class CreateStudentDto
{
    public string? AdmissionNumber { get; set; } // If empty, server auto-generates
    public string KhmerName { get; set; } = string.Empty;
    public string? EnglishName { get; set; }
    public DateTime? DateOfBirth { get; set; }
    public Gender Gender { get; set; } = Gender.Male;
    public string? Phone { get; set; }
    public string? Email { get; set; }
    public string? Address { get; set; }
    public string? GuardianName { get; set; }
    public string? GuardianPhone { get; set; }
    public string? GuardianRelationship { get; set; }
    public string? PhotoUrl { get; set; }
    public long? ClassId { get; set; } // Auto enroll into class if provided
}

public class UpdateStudentDto
{
    public string KhmerName { get; set; } = string.Empty;
    public string? EnglishName { get; set; }
    public DateTime? DateOfBirth { get; set; }
    public Gender Gender { get; set; }
    public string? Phone { get; set; }
    public string? Email { get; set; }
    public string? Address { get; set; }
    public string? GuardianName { get; set; }
    public string? GuardianPhone { get; set; }
    public string? GuardianRelationship { get; set; }
    public string? PhotoUrl { get; set; }
    public StudentStatus Status { get; set; }
    public long? ClassId { get; set; }
}

public class StudentFilterDto
{
    public string? Search { get; set; }
    public long? ClassId { get; set; }
    public StudentStatus? Status { get; set; }
    public Gender? Gender { get; set; }
    public int PageNumber { get; set; } = 1;
    public int PageSize { get; set; } = 100;
}

public class PhotoUploadDto
{
    public string PhotoUrl { get; set; } = string.Empty;
}

public class BulkStudentImportItemDto
{
    public string? AdmissionNumber { get; set; }
    public string KhmerName { get; set; } = string.Empty;
    public string? EnglishName { get; set; }
    public DateTime? DateOfBirth { get; set; }
    public Gender Gender { get; set; } = Gender.Male;
    public string? Phone { get; set; }
    public string? Email { get; set; }
    public string? Address { get; set; }
    public string? GuardianName { get; set; }
    public string? GuardianPhone { get; set; }
    public string? GuardianRelationship { get; set; }
    public long? ClassId { get; set; }
    public string? ClassName { get; set; }
}

public class BulkStudentImportRequestDto
{
    public long? DefaultClassId { get; set; }
    public List<BulkStudentImportItemDto> Students { get; set; } = new();
}

public class BulkStudentImportResultDto
{
    public int CreatedCount { get; set; }
    public int SkippedCount { get; set; }
    public List<string> Errors { get; set; } = new();
    public string SummaryMessage { get; set; } = string.Empty;
}
