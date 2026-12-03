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

    public static string NormalizePeriod(string? period)
    {
        if (string.IsNullOrWhiteSpace(period)) return "sem1";
        return period.Trim().ToLowerInvariant();
    }

    public static string ExtractPeriodKey(string? examName)
    {
        if (string.IsNullOrWhiteSpace(examName)) return "sem1";
        const string prefix = "[PERIOD:";
        if (examName.StartsWith(prefix, StringComparison.OrdinalIgnoreCase))
        {
            var endIdx = examName.IndexOf(']');
            if (endIdx > prefix.Length)
            {
                return examName.Substring(prefix.Length, endIdx - prefix.Length).Trim().ToLowerInvariant();
            }
        }
        return "sem1";
    }

    public static bool MatchesPeriod(string? examName, string normalizedPeriod)
    {
        if (normalizedPeriod == "annual") return true;
        return string.Equals(ExtractPeriodKey(examName), normalizedPeriod, StringComparison.OrdinalIgnoreCase);
    }

    public static string GetPeriodDisplayKhmer(string period) => NormalizePeriod(period) switch
    {
        "sem1" => "ប្រឡងឆមាសទី១",
        "sem2" => "ប្រឡងឆមាសទី២",
        "annual" => "លទ្ធផលប្រចាំឆ្នាំ",
        "month-01" => "ប្រចាំខែមករា",
        "month-02" => "ប្រចាំខែកុម្ភៈ",
        "month-03" => "ប្រចាំខែមីនា",
        "month-04" => "ប្រចាំខែមេសា",
        "month-05" => "ប្រចាំខែឧសភា",
        "month-06" => "ប្រចាំខែមិថុនា",
        "month-07" => "ប្រចាំខែកក្កដា",
        "month-11" => "ប្រចាំខែវិច្ឆិកា",
        "month-12" => "ប្រចាំខែធ្នូ",
        _ => period
    };

    public async Task<ApiResponse<StudentReportCardDto>> GetStudentReportCardAsync(long studentId, string? period = null, CancellationToken cancellationToken = default)
    {
        var normalizedPeriod = NormalizePeriod(period);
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
        var activeClass = activeEnrollment?.Class;
        var className = activeClass?.Name ?? "Unassigned";
        var gradeLevel = activeClass?.GradeLevel;
        var classId = activeEnrollment?.ClassId;

        // Filter grades by period (sem1, sem2, month-XX, or annual across all periods)
        var periodRecords = student.GradeRecords
            .Where(g => MatchesPeriod(g.Exam.Name, normalizedPeriod))
            .ToList();

        // Group grades by subject using official MoEYS Grade 7-12 maximum scores
        var subjectGrades = periodRecords
            .GroupBy(g => g.Exam.SubjectId)
            .Select(group =>
            {
                var first = group.First();
                var explicitAnnual = normalizedPeriod == "annual"
                    ? group.Where(x => ExtractPeriodKey(x.Exam.Name) == "annual").ToList()
                    : new List<GradeRecord>();
                var avgScore = explicitAnnual.Any()
                    ? explicitAnnual.Average(x => x.Score)
                    : group.Average(x => x.Score);
                var officialMax = MoeysGradingRules.GetMaxScore(activeClass, first.Exam.Subject.Code);
                return new SubjectGradeSummaryDto
                {
                    ExamId = first.ExamId,
                    SubjectId = first.Exam.SubjectId,
                    SubjectCode = first.Exam.Subject.Code,
                    SubjectNameKhmer = first.Exam.Subject.KhmerName,
                    SubjectNameEnglish = first.Exam.Subject.EnglishName,
                    Score = Math.Round(avgScore, 2),
                    MaxScore = Math.Round(officialMax, 2),
                    GradeLetter = CalculateGradeLetter(avgScore, officialMax),
                    Remarks = group.FirstOrDefault(x => !string.IsNullOrEmpty(x.Remarks))?.Remarks ?? ""
                };
            }).ToList();

        var totalScore = subjectGrades.Sum(s => s.Score);
        var totalMax = subjectGrades.Sum(s => s.MaxScore);
        var averagePercentage = totalMax > 0 ? (totalScore / totalMax) * 100 : 0;

        // Compute real ClassRank among active classmates for the selected period using MoEYS subject weights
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
                        ExamName = gr.Exam.Name,
                        SubjectId = gr.Exam.SubjectId,
                        SubjectCode = gr.Exam.Subject.Code
                    }).ToList()
                })
                .ToListAsync(cancellationToken);

            totalStudentsInClass = Math.Max(1, classmateScores.Count);
            var averages = classmateScores.Select(c =>
            {
                var filtered = c.Records
                    .Where(r => MatchesPeriod(r.ExamName, normalizedPeriod))
                    .GroupBy(r => r.SubjectId)
                    .Select(grp =>
                    {
                        var explicitAnnual = normalizedPeriod == "annual"
                            ? grp.Where(x => ExtractPeriodKey(x.ExamName) == "annual").ToList()
                            : grp.Where(_ => false).ToList();
                        var score = explicitAnnual.Any() ? explicitAnnual.Average(x => x.Score) : grp.Average(x => x.Score);
                        var max = MoeysGradingRules.GetMaxScore(activeClass, grp.First().SubjectCode);
                        return new { Score = score, Max = max };
                    })
                    .ToList();
                var sTotal = filtered.Sum(g => g.Score);
                var sMax = filtered.Sum(g => g.Max);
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
            Period = normalizedPeriod,
            SubjectGrades = subjectGrades,
            TotalScore = totalScore,
            TotalMaxScore = totalMax,
            AverageScore = Math.Round(averagePercentage, 2),
            OverallGrade = CalculateGradeLetter(averagePercentage, 100m),
            GradingRuleLabel = MoeysGradingRules.GetGradingRuleLabel(activeClass),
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

        var schoolClass = student.Enrollments.FirstOrDefault(e => e.Status == EnrollmentStatus.Active)?.Class
            ?? await _context.SchoolClasses.FirstOrDefaultAsync(cancellationToken);
        if (schoolClass == null)
        {
            return ApiResponse<StudentReportCardDto>.Fail("VALIDATION_ERROR", "No active class found for student.");
        }

        var term = await _context.Terms.FirstOrDefaultAsync(t => t.IsCurrent, cancellationToken)
            ?? await _context.Terms.FirstOrDefaultAsync(cancellationToken);

        var subjectIds = request.Scores.Select(s => s.SubjectId).Distinct().ToList();
        var subjectsById = await _context.Subjects
            .Where(s => subjectIds.Contains(s.Id))
            .ToDictionaryAsync(s => s.Id, cancellationToken);

        int updated = 0;
        foreach (var item in request.Scores)
        {
            if (!subjectsById.TryGetValue(item.SubjectId, out var subj))
            {
                return ApiResponse<StudentReportCardDto>.Fail("NOT_FOUND", $"Subject {item.SubjectId} not found.");
            }
            var officialMax = MoeysGradingRules.GetMaxScore(schoolClass, subj.Code);
            if (item.Score < 0 || item.Score > officialMax)
            {
                return ApiResponse<StudentReportCardDto>.Fail("VALIDATION_ERROR", $"ពិន្ទុមុខវិជ្ជា {subj.KhmerName} ({item.Score}) ត្រូវតែនៅចន្លោះ 0 ដល់ {officialMax} តាមគោលការណ៍ក្រសួង។");
            }
            if (await UpsertSingleStudentSubjectGradeAsync(student.Id, schoolClass, term?.Id, item.SubjectId, item.Score, item.Remarks, "sem1", cancellationToken))
            {
                updated++;
            }
        }

        await _context.SaveChangesAsync(cancellationToken);
        await _auditService.LogAsync("UpsertScores", "GradeRecord", student.Id.ToString(), $"Saved {updated} subject score(s) for {student.KhmerName}.", cancellationToken);

        return await GetStudentReportCardAsync(student.Id, null, cancellationToken);
    }

    public async Task<ApiResponse<ClassScoreSheetDto>> GetClassScoreSheetAsync(long? classId = null, string? period = null, CancellationToken cancellationToken = default)
    {
        var normalizedPeriod = NormalizePeriod(period);
        var studentsQuery = _context.Students
            .AsNoTracking()
            .Include(s => s.Enrollments)
                .ThenInclude(e => e.Class)
            .Include(s => s.GradeRecords)
                .ThenInclude(g => g.Exam)
            .Where(s => s.Status == StudentStatus.Active);

        if (classId.HasValue)
        {
            studentsQuery = studentsQuery.Where(s => s.Enrollments.Any(e => e.ClassId == classId.Value && e.Status == EnrollmentStatus.Active));
        }

        var students = await studentsQuery.OrderBy(s => s.KhmerName).ToListAsync(cancellationToken);
        var allSubjects = await _context.Subjects.AsNoTracking().Where(s => s.IsActive).OrderBy(s => s.Code).ToListAsync(cancellationToken);
        var subjectsByCode = allSubjects.ToDictionary(s => s.Code, s => s);

        SchoolClass? targetClass = classId.HasValue
            ? await _context.SchoolClasses.FindAsync(new object[] { classId.Value }, cancellationToken)
            : null;

        // Collect all curriculum subject codes across target class (or across active students' classes)
        var orderedSubjectIds = new List<long>();
        void AddClassSubjects(SchoolClass? cls)
        {
            if (cls == null) return;
            foreach (var (code, _) in MoeysTimetableBuilder.GetMoeysQuotas(cls))
            {
                if (subjectsByCode.TryGetValue(code, out var subj) && !orderedSubjectIds.Contains(subj.Id))
                {
                    orderedSubjectIds.Add(subj.Id);
                }
            }
        }

        if (targetClass != null)
        {
            AddClassSubjects(targetClass);
        }
        else
        {
            var distinctClasses = students
                .Select(s => s.Enrollments.FirstOrDefault(e => e.Status == EnrollmentStatus.Active)?.Class)
                .Where(c => c != null)
                .DistinctBy(c => c!.Id)
                .ToList();
            foreach (var c in distinctClasses)
            {
                AddClassSubjects(c);
            }
        }

        // Only include extra graded subjects if viewing all classes and no curriculum subjects were resolved
        if (targetClass == null && !orderedSubjectIds.Any())
        {
            foreach (var st in students)
            {
                foreach (var g in st.GradeRecords)
                {
                    if (!orderedSubjectIds.Contains(g.Exam.SubjectId))
                    {
                        orderedSubjectIds.Add(g.Exam.SubjectId);
                    }
                }
            }
        }

        // Fallback if there are no students/classes selected yet
        if (!orderedSubjectIds.Any())
        {
            orderedSubjectIds.AddRange(allSubjects.Take(8).Select(s => s.Id));
        }

        var headerClass = targetClass ?? students
            .Select(st => st.Enrollments.FirstOrDefault(e => e.Status == EnrollmentStatus.Active)?.Class)
            .FirstOrDefault(c => c != null);
        var subjectLookup = allSubjects.ToDictionary(s => s.Id, s => s);
        var sheetSubjects = orderedSubjectIds
            .Where(id => subjectLookup.ContainsKey(id))
            .Select(id =>
            {
                var s = subjectLookup[id];
                return new ClassSheetSubjectDto
                {
                    SubjectId = s.Id,
                    Code = s.Code,
                    KhmerName = s.KhmerName,
                    EnglishName = s.EnglishName,
                    MaxScore = MoeysGradingRules.GetMaxScore(headerClass, s.Code)
                };
            })
            .ToList();

        var studentRows = students.Select(st =>
        {
            var activeEnroll = st.Enrollments.FirstOrDefault(e => e.Status == EnrollmentStatus.Active);
            var activeClass = activeEnroll?.Class;
            var scores = st.GradeRecords
                .Where(g => MatchesPeriod(g.Exam.Name, normalizedPeriod))
                .GroupBy(g => g.Exam.SubjectId)
                .ToDictionary(g => g.Key, g =>
                {
                    var explicitAnnual = normalizedPeriod == "annual"
                        ? g.Where(x => ExtractPeriodKey(x.Exam.Name) == "annual").ToList()
                        : new List<GradeRecord>();
                    var val = explicitAnnual.Any()
                        ? explicitAnnual.Average(x => x.Score)
                        : g.Average(x => x.Score);
                    return (decimal?)Math.Round(val, 2);
                });
            var maxScores = sheetSubjects.ToDictionary(
                ss => ss.SubjectId,
                ss => MoeysGradingRules.GetMaxScore(activeClass, ss.Code));

            return new ClassSheetStudentRowDto
            {
                StudentId = st.Id,
                AdmissionNumber = st.AdmissionNumber,
                KhmerName = st.KhmerName,
                EnglishName = st.EnglishName,
                ClassId = activeEnroll?.ClassId,
                ClassName = activeClass?.Name ?? "",
                GradeLevel = activeClass?.GradeLevel,
                Scores = scores,
                MaxScores = maxScores
            };
        }).ToList();

        return ApiResponse<ClassScoreSheetDto>.Ok(new ClassScoreSheetDto
        {
            ClassId = classId,
            ClassName = targetClass?.Name ?? "ទាំងអស់ (គ្រប់ថ្នាក់)",
            Period = normalizedPeriod,
            Subjects = sheetSubjects,
            Students = studentRows
        });
    }

    public async Task<ApiResponse<ClassScoreSheetDto>> SaveClassScoreSheetAsync(SaveClassScoreSheetDto request, CancellationToken cancellationToken = default)
    {
        if (request.Entries == null || request.Entries.Count == 0)
        {
            return ApiResponse<ClassScoreSheetDto>.Fail("VALIDATION_ERROR", "No score entries submitted.");
        }

        var term = await _context.Terms.FirstOrDefaultAsync(t => t.IsCurrent, cancellationToken)
            ?? await _context.Terms.FirstOrDefaultAsync(cancellationToken);
        var defaultClass = await _context.SchoolClasses.FirstOrDefaultAsync(cancellationToken);

        var studentIds = request.Entries.Select(e => e.StudentId).Distinct().ToList();
        var studentsById = await _context.Students
            .Include(s => s.Enrollments)
                .ThenInclude(e => e.Class)
            .Where(s => studentIds.Contains(s.Id))
            .ToDictionaryAsync(s => s.Id, cancellationToken);

        var subjectIds = request.Entries.Select(e => e.SubjectId).Distinct().ToList();
        var subjectsById = await _context.Subjects
            .Where(s => subjectIds.Contains(s.Id))
            .ToDictionaryAsync(s => s.Id, cancellationToken);

        foreach (var entry in request.Entries)
        {
            if (entry.Score.HasValue)
            {
                if (!subjectsById.TryGetValue(entry.SubjectId, out var subj))
                {
                    return ApiResponse<ClassScoreSheetDto>.Fail("NOT_FOUND", $"Subject {entry.SubjectId} not found.");
                }
                var schoolClass = studentsById.TryGetValue(entry.StudentId, out var st)
                    ? (st.Enrollments.FirstOrDefault(e => e.Status == EnrollmentStatus.Active)?.Class ?? defaultClass)
                    : defaultClass;
                var officialMax = MoeysGradingRules.GetMaxScore(schoolClass, subj.Code);
                if (entry.Score.Value < 0 || entry.Score.Value > officialMax)
                {
                    return ApiResponse<ClassScoreSheetDto>.Fail("VALIDATION_ERROR", $"ពិន្ទុមុខវិជ្ជា {subj.KhmerName} ({entry.Score.Value}) ត្រូវតែនៅចន្លោះ 0 ដល់ {officialMax} តាមគោលការណ៍ក្រសួង។");
                }
            }
        }

        var normalizedPeriod = NormalizePeriod(request.Period);
        int savedCount = 0;
        foreach (var entry in request.Entries)
        {
            if (!studentsById.TryGetValue(entry.StudentId, out var student)) continue;
            var schoolClass = student.Enrollments.FirstOrDefault(e => e.Status == EnrollmentStatus.Active)?.Class ?? defaultClass;
            if (schoolClass == null) continue;

            if (entry.Score.HasValue)
            {
                if (await UpsertSingleStudentSubjectGradeAsync(student.Id, schoolClass, term?.Id, entry.SubjectId, entry.Score.Value, entry.Remarks, normalizedPeriod, cancellationToken))
                {
                    savedCount++;
                }
            }
            else
            {
                var classExams = await _context.Exams
                    .Where(e => e.ClassId == schoolClass.Id && e.SubjectId == entry.SubjectId)
                    .ToListAsync(cancellationToken);
                var examIds = classExams
                    .Where(e => normalizedPeriod == "annual" || ExtractPeriodKey(e.Name) == normalizedPeriod)
                    .Select(e => e.Id)
                    .ToList();
                if (examIds.Any())
                {
                    var existingGrades = await _context.GradeRecords
                        .Where(g => g.StudentId == student.Id && examIds.Contains(g.ExamId))
                        .ToListAsync(cancellationToken);
                    if (existingGrades.Any())
                    {
                        _context.GradeRecords.RemoveRange(existingGrades);
                    }
                }
            }
        }

        await _context.SaveChangesAsync(cancellationToken);
        await _auditService.LogAsync("SaveClassScoreSheet", "GradeRecord", request.ClassId?.ToString() ?? "ALL", $"Saved {savedCount} score entry/entries ({normalizedPeriod}) via Class Matrix.", cancellationToken);

        return await GetClassScoreSheetAsync(request.ClassId, normalizedPeriod, cancellationToken);
    }

    private async Task<bool> UpsertSingleStudentSubjectGradeAsync(
        long studentId,
        SchoolClass schoolClass,
        long? termId,
        long subjectId,
        decimal score,
        string? remarks,
        string period = "sem1",
        CancellationToken cancellationToken = default)
    {
        var normalizedPeriod = NormalizePeriod(period);
        var subject = await _context.Subjects.FindAsync(new object[] { subjectId }, cancellationToken);
        if (subject == null) return false;

        var officialMax = MoeysGradingRules.GetMaxScore(schoolClass, subject.Code);
        var classSubjectExams = await _context.Exams
            .Where(e => e.ClassId == schoolClass.Id && e.SubjectId == subjectId)
            .ToListAsync(cancellationToken);
        var exam = classSubjectExams.FirstOrDefault(e => ExtractPeriodKey(e.Name) == normalizedPeriod);

        if (exam == null)
        {
            var periodTitle = GetPeriodDisplayKhmer(normalizedPeriod);
            exam = new Exam
            {
                Name = normalizedPeriod == "sem1"
                    ? $"ប្រឡងឆមាសទី១: {subject.KhmerName} ({schoolClass.Name})"
                    : $"[PERIOD:{normalizedPeriod}] {periodTitle}: {subject.KhmerName} ({schoolClass.Name})",
                ClassId = schoolClass.Id,
                SubjectId = subjectId,
                AcademicYearId = schoolClass.AcademicYearId,
                TermId = termId,
                ExamDate = DateTime.UtcNow,
                MaximumScore = officialMax,
                WeightPercentage = 100m,
                IsPublished = true
            };
            _context.Exams.Add(exam);
            await _context.SaveChangesAsync(cancellationToken);
        }
        else if (exam.MaximumScore != officialMax)
        {
            exam.MaximumScore = officialMax;
        }

        var grade = await _context.GradeRecords
            .FirstOrDefaultAsync(g => g.ExamId == exam.Id && g.StudentId == studentId, cancellationToken);

        if (grade != null)
        {
            grade.Score = score;
            if (remarks != null)
            {
                grade.Remarks = remarks;
            }
            else if (string.IsNullOrWhiteSpace(grade.Remarks) || grade.Remarks.StartsWith("និទ្ទេស "))
            {
                grade.Remarks = $"និទ្ទេស {CalculateGradeLetter(score, officialMax)}";
            }
            grade.GradedByUserId = _currentUserService.UserId;
            grade.UpdatedAtUtc = DateTime.UtcNow;
        }
        else
        {
            _context.GradeRecords.Add(new GradeRecord
            {
                ExamId = exam.Id,
                StudentId = studentId,
                Score = score,
                Remarks = remarks ?? $"និទ្ទេស {CalculateGradeLetter(score, officialMax)}",
                GradedByUserId = _currentUserService.UserId
            });
        }

        return true;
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
