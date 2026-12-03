using School.Domain.Enums;

namespace School.Domain.Entities;

public class AcademicYear : BaseEntity
{
    public string Name { get; set; } = string.Empty; // e.g. "2025-2026"
    public DateTime StartDate { get; set; }
    public DateTime EndDate { get; set; }
    public bool IsActive { get; set; } = false;

    public ICollection<Term> Terms { get; set; } = new List<Term>();
    public ICollection<SchoolClass> Classes { get; set; } = new List<SchoolClass>();
    public ICollection<Enrollment> Enrollments { get; set; } = new List<Enrollment>();
}

public class Term : BaseEntity
{
    public long AcademicYearId { get; set; }
    public AcademicYear AcademicYear { get; set; } = null!;
    public string Name { get; set; } = string.Empty; // "Semester 1", "Semester 2"
    public DateTime StartDate { get; set; }
    public DateTime EndDate { get; set; }
    public bool IsCurrent { get; set; } = false;

    public ICollection<Exam> Exams { get; set; } = new List<Exam>();
}

public class GradeLevel : BaseEntity
{
    public string Name { get; set; } = string.Empty; // "Grade 10", "Grade 11", "Grade 12"
    public int OrderIndex { get; set; }
    public ICollection<SchoolClass> Classes { get; set; } = new List<SchoolClass>();
}

public class SchoolClass : BaseEntity
{
    public string Name { get; set; } = string.Empty; // e.g. "10A", "11B"
    public string GradeLevel { get; set; } = string.Empty;
    public long AcademicYearId { get; set; }
    public AcademicYear AcademicYear { get; set; } = null!;
    public long? HomeroomTeacherId { get; set; }
    public Teacher? HomeroomTeacher { get; set; }
    public string? RoomNumber { get; set; }
    public int Capacity { get; set; } = 40;

    public ICollection<Enrollment> Enrollments { get; set; } = new List<Enrollment>();
    public ICollection<ClassSubject> ClassSubjects { get; set; } = new List<ClassSubject>();
    public ICollection<AttendanceRecord> AttendanceRecords { get; set; } = new List<AttendanceRecord>();
    public ICollection<Exam> Exams { get; set; } = new List<Exam>();
    public ICollection<Timetable> Timetables { get; set; } = new List<Timetable>();
}

public class Subject : BaseEntity
{
    public string Code { get; set; } = string.Empty; // MATH, KHM, ENG
    public string KhmerName { get; set; } = string.Empty;
    public string? EnglishName { get; set; }
    public int CreditHours { get; set; } = 3;
    public bool IsActive { get; set; } = true;

    public ICollection<ClassSubject> ClassSubjects { get; set; } = new List<ClassSubject>();
    public ICollection<Exam> Exams { get; set; } = new List<Exam>();
}

public class ClassSubject : BaseEntity
{
    public long ClassId { get; set; }
    public SchoolClass Class { get; set; } = null!;
    public long SubjectId { get; set; }
    public Subject Subject { get; set; } = null!;
    public long? TeacherId { get; set; }
    public Teacher? Teacher { get; set; }
    public decimal? MaxScore { get; set; }
}

public class TeacherAssignment : BaseEntity
{
    public long TeacherId { get; set; }
    public Teacher Teacher { get; set; } = null!;
    public long ClassId { get; set; }
    public SchoolClass Class { get; set; } = null!;
    public long SubjectId { get; set; }
    public Subject Subject { get; set; } = null!;
    public long AcademicYearId { get; set; }
    public AcademicYear AcademicYear { get; set; } = null!;
}

public class Enrollment : BaseEntity
{
    public long StudentId { get; set; }
    public Student Student { get; set; } = null!;
    public long ClassId { get; set; }
    public SchoolClass Class { get; set; } = null!;
    public long AcademicYearId { get; set; }
    public AcademicYear AcademicYear { get; set; } = null!;
    public DateTime EnrolledAt { get; set; } = DateTime.UtcNow;
    public EnrollmentStatus Status { get; set; } = EnrollmentStatus.Active;
}

public class Timetable : BaseEntity
{
    public long ClassId { get; set; }
    public SchoolClass Class { get; set; } = null!;
    public long SubjectId { get; set; }
    public Subject Subject { get; set; } = null!;
    public long TeacherId { get; set; }
    public Teacher Teacher { get; set; } = null!;
    public DayOfWeek DayOfWeek { get; set; }
    public string StartTime { get; set; } = "08:00"; // "08:00"
    public string EndTime { get; set; } = "09:30";   // "09:30"
    public string? Room { get; set; }
}

public class StudentSubjectEnrollment : BaseEntity
{
    public long StudentId { get; set; }
    public Student Student { get; set; } = null!;
    public long SubjectId { get; set; }
    public Subject Subject { get; set; } = null!;
    public long AcademicYearId { get; set; }
    public AcademicYear AcademicYear { get; set; } = null!;
    public DateTime EnrolledAtUtc { get; set; } = DateTime.UtcNow;
    public bool IsActive { get; set; } = true;
}
