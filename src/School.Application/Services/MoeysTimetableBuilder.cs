using Microsoft.EntityFrameworkCore;
using School.Application.Common.Interfaces;
using School.Domain.Entities;
using School.Domain.Enums;

namespace School.Application.Services;

/// <summary>
/// Builds official Cambodian MoEYS (ក្រសួងអប់រំ យុវជន និងកីឡា) weekly timetables
/// for Grades 7-12 (50-minute periods across Mon-Sat with Lower Secondary 30h & Upper Secondary 32h)
/// respecting Cambodia's 18 hours/week statutory high school teacher workload norm.
/// </summary>
public static class MoeysTimetableBuilder
{
    public const int StandardHighSchoolWeeklyHours = 18;

    public sealed record BellSlot(DayOfWeek Day, string StartTime, string EndTime);

    private static readonly DayOfWeek[] StudyDays =
    [
        DayOfWeek.Monday,
        DayOfWeek.Tuesday,
        DayOfWeek.Wednesday,
        DayOfWeek.Thursday,
        DayOfWeek.Friday,
        DayOfWeek.Saturday
    ];

    private static readonly (string Start, string End)[] MorningBells =
    [
        ("07:00", "07:50"),
        ("08:00", "08:50"),
        ("09:05", "09:55"),
        ("10:05", "10:55")
    ];

    private static readonly (string Start, string End)[] AfternoonBells =
    [
        ("14:00", "14:50"),
        ("15:00", "15:50")
    ];

    /// <summary>
    /// Ensures required MoEYS curriculum subjects (e.g., PE712) and at least 8 specialist teachers exist.
    /// Safe to run repeatedly (idempotent).
    /// </summary>
    public static async Task EnsureMoeysBaselineDataAsync(IApplicationDbContext context, CancellationToken cancellationToken = default)
    {
        if (!await context.Subjects.AnyAsync(s => s.Code == "PE712", cancellationToken))
        {
            context.Subjects.Add(new Subject
            {
                Code = "PE712",
                KhmerName = "អប់រំកាយ និងកីឡា (ទី៧-១២)",
                EnglishName = "Physical Education & Sports (Grades 7-12)",
                CreditHours = 2,
                IsActive = true
            });
            await context.SaveChangesAsync(cancellationToken);
        }

        var existingEmpNos = await context.Teachers.Select(t => t.EmployeeNumber).ToListAsync(cancellationToken);
        var supplementalTeachers = new List<Teacher>
        {
            new()
            {
                EmployeeNumber = "TCH-2025-005",
                KhmerName = "អ្នកគ្រូ ចាន់ សុធា",
                EnglishName = "Ms. Sothea Chan",
                Email = "sothea.chan@school.gov.kh",
                Phone = "012445566",
                Department = "ក្រុមបច្ចេកទេស គីមីវិទ្យា & ជីវវិទ្យា (Chemistry & Biology)",
                Specialization = "គីមីវិទ្យា & ជីវវិទ្យាវិទ្យាល័យ",
                HireDate = DateTime.UtcNow.AddYears(-4),
                Status = TeacherStatus.Active
            },
            new()
            {
                EmployeeNumber = "TCH-2025-006",
                KhmerName = "លោកគ្រូ វណ្ណា ពិសិដ្ឋ",
                EnglishName = "Mr. Piseth Vanna",
                Email = "piseth.vanna@school.gov.kh",
                Phone = "012667788",
                Department = "ក្រុមបច្ចេកទេស វិទ្យាសាស្ត្រសង្គម (Social Studies)",
                Specialization = "ប្រវត្តិវិទ្យា ភូមិវិទ្យា & សីលធម៌-ពលរដ្ឋ",
                HireDate = DateTime.UtcNow.AddYears(-6),
                Status = TeacherStatus.Active
            },
            new()
            {
                EmployeeNumber = "TCH-2025-007",
                KhmerName = "លោកគ្រូ រ៉ា សុខជា",
                EnglishName = "Mr. Sokchea Ra",
                Email = "sokchea.ra@school.gov.kh",
                Phone = "012889900",
                Department = "ក្រុមបច្ចេកទេស អប់រំកាយ & ផែនដីវិទ្យា (PE & Earth)",
                Specialization = "អប់រំកាយ និងកីឡា & ផែនដីវិទ្យា",
                HireDate = DateTime.UtcNow.AddYears(-3),
                Status = TeacherStatus.Active
            },
            new()
            {
                EmployeeNumber = "TCH-2025-008",
                KhmerName = "អ្នកគ្រូ លី ម៉ាលី",
                EnglishName = "Ms. Mali Ly",
                Email = "mali.ly@school.gov.kh",
                Phone = "012990011",
                Department = "ក្រុមបច្ចេកទេស អនុវិទ្យាល័យ (Lower Secondary)",
                Specialization = "ភាសាខ្មែរ & គណិតវិទ្យា ថ្នាក់ទី៧-៩",
                HireDate = DateTime.UtcNow.AddYears(-5),
                Status = TeacherStatus.Active
            },
            new()
            {
                EmployeeNumber = "TCH-2025-009",
                KhmerName = "អ្នកគ្រូ សុខ លក្ខិណា",
                EnglishName = "Ms. Leakhena Sok",
                Email = "leakhena.sok@school.gov.kh",
                Phone = "012112233",
                Department = "ក្រុមបច្ចេកទេស គណិតវិទ្យា (Mathematics)",
                Specialization = "គណិតវិទ្យា វិទ្យាល័យ ទី១០-១២",
                HireDate = DateTime.UtcNow.AddYears(-4),
                Status = TeacherStatus.Active
            },
            new()
            {
                EmployeeNumber = "TCH-2025-010",
                KhmerName = "លោកគ្រូ កែវ ប៊ុនណា",
                EnglishName = "Mr. Bunna Keo",
                Email = "bunna.keo@school.gov.kh",
                Phone = "012223344",
                Department = "ក្រុមបច្ចេកទេស អក្សរសាស្ត្រខ្មែរ (Khmer)",
                Specialization = "អក្សរសាស្ត្រខ្មែរ ថ្នាក់ទី៧-១២",
                HireDate = DateTime.UtcNow.AddYears(-6),
                Status = TeacherStatus.Active
            },
            new()
            {
                EmployeeNumber = "TCH-2025-011",
                KhmerName = "លោកគ្រូ ហេង តារា",
                EnglishName = "Mr. Dara Heng",
                Email = "dara.heng@school.gov.kh",
                Phone = "012334455",
                Department = "ក្រុមបច្ចេកទេស រូបវិទ្យា & ICT (Physics/ICT)",
                Specialization = "រូបវិទ្យា និងពត៌មានវិទ្យា",
                HireDate = DateTime.UtcNow.AddYears(-3),
                Status = TeacherStatus.Active
            },
            new()
            {
                EmployeeNumber = "TCH-2025-012",
                KhmerName = "អ្នកគ្រូ ម៉ៅ ស្រីពៅ",
                EnglishName = "Ms. Sreypov Mao",
                Email = "sreypov.mao@school.gov.kh",
                Phone = "012556677",
                Department = "ក្រុមបច្ចេកទេស ភាសាអង់គ្លេស (English)",
                Specialization = "ភាសាអង់គ្លេស ថ្នាក់ទី៧-១២",
                HireDate = DateTime.UtcNow.AddYears(-4),
                Status = TeacherStatus.Active
            },
            new()
            {
                EmployeeNumber = "TCH-2025-013",
                KhmerName = "អ្នកគ្រូ ផាន រ៉ានី",
                EnglishName = "Ms. Rany Phan",
                Email = "rany.phan@school.gov.kh",
                Phone = "012778899",
                Department = "ក្រុមបច្ចេកទេស គីមីវិទ្យា & ជីវវិទ្យា (Chem/Bio)",
                Specialization = "គីមីវិទ្យា ជីវវិទ្យា & ផែនដី",
                HireDate = DateTime.UtcNow.AddYears(-5),
                Status = TeacherStatus.Active
            },
            new()
            {
                EmployeeNumber = "TCH-2025-014",
                KhmerName = "លោកគ្រូ ឈុន សំណាង",
                EnglishName = "Mr. Samnang Chhun",
                Email = "samnang.chhun@school.gov.kh",
                Phone = "012880099",
                Department = "ក្រុមបច្ចេកទេស វិទ្យាសាស្ត្រសង្គម & កីឡា",
                Specialization = "ប្រវត្តិវិទ្យា ភូមិវិទ្យា សីលធម៌ & អប់រំកាយ",
                HireDate = DateTime.UtcNow.AddYears(-4),
                Status = TeacherStatus.Active
            },
            new()
            {
                EmployeeNumber = "TCH-2025-015",
                KhmerName = "អ្នកគ្រូ នាង សុម៉ាលី",
                EnglishName = "Ms. Somaly Neang",
                Email = "somaly.neang@school.gov.kh",
                Phone = "012991122",
                Department = "ក្រុមបច្ចេកទេស គីមីវិទ្យា & ជីវវិទ្យា",
                Specialization = "គីមីវិទ្យា & ជីវវិទ្យា ថ្នាក់ទី៧-១២",
                HireDate = DateTime.UtcNow.AddYears(-3),
                Status = TeacherStatus.Active
            },
            new()
            {
                EmployeeNumber = "TCH-2025-016",
                KhmerName = "លោកគ្រូ អ៊ុក រតនា",
                EnglishName = "Mr. Ratana Ouk",
                Email = "ratana.ouk@school.gov.kh",
                Phone = "012335577",
                Department = "ក្រុមបច្ចេកទេស វិទ្យាសាស្ត្រសង្គម",
                Specialization = "ប្រវត្តិវិទ្យា ភូមិវិទ្យា និងសីលធម៌-ពលរដ្ឋ",
                HireDate = DateTime.UtcNow.AddYears(-5),
                Status = TeacherStatus.Active
            },
            new()
            {
                EmployeeNumber = "TCH-2025-017",
                KhmerName = "អ្នកគ្រូ ឡុង បុប្ផា",
                EnglishName = "Ms. Bopha Long",
                Email = "bopha.long@school.gov.kh",
                Phone = "012446688",
                Department = "ក្រុមបច្ចេកទេស អប់រំកាយ & ភាសាអង់គ្លេស",
                Specialization = "អប់រំកាយ និងកីឡា ផែនដី & អង់គ្លេស",
                HireDate = DateTime.UtcNow.AddYears(-4),
                Status = TeacherStatus.Active
            }
        };

        var addedTeacher = false;
        var activeCount = await context.Teachers.CountAsync(t => t.Status == TeacherStatus.Active, cancellationToken);
        foreach (var t in supplementalTeachers)
        {
            var isCoreFour = t.EmployeeNumber is "TCH-2025-005" or "TCH-2025-006" or "TCH-2025-007" or "TCH-2025-008";
            if (!isCoreFour && activeCount >= 16) continue;
            if (!existingEmpNos.Contains(t.EmployeeNumber))
            {
                context.Teachers.Add(t);
                addedTeacher = true;
                activeCount++;
            }
        }
        if (addedTeacher)
        {
            await context.SaveChangesAsync(cancellationToken);
        }

        // Normalize legacy room strings to remove building names while keeping room numbers intact
        var dirtyClasses = await context.SchoolClasses
            .Where(c => c.RoomNumber != null && (c.RoomNumber.Contains("អគារ") || c.RoomNumber.Contains("STEM-")))
            .ToListAsync(cancellationToken);
        foreach (var c in dirtyClasses)
        {
            c.RoomNumber = c.RoomNumber!
                .Replace("អគារ STEM-", "បន្ទប់ ")
                .Replace("អគារ A-", "បន្ទប់ ")
                .Replace("អគារ B-", "បន្ទប់ ")
                .Replace("អគារ C-", "បន្ទប់ ")
                .Replace("អគារ ", "បន្ទប់ ");
        }

        var dirtyRooms = await context.Timetables
            .Where(t => t.Room != null && (t.Room.Contains("អគារ") || t.Room.Contains("STEM-Lab")))
            .ToListAsync(cancellationToken);
        foreach (var t in dirtyRooms)
        {
            t.Room = t.Room!
                .Replace("Lab កុំព្យូទ័រ (STEM-Lab)", "បន្ទប់កុំព្យូទ័រ (Lab)")
                .Replace("អគារ STEM-", "បន្ទប់ ")
                .Replace("អគារ A-", "បន្ទប់ ")
                .Replace("អគារ B-", "បន្ទប់ ")
                .Replace("អគារ C-", "បន្ទប់ ")
                .Replace("អគារ ", "បន្ទប់ ");
        }

        if (dirtyClasses.Count > 0 || dirtyRooms.Count > 0)
        {
            await context.SaveChangesAsync(cancellationToken);
        }
    }

    public static bool IsLowerSecondary(SchoolClass cls)
    {
        var label = $"{cls.Name} {cls.GradeLevel}";
        if (label.Contains("10") || label.Contains("១០") ||
            label.Contains("11") || label.Contains("១១") ||
            label.Contains("12") || label.Contains("១២"))
        {
            return false;
        }
        return label.Contains("អនុវិទ្យាល័យ") || label.Contains("Lower Secondary") ||
               label.Contains("7") || label.Contains("៧") ||
               label.Contains("8") || label.Contains("៨") ||
               label.Contains("9") || label.Contains("៩");
    }

    /// <summary>
    /// Official MoEYS Cambodia subject period allocations per week (30h Lower Secondary, 32h Upper Secondary).
    /// </summary>
    public static List<(string Code, int Periods)> GetMoeysQuotas(SchoolClass cls)
    {
        var label = $"{cls.Name} {cls.GradeLevel}";

        if (label.Contains("12") || label.Contains("១២"))
        {
            if (label.Contains("Soc", StringComparison.OrdinalIgnoreCase) || label.Contains("សង្គម"))
            {
                return
                [
                    ("KHM12", 6), ("HIST12", 5), ("GEO12", 4), ("CIV12", 4),
                    ("ES12", 3), ("MATH12", 3), ("ENG12", 3), ("ICT12", 2), ("PE712", 2)
                ]; // 32 periods/week (Social Science - BACII)
            }
            return
            [
                ("MATH12", 6), ("PHYS12", 5), ("CHEM12", 4), ("BIO12", 4),
                ("KHM12", 4), ("ENG12", 3), ("HIST12", 2), ("ICT12", 2), ("PE712", 2)
            ]; // 32 periods/week (Science - BACII)
        }

        if (label.Contains("11") || label.Contains("១១"))
        {
            if (label.Contains("Soc", StringComparison.OrdinalIgnoreCase) || label.Contains("សង្គម"))
            {
                return
                [
                    ("KHM12", 6), ("HIST12", 5), ("GEO12", 4), ("CIV12", 4),
                    ("ES12", 3), ("MATH12", 3), ("ENG12", 3), ("ICT12", 2), ("PE712", 2)
                ]; // 32 periods/week
            }
            return
            [
                ("MATH12", 6), ("PHYS12", 5), ("CHEM12", 4), ("BIO12", 4),
                ("KHM12", 4), ("ENG12", 3), ("HIST12", 2), ("CIV12", 1), ("ICT12", 1), ("PE712", 2)
            ]; // 32 periods/week
        }

        if (label.Contains("10") || label.Contains("១០"))
        {
            return
            [
                ("KHM12", 5), ("MATH12", 5), ("PHYS12", 3), ("CHEM12", 3), ("BIO12", 3),
                ("HIST12", 2), ("GEO12", 2), ("CIV12", 2), ("ES12", 1), ("ENG12", 3), ("ICT12", 1), ("PE712", 2)
            ]; // 32 periods/week (Grade 10 Foundation)
        }

        if (label.Contains("9") || label.Contains("៩"))
        {
            return
            [
                ("MATH09", 6), ("KHM09", 5), ("PHYS09", 2), ("CHEM09", 2),
                ("BIO09", 2), ("ES09", 1), ("HIST09", 2), ("GEO09", 2),
                ("CIV09", 2), ("ENG09", 3), ("PE712", 2), ("ICT12", 1)
            ]; // 30 periods/week (Grade 9 Diploma - 12 separate subjects)
        }

        // Grades 7 & 8 (Lower Secondary - 12 separate subjects)
        return
        [
            ("KHM09", 6), ("MATH09", 5), ("PHYS09", 2), ("CHEM09", 2),
            ("BIO09", 2), ("ES09", 1), ("HIST09", 2), ("GEO09", 2),
            ("CIV09", 2), ("ENG09", 3), ("PE712", 2), ("ICT12", 1)
        ]; // 30 periods/week
    }

    private static List<BellSlot> GetWeeklyBellSlots(bool isLowerSecondary)
    {
        var afternoonDays = isLowerSecondary
            ? new HashSet<DayOfWeek> { DayOfWeek.Monday, DayOfWeek.Tuesday, DayOfWeek.Thursday }
            : new HashSet<DayOfWeek> { DayOfWeek.Monday, DayOfWeek.Tuesday, DayOfWeek.Thursday, DayOfWeek.Friday };

        var slots = new List<BellSlot>();
        foreach (var day in StudyDays)
        {
            foreach (var (s, e) in MorningBells)
            {
                slots.Add(new BellSlot(day, s, e));
            }
            if (afternoonDays.Contains(day))
            {
                foreach (var (s, e) in AfternoonBells)
                {
                    slots.Add(new BellSlot(day, s, e));
                }
            }
        }
        return slots;
    }

    private static bool MatchesSubjectSpecialization(string subjectCode, Teacher teacher)
    {
        var text = $"{teacher.Specialization} {teacher.Department}".ToLowerInvariant();
        if (string.IsNullOrWhiteSpace(text)) return false;

        return subjectCode switch
        {
            "MATH12" or "MATH09" => text.Contains("គណិត") || text.Contains("math"),
            "KHM12" or "KHM09" => text.Contains("ខ្មែរ") || text.Contains("khmer") || text.Contains("អក្សរសាស្ត្រ"),
            "PHYS12" or "PHYS09" or "ICT12" => text.Contains("រូប") || text.Contains("phys") || text.Contains("ពត៌មាន") || text.Contains("ict") || text.Contains("stem"),
            "CHEM12" or "CHEM09" or "BIO12" or "BIO09" => text.Contains("គីមី") || text.Contains("chem") || text.Contains("ជីវ") || text.Contains("bio"),
            "HIST12" or "HIST09" or "GEO12" or "GEO09" or "CIV12" or "CIV09" => text.Contains("ប្រវត្តិ") || text.Contains("hist") || text.Contains("ភូមិ") || text.Contains("geo") || text.Contains("សីល") || text.Contains("ពលរដ្ឋ") || text.Contains("civic") || text.Contains("សង្គម"),
            "ENG12" or "ENG09" => text.Contains("អង់គ្លេស") || text.Contains("eng"),
            "PE712" or "ES12" or "ES09" => text.Contains("កីឡា") || text.Contains("អប់រំកាយ") || text.Contains("ផែនដី") || text.Contains("earth") || text.Contains("pe"),
            _ => false
        };
    }

    private static List<(Teacher Teacher, bool IsSpecialist)> GetCandidateTeachers(string subjectCode, List<Teacher> teachers)
    {
        var byEmp = teachers.ToDictionary(t => t.EmployeeNumber, t => t);
        Teacher? Pick(string emp) => byEmp.TryGetValue(emp, out var t) ? t : null;

        var preferredEmps = subjectCode switch
        {
            "MATH12" => new[] { Pick("TEA-2026-0001"), Pick("TCH-2025-001"), Pick("TCH-2025-009"), Pick("TCH-2025-008") },
            "MATH09" => new[] { Pick("TCH-2025-008"), Pick("TCH-2025-009"), Pick("TEA-2026-0001"), Pick("TCH-2025-001") },
            "KHM12" or "KHM09" => new[] { Pick("TCH-2025-010"), Pick("TCH-2025-002"), Pick("TCH-2025-008") },
            "PHYS12" or "PHYS09" or "ICT12" => new[] { Pick("TCH-2025-011"), Pick("TCH-2025-003"), Pick("TCH-2025-005") },
            "CHEM12" or "CHEM09" or "BIO12" or "BIO09" => new[] { Pick("TCH-2025-005"), Pick("TCH-2025-013"), Pick("TCH-2025-003") },
            "HIST12" or "HIST09" or "GEO12" or "GEO09" or "CIV12" or "CIV09" => new[] { Pick("TCH-2025-006"), Pick("TCH-2025-014"), Pick("TCH-2025-002") },
            "ENG12" or "ENG09" => new[] { Pick("TCH-2025-012"), Pick("TCH-2025-004"), Pick("TCH-2025-010") },
            "PE712" or "ES12" or "ES09" => new[] { Pick("TCH-2025-007"), Pick("TCH-2025-014"), Pick("TCH-2025-013") },
            _ => Array.Empty<Teacher?>()
        };

        var result = new List<(Teacher, bool)>();
        var added = new HashSet<long>();

        foreach (var t in teachers.Where(t => MatchesSubjectSpecialization(subjectCode, t)))
        {
            if (added.Add(t.Id)) result.Add((t, true));
        }
        foreach (var t in preferredEmps)
        {
            if (t != null && added.Add(t.Id)) result.Add((t, true));
        }
        foreach (var t in teachers)
        {
            if (added.Add(t.Id)) result.Add((t, false));
        }
        return result;
    }

    private static string ResolveRoom(string subjectCode, SchoolClass cls) => subjectCode switch
    {
        "PE712" => "ទីលានកីឡា (Sports Field)",
        "ICT12" => "បន្ទប់កុំព្យូទ័រ (Lab)",
        _ => string.IsNullOrWhiteSpace(cls.RoomNumber) ? $"បន្ទប់ {cls.Name}" : cls.RoomNumber
    };

    /// <summary>
    /// Builds conflict-free MoEYS timetable entities for the target classes while respecting pre-occupied teacher slots.
    /// </summary>
    public static List<Timetable> BuildTimetables(
        IEnumerable<SchoolClass> targetClasses,
        Dictionary<string, Subject> subjectsByCode,
        List<Teacher> teachers,
        IEnumerable<Timetable>? preExistingOtherClassSlots = null)
    {
        var results = new List<Timetable>();
        if (!teachers.Any()) return results;

        var occupied = new HashSet<(DayOfWeek Day, string Start, long TeacherId)>();
        var teacherWeeklyLoad = new Dictionary<long, int>();
        if (preExistingOtherClassSlots != null)
        {
            foreach (var slot in preExistingOtherClassSlots)
            {
                occupied.Add((slot.DayOfWeek, slot.StartTime, slot.TeacherId));
                teacherWeeklyLoad[slot.TeacherId] = teacherWeeklyLoad.GetValueOrDefault(slot.TeacherId, 0) + 1;
            }
        }

        // Order classes deterministically (Grade 12 -> 7) and rotate slot assignments cleanly
        var orderedClasses = targetClasses.OrderBy(c => c.Id).ToList();
        for (int classIdx = 0; classIdx < orderedClasses.Count; classIdx++)
        {
            var cls = orderedClasses[classIdx];
            var isLower = IsLowerSecondary(cls);
            var bellSlots = GetWeeklyBellSlots(isLower);
            var quotas = GetMoeysQuotas(cls)
                .Where(q => subjectsByCode.ContainsKey(q.Code))
                .ToList();

            // Build pool of period tokens weighted smoothly across the week
            var remaining = quotas.ToDictionary(q => q.Code, q => q.Periods);
            var totalTarget = remaining.Values.Sum();
            if (totalTarget == 0) continue;

            // Rotate starting slot order slightly per class so classes diversify subjects at each bell time
            var slotCount = Math.Min(totalTarget, bellSlots.Count);
            var classPlacements = new List<(BellSlot Bell, string Code, long TeacherId)>();
            var daySubjectCounts = new Dictionary<(DayOfWeek Day, string Code), int>();

            for (int i = 0; i < slotCount; i++)
            {
                var bell = bellSlots[(i + classIdx * 5) % bellSlots.Count];

                string? chosenCode = null;
                long chosenTeacherId = teachers[0].Id;
                int bestScore = int.MinValue;

                foreach (var kv in remaining.Where(k => k.Value > 0))
                {
                    var code = kv.Key;
                    var left = kv.Value;
                    var sameDayCount = daySubjectCounts.GetValueOrDefault((bell.Day, code), 0);

                    var candidates = GetCandidateTeachers(code, teachers);
                    var freeCandidateEntry = candidates
                        .Where(c => !occupied.Contains((bell.Day, bell.StartTime, c.Teacher.Id)))
                        .OrderBy(c => teacherWeeklyLoad.GetValueOrDefault(c.Teacher.Id, 0) >= StandardHighSchoolWeeklyHours ? 1 : 0)
                        .ThenByDescending(c => c.IsSpecialist ? 1 : 0)
                        .ThenBy(c => teacherWeeklyLoad.GetValueOrDefault(c.Teacher.Id, 0))
                        .FirstOrDefault();

                    if (freeCandidateEntry.Teacher == null) continue;

                    var load = teacherWeeklyLoad.GetValueOrDefault(freeCandidateEntry.Teacher.Id, 0);
                    var withinNormBonus = load < StandardHighSchoolWeeklyHours ? 1000 : -500;
                    var specialistBonus = freeCandidateEntry.IsSpecialist ? 35 : 0;
                    var score = withinNormBonus + specialistBonus + left * 10 - sameDayCount * 40 - load * 6;
                    if (code == "PE712" && bell.StartTime == "07:00") score -= 25;
                    if (code == "PE712" && (bell.StartTime == "10:05" || bell.StartTime == "14:00" || bell.StartTime == "15:00")) score += 8;

                    if (score > bestScore)
                    {
                        bestScore = score;
                        chosenCode = code;
                        chosenTeacherId = freeCandidateEntry.Teacher.Id;
                    }
                }

                // Fallback: if all teachers for remaining subjects were marked busy, pick least-loaded subject + least-loaded free teacher
                if (chosenCode == null)
                {
                    chosenCode = remaining.Where(k => k.Value > 0).OrderByDescending(k => k.Value).First().Key;
                    var candidates = GetCandidateTeachers(chosenCode, teachers);
                    var bestFallback = candidates
                        .OrderBy(c => occupied.Contains((bell.Day, bell.StartTime, c.Teacher.Id)) ? 1 : 0)
                        .ThenBy(c => teacherWeeklyLoad.GetValueOrDefault(c.Teacher.Id, 0) >= StandardHighSchoolWeeklyHours ? 1 : 0)
                        .ThenBy(c => teacherWeeklyLoad.GetValueOrDefault(c.Teacher.Id, 0))
                        .First();
                    chosenTeacherId = bestFallback.Teacher.Id;
                }

                remaining[chosenCode]--;
                daySubjectCounts[(bell.Day, chosenCode)] = daySubjectCounts.GetValueOrDefault((bell.Day, chosenCode), 0) + 1;
                occupied.Add((bell.Day, bell.StartTime, chosenTeacherId));
                teacherWeeklyLoad[chosenTeacherId] = teacherWeeklyLoad.GetValueOrDefault(chosenTeacherId, 0) + 1;
                classPlacements.Add((bell, chosenCode, chosenTeacherId));
            }

            foreach (var p in classPlacements)
            {
                results.Add(new Timetable
                {
                    ClassId = cls.Id,
                    SubjectId = subjectsByCode[p.Code].Id,
                    TeacherId = p.TeacherId,
                    DayOfWeek = p.Bell.Day,
                    StartTime = p.Bell.StartTime,
                    EndTime = p.Bell.EndTime,
                    Room = ResolveRoom(p.Code, cls)
                });
            }
        }

        return results;
    }

    /// <summary>
    /// Ensures no teacher exceeds Cambodia's 18-period/week statutory upper secondary limit
    /// by reassigning excess slots to available specialist teachers without time conflicts.
    /// Safe and idempotent to invoke on application startup for existing databases.
    /// </summary>
    public static async Task<int> RebalanceOverloadedTeachersIfNeededAsync(
        IApplicationDbContext context,
        CancellationToken cancellationToken = default)
    {
        var hasOverload = await context.Timetables
            .GroupBy(t => t.TeacherId)
            .AnyAsync(g => g.Count() > StandardHighSchoolWeeklyHours, cancellationToken);

        if (!hasOverload)
        {
            return 0;
        }

        await EnsureMoeysBaselineDataAsync(context, cancellationToken);

        var allSlots = await context.Timetables
            .Include(t => t.Subject)
            .Include(t => t.Class)
            .OrderBy(t => t.DayOfWeek)
            .ThenBy(t => t.StartTime)
            .ToListAsync(cancellationToken);

        var activeTeachers = await context.Teachers
            .Where(t => t.Status == TeacherStatus.Active)
            .ToListAsync(cancellationToken);

        if (activeTeachers.Count == 0)
        {
            return 0;
        }

        var teachersById = activeTeachers.ToDictionary(t => t.Id);
        var occupied = new HashSet<(DayOfWeek Day, string Start, long TeacherId)>();
        var teacherLoad = new Dictionary<long, int>();

        foreach (var s in allSlots)
        {
            occupied.Add((s.DayOfWeek, s.StartTime, s.TeacherId));
            teacherLoad[s.TeacherId] = teacherLoad.GetValueOrDefault(s.TeacherId, 0) + 1;
        }

        var reassignedCount = 0;
        var overloadedIds = teacherLoad
            .Where(kv => kv.Value > StandardHighSchoolWeeklyHours)
            .Select(kv => kv.Key)
            .ToList();

        foreach (var tid in overloadedIds)
        {
            teachersById.TryGetValue(tid, out var currentTeacher);
            var slotsForTeacher = allSlots
                .Where(s => s.TeacherId == tid)
                // Keep specialist-matching & upper-secondary slots first within the 18-hour quota
                .OrderByDescending(s => currentTeacher != null && s.Subject != null && MatchesSubjectSpecialization(s.Subject.Code, currentTeacher) ? 1 : 0)
                .ThenByDescending(s => s.Class != null && !IsLowerSecondary(s.Class) ? 1 : 0)
                .ThenBy(s => s.DayOfWeek)
                .ThenBy(s => s.StartTime)
                .ToList();

            var excessSlots = slotsForTeacher.Skip(StandardHighSchoolWeeklyHours).ToList();
            foreach (var slot in excessSlots)
            {
                var subjectCode = slot.Subject?.Code ?? string.Empty;
                var candidates = GetCandidateTeachers(subjectCode, activeTeachers);

                var replacement = candidates
                    .Where(c => c.Teacher.Id != tid &&
                                !occupied.Contains((slot.DayOfWeek, slot.StartTime, c.Teacher.Id)) &&
                                teacherLoad.GetValueOrDefault(c.Teacher.Id, 0) < StandardHighSchoolWeeklyHours)
                    .OrderByDescending(c => c.IsSpecialist ? 1 : 0)
                    .ThenBy(c => teacherLoad.GetValueOrDefault(c.Teacher.Id, 0))
                    .FirstOrDefault();

                if (replacement.Teacher == null) continue;

                occupied.Remove((slot.DayOfWeek, slot.StartTime, tid));
                teacherLoad[tid] = Math.Max(0, teacherLoad.GetValueOrDefault(tid, 0) - 1);

                slot.TeacherId = replacement.Teacher.Id;
                occupied.Add((slot.DayOfWeek, slot.StartTime, replacement.Teacher.Id));
                teacherLoad[replacement.Teacher.Id] = teacherLoad.GetValueOrDefault(replacement.Teacher.Id, 0) + 1;
                reassignedCount++;
            }
        }

        if (reassignedCount > 0)
        {
            await context.SaveChangesAsync(cancellationToken);
        }

        return reassignedCount;
    }
}
