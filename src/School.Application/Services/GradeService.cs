using Microsoft.EntityFrameworkCore;
using School.Application.Common;
using School.Application.Common.Interfaces;
using School.Application.DTOs;
using School.Domain.Entities;
using School.Domain.Enums;

namespace School.Application.Services;

public class GradeService
{
    private readonly IApplicationDbContext _context;
    private readonly ICurrentUserService _currentUserService;
    private readonly IAuditService _auditService;

    public GradeService(
        IApplicationDbContext context,
        ICurrentUserService currentUserService,
        IAuditService auditService)
    {
        _context = context;
        _currentUserService = currentUserService;
        _auditService = auditService;
    }

    public async Task<ApiResponse<List<ExamDto>>> GetExamsAsync(long? classId = null, long? subjectId = null, CancellationToken cancellationToken = default)
    {
        var query = _context.Exams
            .Include(e => e.Class)
            .Include(e => e.Subject)
            .Include(e => e.AcademicYear)
            .Include(e => e.GradeRecords)
            .AsNoTracking();

        if (classId.HasValue) query = query.Where(e => e.ClassId == classId.Value);
        if (subjectId.HasValue) query = query.Where(e => e.SubjectId == subjectId.Value);

        var exams = await query.OrderByDescending(e => e.ExamDate).ToListAsync(cancellationToken);

        var dtos = exams.Select(e => new ExamDto
        {
            Id = e.Id,
            Name = e.Name,
            ClassId = e.ClassId,
            ClassName = e.Class.Name,
            SubjectId = e.SubjectId,
            SubjectName = e.Subject.KhmerName,
            AcademicYearId = e.AcademicYearId,
            AcademicYearName = e.AcademicYear.Name,
            ExamDate = e.ExamDate,
            MaximumScore = e.MaximumScore,
            WeightPercentage = e.WeightPercentage,
            GradedStudentCount = e.GradeRecords.Count,
            AverageScore = e.GradeRecords.Count > 0 ? Math.Round(e.GradeRecords.Average(g => g.Score), 2) : 0
        }).ToList();

        return ApiResponse<List<ExamDto>>.Ok(dtos);
    }

    public async Task<ApiResponse<ExamDto>> CreateExamAsync(CreateExamDto request, CancellationToken cancellationToken = default)
    {
        if (request.MaximumScore <= 0)
        {
            return ApiResponse<ExamDto>.Fail("VALIDATION_ERROR", "Maximum score must be greater than zero.");
        }

        var exam = new Exam
        {
            Name = request.Name.Trim(),
            ClassId = request.ClassId,
            SubjectId = request.SubjectId,
            AcademicYearId = request.AcademicYearId,
            TermId = request.TermId,
            ExamDate = request.ExamDate,
            MaximumScore = request.MaximumScore,
            WeightPercentage = request.WeightPercentage > 0 ? request.WeightPercentage : 100m,
            IsPublished = true
        };

        _context.Exams.Add(exam);
        await _context.SaveChangesAsync(cancellationToken);

        await _auditService.LogAsync("Create", "Exam", exam.Id.ToString(), $"Created exam {exam.Name}.", cancellationToken);

        var schoolClass = await _context.SchoolClasses.FindAsync(new object[] { exam.ClassId }, cancellationToken);
        var subject = await _context.Subjects.FindAsync(new object[] { exam.SubjectId }, cancellationToken);
        var year = await _context.AcademicYears.FindAsync(new object[] { (long)exam.AcademicYearId }, cancellationToken);

        return ApiResponse<ExamDto>.Ok(new ExamDto
        {
            Id = exam.Id,
            Name = exam.Name,
            ClassId = exam.ClassId,
            ClassName = schoolClass?.Name ?? "",
            SubjectId = exam.SubjectId,
            SubjectName = subject?.KhmerName ?? "",
            AcademicYearId = exam.AcademicYearId,
            AcademicYearName = year?.Name ?? "",
            ExamDate = exam.ExamDate,
            MaximumScore = exam.MaximumScore,
            WeightPercentage = exam.WeightPercentage,
            GradedStudentCount = 0,
            AverageScore = 0
        });
    }

    public async Task<ApiResponse<List<GradeRecordDto>>> GetGradesByExamAsync(long examId, CancellationToken cancellationToken = default)
    {
        var exam = await _context.Exams.FindAsync(new object[] { examId }, cancellationToken);
        if (exam == null)
        {
            return ApiResponse<List<GradeRecordDto>>.Fail("NOT_FOUND", "Exam not found.");
        }

        var records = await _context.GradeRecords
            .Include(g => g.Student)
            .Include(g => g.Exam)
            .Where(g => g.ExamId == examId)
            .OrderBy(g => g.Student.KhmerName)
            .ToListAsync(cancellationToken);

        var dtos = records.Select(g => new GradeRecordDto
        {
            Id = g.Id,
            ExamId = g.ExamId,
            ExamName = exam.Name,
            StudentId = g.StudentId,
            StudentNameKhmer = g.Student.KhmerName,
            StudentNameEnglish = g.Student.EnglishName,
            AdmissionNumber = g.Student.AdmissionNumber,
            Score = g.Score,
            MaximumScore = exam.MaximumScore,
            GradeLetter = CalculateGradeLetter(g.Score, exam.MaximumScore),
            Remarks = g.Remarks
        }).ToList();

        return ApiResponse<List<GradeRecordDto>>.Ok(dtos);
    }

    public async Task<ApiResponse<int>> BulkSaveGradesAsync(BulkSaveGradesDto request, CancellationToken cancellationToken = default)
    {
        var exam = await _context.Exams.FindAsync(new object[] { request.ExamId }, cancellationToken);
        if (exam == null)
        {
            return ApiResponse<int>.Fail("NOT_FOUND", "Exam not found.");
        }

        var studentIds = request.Grades.Select(g => g.StudentId).ToList();
        var existingGrades = await _context.GradeRecords
            .Where(g => g.ExamId == request.ExamId && studentIds.Contains(g.StudentId))
            .ToListAsync(cancellationToken);

        var existingMap = existingGrades.ToDictionary(g => g.StudentId);
        int affected = 0;

        foreach (var item in request.Grades)
        {
            // Validate score range
            if (item.Score < 0 || item.Score > exam.MaximumScore)
            {
                return ApiResponse<int>.Fail("VALIDATION_ERROR", $"Score {item.Score} is invalid. Must be between 0 and {exam.MaximumScore}.");
            }

            if (existingMap.TryGetValue(item.StudentId, out var existing))
            {
                existing.Score = item.Score;
                existing.Remarks = item.Remarks;
                existing.GradedByUserId = _currentUserService.UserId;
                existing.UpdatedAtUtc = DateTime.UtcNow;
                affected++;
            }
            else
            {
                var newRecord = new GradeRecord
                {
                    ExamId = request.ExamId,
                    StudentId = item.StudentId,
                    Score = item.Score,
                    Remarks = item.Remarks,
                    GradedByUserId = _currentUserService.UserId
                };
                _context.GradeRecords.Add(newRecord);
                affected++;
            }
        }

        await _context.SaveChangesAsync(cancellationToken);

        await _auditService.LogAsync("SaveGrades", "GradeRecord", exam.Id.ToString(), $"Recorded grades for {affected} students in exam {exam.Name}.", cancellationToken);

        return ApiResponse<int>.Ok(affected, $"Grades saved for {affected} students.");
    }

    public async Task<ApiResponse<StudentReportCardDto>> GetStudentReportCardAsync(long studentId, CancellationToken cancellationToken = default)
    {
        var student = await _context.Students
            .Include(s => s.Enrollments)
                .ThenInclude(e => e.Class)
            .Include(s => s.GradeRecords)
                .ThenInclude(g => g.Exam)
                    .ThenInclude(e => e.Subject)
            .Include(s => s.AttendanceRecords)
            .FirstOrDefaultAsync(s => s.Id == studentId, cancellationToken);

        if (student == null)
        {
            return ApiResponse<StudentReportCardDto>.Fail("NOT_FOUND", "Student not found.");
        }

        var activeEnrollment = student.Enrollments.FirstOrDefault(e => e.Status == EnrollmentStatus.Active);
        var className = activeEnrollment?.Class?.Name ?? "Unassigned";
        var gradeLevel = activeEnrollment?.Class?.GradeLevel;
        var classId = activeEnrollment?.ClassId;

        // Group grades by subject
        var subjectGrades = student.GradeRecords
            .GroupBy(g => g.Exam.SubjectId)
            .Select(group =>
            {
                var first = group.First();
                var avgScore = group.Average(x => x.Score);
                var avgMax = group.Average(x => x.Exam.MaximumScore);
                return new SubjectGradeSummaryDto
                {
                    ExamId = first.ExamId,
                    SubjectId = first.Exam.SubjectId,
                    SubjectCode = first.Exam.Subject.Code,
                    SubjectNameKhmer = first.Exam.Subject.KhmerName,
                    SubjectNameEnglish = first.Exam.Subject.EnglishName,
                    Score = Math.Round(avgScore, 2),
                    MaxScore = Math.Round(avgMax, 2),
                    GradeLetter = CalculateGradeLetter(avgScore, avgMax),
                    Remarks = group.FirstOrDefault(x => !string.IsNullOrEmpty(x.Remarks))?.Remarks ?? ""
                };
            }).ToList();

        var totalScore = subjectGrades.Sum(s => s.Score);
        var totalMax = subjectGrades.Sum(s => s.MaxScore);
        var averagePercentage = totalMax > 0 ? (totalScore / totalMax) * 100 : 0;

        // Compute real ClassRank among active classmates
        int classRank = 1;
        int totalStudentsInClass = 1;
        if (classId.HasValue)
        {
            var classmateScores = await _context.Enrollments
                .Where(e => e.ClassId == classId.Value && e.Status == EnrollmentStatus.Active)
                .Select(e => new
                {
                    e.StudentId,
                    Records = e.Student.GradeRecords.Select(gr => new
                    {
                        gr.Score,
                        gr.Exam.MaximumScore
                    }).ToList()
                })
                .ToListAsync(cancellationToken);

            totalStudentsInClass = Math.Max(1, classmateScores.Count);
            var averages = classmateScores.Select(c =>
            {
                var sTotal = c.Records.Sum(g => g.Score);
                var sMax = c.Records.Sum(g => g.MaximumScore);
                var avg = sMax > 0 ? (sTotal / sMax) * 100 : 0;
                return new { c.StudentId, Avg = avg };
            }).OrderByDescending(x => x.Avg).ToList();

            var rankIdx = averages.FindIndex(x => x.StudentId == student.Id);
            if (rankIdx >= 0) classRank = rankIdx + 1;
        }

        var reportCard = new StudentReportCardDto
        {
            StudentId = student.Id,
            AdmissionNumber = student.AdmissionNumber,
            StudentNameKhmer = student.KhmerName,
            StudentNameEnglish = student.EnglishName,
            ClassName = className,
            GradeLevel = gradeLevel,
            AcademicYear = "2025-2026",
            SubjectGrades = subjectGrades,
            TotalScore = totalScore,
            AverageScore = Math.Round(averagePercentage, 2),
            OverallGrade = CalculateGradeLetter(averagePercentage, 100m),
            ClassRank = classRank,
            TotalStudentsInClass = totalStudentsInClass,
            AttendancePresentDays = student.AttendanceRecords.Count(a => a.Status == AttendanceStatus.Present),
            AttendanceAbsentDays = student.AttendanceRecords.Count(a => a.Status == AttendanceStatus.Absent)
        };

        return ApiResponse<StudentReportCardDto>.Ok(reportCard);
    }

    public async Task<ApiResponse<StudentReportCardDto>> UpsertStudentScoresAsync(UpsertStudentScoresDto request, CancellationToken cancellationToken = default)
    {
        var student = await _context.Students
            .Include(s => s.Enrollments)
                .ThenInclude(e => e.Class)
            .FirstOrDefaultAsync(s => s.Id == request.StudentId, cancellationToken);

        if (student == null)
        {
            return ApiResponse<StudentReportCardDto>.Fail("NOT_FOUND", "Student not found.");
        }

        var activeEnrollment = student.Enrollments.FirstOrDefault(e => e.Status == EnrollmentStatus.Active);
        var schoolClass = activeEnrollment?.Class ?? await _context.SchoolClasses.FirstOrDefaultAsync(cancellationToken);
        if (schoolClass == null)
        {
            return ApiResponse<StudentReportCardDto>.Fail("VALIDATION_ERROR", "No active class found for student.");
        }

        var term = await _context.Terms.FirstOrDefaultAsync(t => t.IsCurrent, cancellationToken)
            ?? await _context.Terms.FirstOrDefaultAsync(cancellationToken);

        int updated = 0;
        foreach (var item in request.Scores)
        {
            if (item.Score < 0 || item.Score > 100)
            {
                return ApiResponse<StudentReportCardDto>.Fail("VALIDATION_ERROR", $"Score {item.Score} must be between 0 and 100.");
            }

            var exam = await _context.Exams.FirstOrDefaultAsync(
                e => e.ClassId == schoolClass.Id && e.SubjectId == item.SubjectId,
                cancellationToken);

            if (exam == null)
            {
                var subject = await _context.Subjects.FindAsync(new object[] { item.SubjectId }, cancellationToken);
                if (subject == null) continue;

                exam = new Exam
                {
                    Name = $"ប្រឡងឆមាសទី១: {subject.KhmerName} ({schoolClass.Name})",
                    ClassId = schoolClass.Id,
                    SubjectId = item.SubjectId,
                    AcademicYearId = schoolClass.AcademicYearId,
                    TermId = term?.Id,
                    ExamDate = DateTime.UtcNow,
                    MaximumScore = 100m,
                    WeightPercentage = 100m,
                    IsPublished = true
                };
                _context.Exams.Add(exam);
                await _context.SaveChangesAsync(cancellationToken);
            }

            var grade = await _context.GradeRecords
                .FirstOrDefaultAsync(g => g.ExamId == exam.Id && g.StudentId == student.Id, cancellationToken);

            if (grade != null)
            {
                grade.Score = item.Score;
                grade.Remarks = item.Remarks ?? grade.Remarks;
                grade.GradedByUserId = _currentUserService.UserId;
                grade.UpdatedAtUtc = DateTime.UtcNow;
            }
            else
            {
                _context.GradeRecords.Add(new GradeRecord
                {
                    ExamId = exam.Id,
                    StudentId = student.Id,
                    Score = item.Score,
                    Remarks = item.Remarks ?? $"និទ្ទេស {CalculateGradeLetter(item.Score, 100m)}",
                    GradedByUserId = _currentUserService.UserId
                });
            }
            updated++;
        }

        await _context.SaveChangesAsync(cancellationToken);
        await _auditService.LogAsync("UpsertScores", "GradeRecord", student.Id.ToString(), $"Saved {updated} subject score(s) for {student.KhmerName}.", cancellationToken);

        return await GetStudentReportCardAsync(student.Id, cancellationToken);
    }

    public static string CalculateGradeLetter(decimal score, decimal maxScore)
    {
        if (maxScore <= 0) return "F";
        var percentage = (score / maxScore) * 100m;
        return percentage switch
        {
            >= 90 => "A",
            >= 80 => "B",
            >= 70 => "C",
            >= 60 => "D",
            >= 50 => "E",
            _ => "F"
        };
    }
}
