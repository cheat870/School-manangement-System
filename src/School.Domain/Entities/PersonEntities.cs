using School.Domain.Enums;

namespace School.Domain.Entities;

public class Student : BaseEntity
{
    public string AdmissionNumber { get; set; } = string.Empty;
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
    public StudentStatus Status { get; set; } = StudentStatus.Active;

    public ICollection<Enrollment> Enrollments { get; set; } = new List<Enrollment>();
    public ICollection<AttendanceRecord> AttendanceRecords { get; set; } = new List<AttendanceRecord>();
    public ICollection<GradeRecord> GradeRecords { get; set; } = new List<GradeRecord>();
    public ICollection<StudentInvoice> Invoices { get; set; } = new List<StudentInvoice>();
    public ICollection<Payment> Payments { get; set; } = new List<Payment>();
    public ICollection<StudentParent> StudentParents { get; set; } = new List<StudentParent>();
}

public class Parent : BaseEntity
{
    public string KhmerName { get; set; } = string.Empty;
    public string? EnglishName { get; set; }
    public string? Phone { get; set; }
    public string? Email { get; set; }
    public string? Address { get; set; }
    public string? Occupation { get; set; }
    public long? UserId { get; set; }
    public User? User { get; set; }

    public ICollection<StudentParent> StudentParents { get; set; } = new List<StudentParent>();
}

public class StudentParent
{
    public long StudentId { get; set; }
    public Student Student { get; set; } = null!;
    public long ParentId { get; set; }
    public Parent Parent { get; set; } = null!;
    public string Relationship { get; set; } = "Father"; // Father, Mother, Guardian
    public bool IsPrimaryContact { get; set; } = true;
}

public class Teacher : BaseEntity
{
    public string EmployeeNumber { get; set; } = string.Empty;
    public string KhmerName { get; set; } = string.Empty;
    public string? EnglishName { get; set; }
    public string? Email { get; set; }
    public string? Phone { get; set; }
    public string? Department { get; set; }
    public string? Specialization { get; set; }
    public TeacherStatus Status { get; set; } = TeacherStatus.Active;
    public DateTime? HireDate { get; set; }
    public string? PhotoUrl { get; set; }
    public long? UserId { get; set; }
    public User? User { get; set; }

    public ICollection<SchoolClass> HomeroomClasses { get; set; } = new List<SchoolClass>();
    public ICollection<TeacherAssignment> TeacherAssignments { get; set; } = new List<TeacherAssignment>();
    public ICollection<Timetable> Timetables { get; set; } = new List<Timetable>();
}

public class Staff : BaseEntity
{
    public string EmployeeNumber { get; set; } = string.Empty;
    public string KhmerName { get; set; } = string.Empty;
    public string? EnglishName { get; set; }
    public string? Email { get; set; }
    public string? Phone { get; set; }
    public string RoleTitle { get; set; } = string.Empty; // Registrar, Accountant, etc.
    public string? Department { get; set; }
    public bool IsActive { get; set; } = true;
}
