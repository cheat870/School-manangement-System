using School.Domain.Enums;

namespace School.Application.DTOs;

public class TeacherDto
{
    public long Id { get; set; }
    public string EmployeeNumber { get; set; } = string.Empty;
    public string KhmerName { get; set; } = string.Empty;
    public string? EnglishName { get; set; }
    public string? Email { get; set; }
    public string? Phone { get; set; }
    public string? Department { get; set; }
    public string? Specialization { get; set; }
    public TeacherStatus Status { get; set; }
    public string StatusName => Status.ToString();
    public DateTime? HireDate { get; set; }
    public string? PhotoUrl { get; set; }
    public List<string> AssignedClasses { get; set; } = new();
    public List<string> AssignedSubjects { get; set; } = new();
    public int ActiveWorkloadHours { get; set; }
    public bool HasUserAccount { get; set; }
}

public class CreateTeacherDto
{
    public string? EmployeeNumber { get; set; }
    public string KhmerName { get; set; } = string.Empty;
    public string? EnglishName { get; set; }
    public string? Email { get; set; }
    public string? Password { get; set; }
    public string? Phone { get; set; }
    public string? Department { get; set; }
    public string? Specialization { get; set; }
    public DateTime? HireDate { get; set; }
    public string? PhotoUrl { get; set; }
}

public class UpdateTeacherDto
{
    public string KhmerName { get; set; } = string.Empty;
    public string? EnglishName { get; set; }
    public string? Email { get; set; }
    public string? Password { get; set; }
    public string? Phone { get; set; }
    public string? Department { get; set; }
    public string? Specialization { get; set; }
    public TeacherStatus Status { get; set; }
    public DateTime? HireDate { get; set; }
    public string? PhotoUrl { get; set; }
}
