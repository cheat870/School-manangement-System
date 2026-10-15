namespace School.Domain.Entities;

public class Exam : BaseEntity
{
    public string Name { get; set; } = string.Empty; // e.g. "Monthly Test 1", "Semester Final Exam"
    public long ClassId { get; set; }
    public SchoolClass Class { get; set; } = null!;
    public long SubjectId { get; set; }
    public Subject Subject { get; set; } = null!;
    public long AcademicYearId { get; set; }
    public AcademicYear AcademicYear { get; set; } = null!;
    public long? TermId { get; set; }
    public Term? Term { get; set; }
    public DateTime ExamDate { get; set; }
    public decimal MaximumScore { get; set; } = 100.00m;
    public decimal WeightPercentage { get; set; } = 100.00m;
    public bool IsPublished { get; set; } = true;

    public ICollection<GradeRecord> GradeRecords { get; set; } = new List<GradeRecord>();
}

public class GradeRecord : BaseEntity
{
    public long ExamId { get; set; }
    public Exam Exam { get; set; } = null!;
    public long StudentId { get; set; }
    public Student Student { get; set; } = null!;
    public decimal Score { get; set; }
    public string? Remarks { get; set; }
    public long? GradedByUserId { get; set; }
    public User? GradedByUser { get; set; }
}

public class GradingScale : BaseEntity
{
    public string GradeLetter { get; set; } = string.Empty; // A, B, C, D, E, F
    public decimal MinScore { get; set; }
    public decimal MaxScore { get; set; }
    public decimal GradePoint { get; set; } // 4.0, 3.0, etc.
    public string DescriptionKhmer { get; set; } = string.Empty; // ល្អប្រសើរ, ល្អណាស់, etc.
    public string DescriptionEnglish { get; set; } = string.Empty; // Excellent, Very Good, etc.
}
