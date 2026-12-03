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

        var scales = await LoadGradingScalesAsync(cancellationToken);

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
            GradeLetter = CalculateGradeLetter(g.Score, exam.MaximumScore, scales),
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

        var maxScoreOverrides = await LoadClassMaxScoreOverridesAsync(cancellationToken);
        var scales = await LoadGradingScalesAsync(cancellationToken);

        // Group grades by subject using configured class rules or official MoEYS Grade 7-12 maximum scores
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
                var officialMax = ResolveEffectiveMaxScore(activeClass, first.Exam.SubjectId, first.Exam.Subject.Code, maxScoreOverrides);
                return new SubjectGradeSummaryDto
                {
                    ExamId = first.ExamId,
                    SubjectId = first.Exam.SubjectId,
                    SubjectCode = first.Exam.Subject.Code,
                    SubjectNameKhmer = first.Exam.Subject.KhmerName,
                    SubjectNameEnglish = first.Exam.Subject.EnglishName,
                    Score = Math.Round(avgScore, 2),
                    MaxScore = Math.Round(officialMax, 2),
                    GradeLetter = CalculateGradeLetter(avgScore, officialMax, scales),
                    Remarks = group.FirstOrDefault(x => !string.IsNullOrEmpty(x.Remarks))?.Remarks ?? ""
                };
            }).ToList();

        var totalScore = subjectGrades.Sum(s => s.Score);
        var totalMax = subjectGrades.Sum(s => s.MaxScore);
        var averagePercentage = totalMax > 0 ? (totalScore / totalMax) * 100 : 0;

        // Compute real ClassRank among active classmates for the selected period using effective subject weights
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
                        var firstRec = grp.First();
                        var max = ResolveEffectiveMaxScore(activeClass, firstRec.SubjectId, firstRec.SubjectCode, maxScoreOverrides);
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
            OverallGrade = CalculateGradeLetter(averagePercentage, 100m, scales),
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

        var maxScoreOverrides = await LoadClassMaxScoreOverridesAsync(cancellationToken);
        var scales = await LoadGradingScalesAsync(cancellationToken);

        int updated = 0;
        foreach (var item in request.Scores)
        {
            if (!subjectsById.TryGetValue(item.SubjectId, out var subj))
            {
                return ApiResponse<StudentReportCardDto>.Fail("NOT_FOUND", $"Subject {item.SubjectId} not found.");
            }
            var officialMax = ResolveEffectiveMaxScore(schoolClass, subj.Id, subj.Code, maxScoreOverrides);
            if (item.Score < 0 || item.Score > officialMax)
            {
                return ApiResponse<StudentReportCardDto>.Fail("VALIDATION_ERROR", $"ពិន្ទុមុខវិជ្ជា {subj.KhmerName} ({item.Score}) ត្រូវតែនៅចន្លោះ 0 ដល់ {officialMax} តាមគោលការណ៍កំណត់។");
            }
            if (await UpsertSingleStudentSubjectGradeAsync(student.Id, schoolClass, term?.Id, item.SubjectId, item.Score, item.Remarks, "sem1", officialMax, scales, cancellationToken))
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
        var activeSubjectIds = allSubjects.Select(s => s.Id).ToHashSet();

        var customClassSubjectLinks = (await _context.ClassSubjects
            .AsNoTracking()
            .Where(cs => cs.MaxScore != null)
            .ToListAsync(cancellationToken))
            .Where(cs => cs.MaxScore!.Value > 0)
            .ToList();
        var maxScoreOverrides = customClassSubjectLinks.ToDictionary(cs => (cs.ClassId, cs.SubjectId), cs => cs.MaxScore!.Value);
        var extraSubjectIdsByClass = customClassSubjectLinks
            .Where(cs => activeSubjectIds.Contains(cs.SubjectId))
            .GroupBy(cs => cs.ClassId)
            .ToDictionary(g => g.Key, g => g.Select(x => x.SubjectId).ToList());

        SchoolClass? targetClass = classId.HasValue
            ? await _context.SchoolClasses.FindAsync(new object[] { classId.Value }, cancellationToken)
            : null;

        // Collect all curriculum subject codes across target class (plus any custom ClassSubject overrides)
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
            if (extraSubjectIdsByClass.TryGetValue(cls.Id, out var extraIds))
            {
                foreach (var sid in extraIds)
                {
                    if (!orderedSubjectIds.Contains(sid))
                    {
                        orderedSubjectIds.Add(sid);
                    }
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
                    MaxScore = ResolveEffectiveMaxScore(headerClass, s.Id, s.Code, maxScoreOverrides)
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
                ss => ResolveEffectiveMaxScore(activeClass, ss.SubjectId, ss.Code, maxScoreOverrides));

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

        var maxScoreOverrides = await LoadClassMaxScoreOverridesAsync(cancellationToken);
        var scales = await LoadGradingScalesAsync(cancellationToken);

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
                var officialMax = ResolveEffectiveMaxScore(schoolClass, subj.Id, subj.Code, maxScoreOverrides);
                if (entry.Score.Value < 0 || entry.Score.Value > officialMax)
                {
                    return ApiResponse<ClassScoreSheetDto>.Fail("VALIDATION_ERROR", $"ពិន្ទុមុខវិជ្ជា {subj.KhmerName} ({entry.Score.Value}) ត្រូវតែនៅចន្លោះ 0 ដល់ {officialMax} តាមគោលការណ៍កំណត់។");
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
                var subjCode = subjectsById.TryGetValue(entry.SubjectId, out var s) ? s.Code : string.Empty;
                var effectiveMax = ResolveEffectiveMaxScore(schoolClass, entry.SubjectId, subjCode, maxScoreOverrides);
                if (await UpsertSingleStudentSubjectGradeAsync(student.Id, schoolClass, term?.Id, entry.SubjectId, entry.Score.Value, entry.Remarks, normalizedPeriod, effectiveMax, scales, cancellationToken))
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

    public async Task<ApiResponse<List<ClassSubjectScoreRuleDto>>> GetClassSubjectScoreRulesAsync(long classId, CancellationToken cancellationToken = default)
    {
        var schoolClass = await _context.SchoolClasses.AsNoTracking().FirstOrDefaultAsync(c => c.Id == classId, cancellationToken);
        if (schoolClass == null)
        {
            return ApiResponse<List<ClassSubjectScoreRuleDto>>.Fail("NOT_FOUND", "Class not found.");
        }

        var allSubjects = await _context.Subjects.AsNoTracking().Where(s => s.IsActive).OrderBy(s => s.Code).ToListAsync(cancellationToken);
        var byCode = allSubjects.ToDictionary(s => s.Code, s => s);
        var byId = allSubjects.ToDictionary(s => s.Id, s => s);

        var classLinks = await _context.ClassSubjects
            .AsNoTracking()
            .Where(cs => cs.ClassId == classId)
            .ToDictionaryAsync(cs => cs.SubjectId, cancellationToken);

        var orderedIds = new List<long>();
        foreach (var (code, _) in MoeysTimetableBuilder.GetMoeysQuotas(schoolClass))
        {
            if (byCode.TryGetValue(code, out var subj) && !orderedIds.Contains(subj.Id))
            {
                orderedIds.Add(subj.Id);
            }
        }
        foreach (var sid in classLinks.Keys)
        {
            if (byId.ContainsKey(sid) && !orderedIds.Contains(sid))
            {
                orderedIds.Add(sid);
            }
        }

        var result = orderedIds.Select(sid =>
        {
            var subj = byId[sid];
            var defaultMax = MoeysGradingRules.GetMaxScore(schoolClass, subj.Code);
            classLinks.TryGetValue(sid, out var link);
            var effectiveMax = link?.MaxScore is > 0 ? link.MaxScore.Value : defaultMax;
            return new ClassSubjectScoreRuleDto
            {
                ClassId = classId,
                SubjectId = subj.Id,
                Code = subj.Code,
                KhmerName = subj.KhmerName,
                EnglishName = subj.EnglishName,
                CreditHours = subj.CreditHours,
                DefaultMoeysMaxScore = defaultMax,
                MaxScore = effectiveMax,
                IsCustomOverride = link?.MaxScore is > 0 && link.MaxScore.Value != defaultMax
            };
        }).ToList();

        return ApiResponse<List<ClassSubjectScoreRuleDto>>.Ok(result);
    }

    public async Task<ApiResponse<List<ClassSubjectScoreRuleDto>>> SaveClassSubjectScoreRulesAsync(
        long classId,
        SaveClassSubjectScoreRulesDto request,
        CancellationToken cancellationToken = default)
    {
        var schoolClass = await _context.SchoolClasses.FirstOrDefaultAsync(c => c.Id == classId, cancellationToken);
        if (schoolClass == null)
        {
            return ApiResponse<List<ClassSubjectScoreRuleDto>>.Fail("NOT_FOUND", "Class not found.");
        }

        if (request.Rules.Any(r => r.MaxScore.HasValue && (r.MaxScore.Value <= 0 || r.MaxScore.Value > 1000)))
        {
            return ApiResponse<List<ClassSubjectScoreRuleDto>>.Fail("VALIDATION_ERROR", "ពិន្ទុអតិបរមាត្រូវតែនៅចន្លោះពី 1 ដល់ 1000។");
        }

        var subjectsById = await _context.Subjects.ToDictionaryAsync(s => s.Id, cancellationToken);
        var existingLinks = await _context.ClassSubjects
            .Where(cs => cs.ClassId == classId)
            .ToDictionaryAsync(cs => cs.SubjectId, cancellationToken);

        var moeysCodes = MoeysTimetableBuilder.GetMoeysQuotas(schoolClass).Select(q => q.Code).ToHashSet();

        foreach (var rule in request.Rules)
        {
            if (!subjectsById.TryGetValue(rule.SubjectId, out var subj)) continue;
            var defaultMax = MoeysGradingRules.GetMaxScore(schoolClass, subj.Code);
            var isCurriculumSubject = moeysCodes.Contains(subj.Code);

            if (existingLinks.TryGetValue(rule.SubjectId, out var link))
            {
                if (!rule.MaxScore.HasValue || (isCurriculumSubject && rule.MaxScore.Value == defaultMax))
                {
                    link.MaxScore = null;
                }
                else
                {
                    link.MaxScore = Math.Round(rule.MaxScore.Value, 2);
                }
                link.UpdatedAtUtc = DateTime.UtcNow;
            }
            else if (rule.MaxScore.HasValue && (!isCurriculumSubject || rule.MaxScore.Value != defaultMax))
            {
                _context.ClassSubjects.Add(new ClassSubject
                {
                    ClassId = classId,
                    SubjectId = rule.SubjectId,
                    MaxScore = Math.Round(rule.MaxScore.Value, 2)
                });
            }

            // Keep existing class exams in sync with configured max score
            var effectiveMax = rule.MaxScore.HasValue && rule.MaxScore.Value > 0 ? Math.Round(rule.MaxScore.Value, 2) : defaultMax;
            var exams = await _context.Exams.Where(e => e.ClassId == classId && e.SubjectId == rule.SubjectId).ToListAsync(cancellationToken);
            foreach (var ex in exams)
            {
                ex.MaximumScore = effectiveMax;
            }
        }

        await _context.SaveChangesAsync(cancellationToken);
        await _auditService.LogAsync("UpdateSubjectRules", "ClassSubject", classId.ToString(), $"Updated subject max score rules for {schoolClass.Name}.", cancellationToken);
        return await GetClassSubjectScoreRulesAsync(classId, cancellationToken);
    }

    public async Task<ApiResponse<List<ClassSubjectScoreRuleDto>>> ResetClassSubjectScoreRulesAsync(long classId, CancellationToken cancellationToken = default)
    {
        var schoolClass = await _context.SchoolClasses.FirstOrDefaultAsync(c => c.Id == classId, cancellationToken);
        if (schoolClass == null)
        {
            return ApiResponse<List<ClassSubjectScoreRuleDto>>.Fail("NOT_FOUND", "Class not found.");
        }

        var links = await _context.ClassSubjects.Where(cs => cs.ClassId == classId && cs.MaxScore != null).ToListAsync(cancellationToken);
        foreach (var link in links)
        {
            link.MaxScore = null;
            link.UpdatedAtUtc = DateTime.UtcNow;
        }

        var exams = await _context.Exams.Include(e => e.Subject).Where(e => e.ClassId == classId).ToListAsync(cancellationToken);
        foreach (var ex in exams)
        {
            ex.MaximumScore = MoeysGradingRules.GetMaxScore(schoolClass, ex.Subject.Code);
        }

        await _context.SaveChangesAsync(cancellationToken);
        await _auditService.LogAsync("ResetSubjectRules", "ClassSubject", classId.ToString(), $"Reset subject max scores to MoEYS defaults for {schoolClass.Name}.", cancellationToken);
        return await GetClassSubjectScoreRulesAsync(classId, cancellationToken);
    }

    public async Task<ApiResponse<List<GradingScaleDto>>> GetGradingScalesAsync(CancellationToken cancellationToken = default)
    {
        var scales = (await _context.GradingScales.ToListAsync(cancellationToken))
            .OrderByDescending(g => g.MinScore)
            .ToList();
        if (scales.Count == 0)
        {
            scales = new List<GradingScale>
            {
                new() { GradeLetter = "A", MinScore = 90.00m, MaxScore = 100.00m, GradePoint = 4.00m, DescriptionKhmer = "និទ្ទេស ល្អប្រសើរ (A) - ពិន្ទុចាប់ពី ៩០% ឡើងទៅ", DescriptionEnglish = "Excellent" },
                new() { GradeLetter = "B", MinScore = 80.00m, MaxScore = 89.99m, GradePoint = 3.50m, DescriptionKhmer = "និទ្ទេស ល្អណាស់ (B) - ពិន្ទុចាប់ពី ៨០% ដល់ ៨៩%", DescriptionEnglish = "Very Good" },
                new() { GradeLetter = "C", MinScore = 70.00m, MaxScore = 79.99m, GradePoint = 3.00m, DescriptionKhmer = "និទ្ទេស ល្អ (C) - ពិន្ទុចាប់ពី ៧០% ដល់ ៧៩%", DescriptionEnglish = "Good" },
                new() { GradeLetter = "D", MinScore = 60.00m, MaxScore = 69.99m, GradePoint = 2.50m, DescriptionKhmer = "និទ្ទេស មធ្យម (D) - ពិន្ទុចាប់ពី ៦០% ដល់ ៦៩%", DescriptionEnglish = "Fair" },
                new() { GradeLetter = "E", MinScore = 50.00m, MaxScore = 59.99m, GradePoint = 2.00m, DescriptionKhmer = "និទ្ទេស ខ្សោយ (E) - ពិន្ទុចាប់ពី ៥០% ដល់ ៥៩%", DescriptionEnglish = "Poor" },
                new() { GradeLetter = "F", MinScore = 0.00m, MaxScore = 49.99m, GradePoint = 0.00m, DescriptionKhmer = "និទ្ទេស ធ្លាក់ (F) - ពិន្ទុក្រោម ៥០%", DescriptionEnglish = "Fail" }
            };
            _context.GradingScales.AddRange(scales);
            await _context.SaveChangesAsync(cancellationToken);
        }

        return ApiResponse<List<GradingScaleDto>>.Ok(scales.Select(s => new GradingScaleDto
        {
            Id = s.Id,
            GradeLetter = s.GradeLetter,
            MinScore = s.MinScore,
            MaxScore = s.MaxScore,
            GradePoint = s.GradePoint,
            DescriptionKhmer = s.DescriptionKhmer,
            DescriptionEnglish = s.DescriptionEnglish
        }).ToList());
    }

    public async Task<ApiResponse<List<GradingScaleDto>>> UpdateGradingScalesAsync(UpdateGradingScalesDto request, CancellationToken cancellationToken = default)
    {
        if (request.Scales == null || request.Scales.Count == 0)
        {
            return ApiResponse<List<GradingScaleDto>>.Fail("VALIDATION_ERROR", "សូមបញ្ចូលកម្រិតនិទ្ទេសយ៉ាងតិច ១ (At least one grading scale row is required).");
        }

        foreach (var s in request.Scales)
        {
            if (string.IsNullOrWhiteSpace(s.GradeLetter) || s.MinScore < 0 || s.MaxScore > 100 || s.MinScore > s.MaxScore)
            {
                return ApiResponse<List<GradingScaleDto>>.Fail("VALIDATION_ERROR", $"កម្រិតនិទ្ទេស {s.GradeLetter} មិនត្រឹមត្រូវទេ (0 ≤ Min ≤ Max ≤ 100)។");
            }
        }

        var existing = await _context.GradingScales.ToDictionaryAsync(g => g.Id, cancellationToken);
        foreach (var item in request.Scales)
        {
            if (item.Id > 0 && existing.TryGetValue(item.Id, out var row))
            {
                row.GradeLetter = item.GradeLetter.Trim().ToUpperInvariant();
                row.MinScore = item.MinScore;
                row.MaxScore = item.MaxScore;
                row.GradePoint = item.GradePoint;
                row.DescriptionKhmer = item.DescriptionKhmer.Trim();
                row.DescriptionEnglish = item.DescriptionEnglish.Trim();
                row.UpdatedAtUtc = DateTime.UtcNow;
            }
            else
            {
                _context.GradingScales.Add(new GradingScale
                {
                    GradeLetter = item.GradeLetter.Trim().ToUpperInvariant(),
                    MinScore = item.MinScore,
                    MaxScore = item.MaxScore,
                    GradePoint = item.GradePoint,
                    DescriptionKhmer = item.DescriptionKhmer.Trim(),
                    DescriptionEnglish = item.DescriptionEnglish.Trim()
                });
            }
        }

        await _context.SaveChangesAsync(cancellationToken);
        await _auditService.LogAsync("UpdateGradingScales", "GradingScale", "All", $"Updated {request.Scales.Count} grading scale rule(s).", cancellationToken);
        return await GetGradingScalesAsync(cancellationToken);
    }

    private async Task<Dictionary<(long ClassId, long SubjectId), decimal>> LoadClassMaxScoreOverridesAsync(CancellationToken cancellationToken)
    {
        var rows = await _context.ClassSubjects
            .AsNoTracking()
            .Where(cs => cs.MaxScore != null)
            .ToListAsync(cancellationToken);
        return rows
            .Where(cs => cs.MaxScore!.Value > 0)
            .ToDictionary(cs => (cs.ClassId, cs.SubjectId), cs => cs.MaxScore!.Value);
    }

    private async Task<List<GradingScale>> LoadGradingScalesAsync(CancellationToken cancellationToken)
    {
        var scales = await _context.GradingScales
            .AsNoTracking()
            .ToListAsync(cancellationToken);
        return scales.OrderByDescending(g => g.MinScore).ToList();
    }

    private static decimal ResolveEffectiveMaxScore(
        SchoolClass? cls,
        long subjectId,
        string subjectCode,
        IReadOnlyDictionary<(long ClassId, long SubjectId), decimal> overrides)
    {
        if (cls != null && overrides.TryGetValue((cls.Id, subjectId), out var customMax) && customMax > 0)
        {
            return customMax;
        }
        return MoeysGradingRules.GetMaxScore(cls, subjectCode);
    }

    private async Task<bool> UpsertSingleStudentSubjectGradeAsync(
        long studentId,
        SchoolClass schoolClass,
        long? termId,
        long subjectId,
        decimal score,
        string? remarks,
        string period = "sem1",
        decimal? resolvedMaxScore = null,
        IReadOnlyList<GradingScale>? scales = null,
        CancellationToken cancellationToken = default)
    {
        var normalizedPeriod = NormalizePeriod(period);
        var subject = await _context.Subjects.FindAsync(new object[] { subjectId }, cancellationToken);
        if (subject == null) return false;

        var officialMax = resolvedMaxScore ?? MoeysGradingRules.GetMaxScore(schoolClass, subject.Code);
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
                grade.Remarks = $"និទ្ទេស {CalculateGradeLetter(score, officialMax, scales)}";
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
                Remarks = remarks ?? $"និទ្ទេស {CalculateGradeLetter(score, officialMax, scales)}",
                GradedByUserId = _currentUserService.UserId
            });
        }

        return true;
    }

    public static string CalculateGradeLetter(decimal score, decimal maxScore, IReadOnlyList<GradingScale>? scales = null)
    {
        if (maxScore <= 0) return "F";
        var percentage = Math.Round((score / maxScore) * 100m, 2);
        if (scales != null && scales.Count > 0)
        {
            foreach (var scale in scales)
            {
                if (percentage >= scale.MinScore)
                {
                    return scale.GradeLetter;
                }
            }
            return scales[^1].GradeLetter;
        }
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
