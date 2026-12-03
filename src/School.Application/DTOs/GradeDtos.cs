namespace School.Application.DTOs;

public class ExamDto
{
    public long Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public long ClassId { get; set; }
    public string ClassName { get; set; } = string.Empty;
    public long SubjectId { get; set; }
    public string SubjectName { get; set; } = string.Empty;
    public long AcademicYearId { get; set; }
    public string AcademicYearName { get; set; } = string.Empty;
    public DateTime ExamDate { get; set; }
    public decimal MaximumScore { get; set; }
    public decimal WeightPercentage { get; set; }
    public int GradedStudentCount { get; set; }
    public decimal AverageScore { get; set; }
}

public class CreateExamDto
{
    public string Name { get; set; } = string.Empty;
    public long ClassId { get; set; }
    public long SubjectId { get; set; }
    public long AcademicYearId { get; set; }
    public long? TermId { get; set; }
    public DateTime ExamDate { get; set; }
    public decimal MaximumScore { get; set; } = 100.00m;
    public decimal WeightPercentage { get; set; } = 100.00m;
}

public class GradeRecordDto
{
    public long Id { get; set; }
    public long ExamId { get; set; }
    public string ExamName { get; set; } = string.Empty;
    public long StudentId { get; set; }
    public string StudentNameKhmer { get; set; } = string.Empty;
    public string? StudentNameEnglish { get; set; }
    public string AdmissionNumber { get; set; } = string.Empty;
    public decimal Score { get; set; }
    public decimal MaximumScore { get; set; }
    public decimal Percentage => MaximumScore > 0 ? Math.Round(Score / MaximumScore * 100, 2) : 0;
    public string GradeLetter { get; set; } = string.Empty;
    public string? Remarks { get; set; }
}

public class SaveGradeItemDto
{
    public long StudentId { get; set; }
    public decimal Score { get; set; }
    public string? Remarks { get; set; }
}

public class BulkSaveGradesDto
{
    public long ExamId { get; set; }
    public List<SaveGradeItemDto> Grades { get; set; } = new();
}

public class SubjectGradeSummaryDto
{
    public long ExamId { get; set; }
    public long SubjectId { get; set; }
    public string SubjectCode { get; set; } = string.Empty;
    public string SubjectNameKhmer { get; set; } = string.Empty;
    public string? SubjectNameEnglish { get; set; }
    public decimal Score { get; set; }
    public decimal MaxScore { get; set; }
    public string GradeLetter { get; set; } = string.Empty;
    public string Remarks { get; set; } = string.Empty;
}

public class StudentReportCardDto
{
    public long StudentId { get; set; }
    public string AdmissionNumber { get; set; } = string.Empty;
    public string StudentNameKhmer { get; set; } = string.Empty;
    public string? StudentNameEnglish { get; set; }
    public string ClassName { get; set; } = string.Empty;
    public string? GradeLevel { get; set; }
    public string AcademicYear { get; set; } = string.Empty;
    public string Period { get; set; } = "sem1";
    public List<SubjectGradeSummaryDto> SubjectGrades { get; set; } = new();
    public decimal TotalScore { get; set; }
    public decimal TotalMaxScore { get; set; }
    public string GradingRuleLabel { get; set; } = string.Empty;
    public decimal AverageScore { get; set; }
    public string OverallGrade { get; set; } = string.Empty;
    public int ClassRank { get; set; }
    public int TotalStudentsInClass { get; set; }
    public int AttendancePresentDays { get; set; }
    public int AttendanceAbsentDays { get; set; }
}

public class UpsertStudentScoresDto
{
    public long StudentId { get; set; }
    public List<SubjectScoreInputDto> Scores { get; set; } = new();
}

public class SubjectScoreInputDto
{
    public long SubjectId { get; set; }
    public decimal Score { get; set; }
    public string? Remarks { get; set; }
}

public class ClassSheetSubjectDto
{
    public long SubjectId { get; set; }
    public string Code { get; set; } = string.Empty;
    public string KhmerName { get; set; } = string.Empty;
    public string? EnglishName { get; set; }
    public decimal MaxScore { get; set; } = 100m;
}

public class ClassSheetStudentRowDto
{
    public long StudentId { get; set; }
    public string AdmissionNumber { get; set; } = string.Empty;
    public string KhmerName { get; set; } = string.Empty;
    public string? EnglishName { get; set; }
    public long? ClassId { get; set; }
    public string ClassName { get; set; } = string.Empty;
    public string? GradeLevel { get; set; }
    public Dictionary<long, decimal?> Scores { get; set; } = new();
    public Dictionary<long, decimal> MaxScores { get; set; } = new();
}

public class ClassScoreSheetDto
{
    public long? ClassId { get; set; }
    public string ClassName { get; set; } = string.Empty;
    public string Period { get; set; } = "sem1";
    public List<ClassSheetSubjectDto> Subjects { get; set; } = new();
    public List<ClassSheetStudentRowDto> Students { get; set; } = new();
}

public class SaveClassSheetEntryDto
{
    public long StudentId { get; set; }
    public long SubjectId { get; set; }
    public decimal? Score { get; set; }
    public string? Remarks { get; set; }
}

public class SaveClassScoreSheetDto
{
    public long? ClassId { get; set; }
    public string? Period { get; set; }
    public List<SaveClassSheetEntryDto> Entries { get; set; } = new();
    public bool SubmitToAdmin { get; set; } = false;
}

public class GradeSubmissionNotificationDto
{
    public long NotificationId { get; set; }
    public long ClassId { get; set; }
    public string ClassName { get; set; } = string.Empty;
    public string Period { get; set; } = "sem1";
    public string PeriodLabel { get; set; } = string.Empty;
    public string SubmittedByName { get; set; } = string.Empty;
    public int ScoredStudentCount { get; set; }
    public int TotalStudentCount { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Message { get; set; } = string.Empty;
    public DateTime CreatedAtUtc { get; set; }
    public bool IsRead { get; set; }
}

public class GradeSubmissionStatusDto
{
    public long ClassId { get; set; }
    public string Period { get; set; } = "sem1";
    public bool IsSubmitted { get; set; }
    public string SubmittedByName { get; set; } = string.Empty;
    public DateTime? SubmittedAtUtc { get; set; }
}

public class ClassSubjectScoreRuleDto
{
    public long ClassId { get; set; }
    public long SubjectId { get; set; }
    public string Code { get; set; } = string.Empty;
    public string KhmerName { get; set; } = string.Empty;
    public string? EnglishName { get; set; }
    public int CreditHours { get; set; }
    public decimal DefaultMoeysMaxScore { get; set; }
    public decimal MaxScore { get; set; }
    public bool IsCustomOverride { get; set; }
}

public class ClassSubjectRuleInputDto
{
    public long SubjectId { get; set; }
    public decimal? MaxScore { get; set; }
}

public class SaveClassSubjectScoreRulesDto
{
    public List<ClassSubjectRuleInputDto> Rules { get; set; } = new();
}

public class GradingScaleDto
{
    public long Id { get; set; }
    public string GradeLetter { get; set; } = string.Empty;
    public decimal MinScore { get; set; }
    public decimal MaxScore { get; set; }
    public decimal GradePoint { get; set; }
    public string DescriptionKhmer { get; set; } = string.Empty;
    public string DescriptionEnglish { get; set; } = string.Empty;
}

public class UpdateGradingScalesDto
{
    public List<GradingScaleDto> Scales { get; set; } = new();
}
