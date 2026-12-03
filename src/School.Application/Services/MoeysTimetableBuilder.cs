using Microsoft.EntityFrameworkCore;
using School.Application.Common.Interfaces;
using School.Domain.Entities;
using School.Domain.Enums;

namespace School.Application.Services;

/// <summary>
/// Builds official Cambodian MoEYS (ក្រសួងអប់រំ យុវជន និងកីឡា) weekly timetables
/// for Grades 7-12 (50-minute periods across Mon-Sat with Grades 7-10: 30h core & Grades 11-12: 32h)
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

        var existingTeachers = await context.Teachers.ToListAsync(cancellationToken);
        var existingByEmp = existingTeachers.ToDictionary(t => t.EmployeeNumber, t => t);
        var singleSubjectSpecialists = new List<Teacher>
        {
            new()
            {
                EmployeeNumber = "TCH-2025-005",
                KhmerName = "អ្នកគ្រូ ចាន់ សុធា",
                EnglishName = "Ms. Sothea Chan",
                Email = "sothea.chan@school.gov.kh",
                Phone = "012445566",
                Department = "ក្រុមបច្ចេកទេស គីមីវិទ្យា (Chemistry)",
                Specialization = "គីមីវិទ្យា ថ្នាក់ទី៧-១២",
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
                Department = "ក្រុមបច្ចេកទេស ប្រវត្តិវិទ្យា (History)",
                Specialization = "ប្រវត្តិវិទ្យា ថ្នាក់ទី៧-១២",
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
                Department = "ក្រុមបច្ចេកទេស អប់រំកាយ និងកីឡា (PE)",
                Specialization = "អប់រំកាយ និងកីឡា ថ្នាក់ទី៧-១២",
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
                Department = "ក្រុមបច្ចេកទេស ភាសាខ្មែរ (Khmer)",
                Specialization = "ភាសាខ្មែរ ថ្នាក់ទី៧-៩",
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
                Specialization = "គណិតវិទ្យា ថ្នាក់ទី៧-១២",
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
                Specialization = "អក្សរសាស្ត្រខ្មែរ ថ្នាក់ទី១០-១២",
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
                Department = "ក្រុមបច្ចេកទេស រូបវិទ្យា (Physics)",
                Specialization = "រូបវិទ្យា ថ្នាក់ទី៧-១២",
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
                Department = "ក្រុមបច្ចេកទេស ជីវវិទ្យា (Biology)",
                Specialization = "ជីវវិទ្យា ថ្នាក់ទី៧-១២",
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
                Department = "ក្រុមបច្ចេកទេស ភូមិវិទ្យា (Geography)",
                Specialization = "ភូមិវិទ្យា ថ្នាក់ទី៧-១២",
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
                Department = "ក្រុមបច្ចេកទេស សីលធម៌-ពលរដ្ឋ (Civics)",
                Specialization = "សីលធម៌-ពលរដ្ឋវិជ្ជា ថ្នាក់ទី៧-១២",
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
                Department = "ក្រុមបច្ចេកទេស ផែនដីនិងបរិស្ថាន (Earth Science)",
                Specialization = "ផែនដីវិទ្យា ថ្នាក់ទី៧-១២",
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
                Department = "ក្រុមបច្ចេកទេស ភាសាអង់គ្លេស (English)",
                Specialization = "ភាសាអង់គ្លេស ថ្នាក់ទី៧-១២",
                HireDate = DateTime.UtcNow.AddYears(-4),
                Status = TeacherStatus.Active
            },
            new()
            {
                EmployeeNumber = "TCH-2025-018",
                KhmerName = "លោកគ្រូ សែម វិបុល",
                EnglishName = "Mr. Vibol Sem",
                Email = "vibol.sem@school.gov.kh",
                Phone = "012667799",
                Department = "ក្រុមបច្ចេកទេស ពត៌មានវិទ្យា (ICT)",
                Specialization = "ពត៌មានវិទ្យា និង STEM",
                HireDate = DateTime.UtcNow.AddYears(-3),
                Status = TeacherStatus.Active
            },
            new()
            {
                EmployeeNumber = "TCH-2025-019",
                KhmerName = "អ្នកគ្រូ ជួប ចន្ទ្រា",
                EnglishName = "Ms. Chantrea Chuob",
                Email = "chantrea.chuob@school.gov.kh",
                Phone = "012778800",
                Department = "ក្រុមបច្ចេកទេស ប្រវត្តិវិទ្យា (History)",
                Specialization = "ប្រវត្តិវិទ្យា ថ្នាក់ទី៧-១២",
                HireDate = DateTime.UtcNow.AddYears(-4),
                Status = TeacherStatus.Active
            },
            new()
            {
                EmployeeNumber = "TCH-2025-020",
                KhmerName = "លោកគ្រូ តាំង សុភ័ក្រ",
                EnglishName = "Mr. Sopheak Tang",
                Email = "sopheak.tang@school.gov.kh",
                Phone = "012889911",
                Department = "ក្រុមបច្ចេកទេស គណិតវិទ្យា (Mathematics)",
                Specialization = "គណិតវិទ្យា ថ្នាក់ទី៧-៩",
                HireDate = DateTime.UtcNow.AddYears(-4),
                Status = TeacherStatus.Active
            },
            new()
            {
                EmployeeNumber = "TCH-2025-021",
                KhmerName = "អ្នកគ្រូ កែវ ម៉ារី",
                EnglishName = "Ms. Mary Keo",
                Email = "mary.keo@school.gov.kh",
                Phone = "012990022",
                Department = "ក្រុមបច្ចេកទេស ភាសាខ្មែរ (Khmer)",
                Specialization = "ភាសាខ្មែរ ថ្នាក់ទី៧-១២",
                HireDate = DateTime.UtcNow.AddYears(-3),
                Status = TeacherStatus.Active
            },
            new()
            {
                EmployeeNumber = "TCH-2025-022",
                KhmerName = "លោកគ្រូ នួន ពិសី",
                EnglishName = "Mr. Pisey Nuon",
                Email = "pisey.nuon@school.gov.kh",
                Phone = "012113355",
                Department = "ក្រុមបច្ចេកទេស រូបវិទ្យា (Physics)",
                Specialization = "រូបវិទ្យា ថ្នាក់ទី៧-៩",
                HireDate = DateTime.UtcNow.AddYears(-3),
                Status = TeacherStatus.Active
            },
            new()
            {
                EmployeeNumber = "TCH-2025-023",
                KhmerName = "អ្នកគ្រូ សំអាង រស្មី",
                EnglishName = "Ms. Reaksmey Samang",
                Email = "reaksmey.samang@school.gov.kh",
                Phone = "012224466",
                Department = "ក្រុមបច្ចេកទេស គីមីវិទ្យា (Chemistry)",
                Specialization = "គីមីវិទ្យា ថ្នាក់ទី៧-១០",
                HireDate = DateTime.UtcNow.AddYears(-3),
                Status = TeacherStatus.Active
            },
            new()
            {
                EmployeeNumber = "TCH-2025-024",
                KhmerName = "អ្នកគ្រូ ឈឿន សុភ័ក្រ",
                EnglishName = "Ms. Sopheak Chhoeun",
                Email = "sopheak.chhoeun@school.gov.kh",
                Phone = "012336688",
                Department = "ក្រុមបច្ចេកទេស ភូមិវិទ្យា (Geography)",
                Specialization = "ភូមិវិទ្យា ថ្នាក់ទី៧-១០",
                HireDate = DateTime.UtcNow.AddYears(-3),
                Status = TeacherStatus.Active
            },
            new()
            {
                EmployeeNumber = "TCH-2025-025",
                KhmerName = "លោកគ្រូ មាស សុផល",
                EnglishName = "Mr. Sophal Meas",
                Email = "sophal.meas@school.gov.kh",
                Phone = "012447799",
                Department = "ក្រុមបច្ចេកទេស សីលធម៌-ពលរដ្ឋ (Civics)",
                Specialization = "សីលធម៌-ពលរដ្ឋវិជ្ជា ថ្នាក់ទី៧-១០",
                HireDate = DateTime.UtcNow.AddYears(-4),
                Status = TeacherStatus.Active
            }
        };

        var modifiedTeachers = false;
        foreach (var spec in singleSubjectSpecialists)
        {
            if (existingByEmp.TryGetValue(spec.EmployeeNumber, out var existing))
            {
                // Normalize legacy multi-subject baseline tags on TCH-2025-* to a single subject
                if (!string.Equals(existing.Specialization, spec.Specialization, StringComparison.Ordinal))
                {
                    existing.Department = spec.Department;
                    existing.Specialization = spec.Specialization;
                    modifiedTeachers = true;
                }
            }
            else
            {
                context.Teachers.Add(spec);
                modifiedTeachers = true;
            }
        }
        if (modifiedTeachers)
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
    /// Official MoEYS Cambodia subject period allocations per week
    /// (Grades 7-10: 30h core, Grades 11-12 Science & Social Science: 32h).
    /// </summary>
    public static List<(string Code, int Periods)> GetMoeysQuotas(SchoolClass cls)
    {
        var label = $"{cls.Name} {cls.GradeLevel}";

        if (label.Contains("12") || label.Contains("១២") ||
            label.Contains("11") || label.Contains("១១"))
        {
            if (label.Contains("Soc", StringComparison.OrdinalIgnoreCase) || label.Contains("សង្គម"))
            {
                return
                [
                    ("KHM12", 6), ("MATH12", 4), ("HIST12", 4), ("GEO12", 4),
                    ("CIV12", 4), ("ENG12", 4), ("PHYS12", 1), ("CHEM12", 1),
                    ("BIO12", 1), ("ES12", 1), ("PE712", 1), ("ICT12", 1)
                ]; // 32 periods/week (Grades 11-12 Social Science: Math 4h)
            }
            return
            [
                ("MATH12", 6), ("KHM12", 3), ("PHYS12", 4), ("CHEM12", 4),
                ("BIO12", 3), ("HIST12", 2), ("GEO12", 1), ("CIV12", 1),
                ("ENG12", 4), ("ES12", 1), ("PE712", 2), ("ICT12", 1)
            ]; // 32 periods/week (Grades 11-12 Science)
        }

        if (label.Contains("10") || label.Contains("១០"))
        {
            return
            [
                ("KHM12", 4), ("MATH12", 4), ("PHYS12", 2), ("CHEM12", 2), ("BIO12", 2),
                ("HIST12", 2), ("GEO12", 2), ("CIV12", 2), ("ENG12", 4), ("ES12", 2),
                ("PE712", 2), ("ICT12", 2)
            ]; // 30 periods/week (Grade 10 General Foundation)
        }

        if (label.Contains("9") || label.Contains("៩"))
        {
            return
            [
                ("MATH09", 6), ("KHM09", 5), ("ENG09", 4), ("PHYS09", 2),
                ("CHEM09", 2), ("BIO09", 1), ("ES09", 1), ("HIST09", 2),
                ("GEO09", 2), ("CIV09", 2), ("PE712", 2), ("ICT12", 1)
            ]; // 30 periods/week (Grade 9 Diploma)
        }

        // Grades 7 & 8 (Lower Secondary - 12 separate subjects)
        return
        [
            ("KHM09", 6), ("MATH09", 5), ("ENG09", 4), ("PHYS09", 2),
            ("CHEM09", 2), ("BIO09", 1), ("ES09", 1), ("HIST09", 2),
            ("GEO09", 2), ("CIV09", 2), ("PE712", 2), ("ICT12", 1)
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

    /// <summary>
    /// Maps a curriculum subject code to its single canonical teaching discipline
    /// (e.g., MATH12/MATH09 -> MATH) so each teacher teaches only one subject.
    /// </summary>
    public static string GetSubjectDiscipline(string subjectCode)
    {
        var code = (subjectCode ?? string.Empty).Trim().ToUpperInvariant();
        if (code.StartsWith("MATH")) return "MATH";
        if (code.StartsWith("KHM")) return "KHM";
        if (code.StartsWith("PHYS")) return "PHYS";
        if (code.StartsWith("CHEM")) return "CHEM";
        if (code.StartsWith("BIO")) return "BIO";
        if (code.StartsWith("HIST")) return "HIST";
        if (code.StartsWith("GEO")) return "GEO";
        if (code.StartsWith("CIV")) return "CIV";
        if (code.StartsWith("ES")) return "ES";
        if (code.StartsWith("ENG")) return "ENG";
        if (code.StartsWith("ICT")) return "ICT";
        if (code.StartsWith("PE")) return "PE";
        return code;
    }

    private static bool MatchesSubjectSpecialization(string subjectCode, Teacher teacher)
    {
        var text = $"{teacher.Specialization} {teacher.Department}".ToLowerInvariant();
        if (string.IsNullOrWhiteSpace(text)) return false;

        return GetSubjectDiscipline(subjectCode) switch
        {
            "MATH" => text.Contains("គណិត") || text.Contains("math"),
            "KHM" => text.Contains("ខ្មែរ") || text.Contains("khmer") || text.Contains("អក្សរសាស្ត្រ"),
            "PHYS" => text.Contains("រូប") || text.Contains("phys"),
            "ICT" => text.Contains("ពត៌មាន") || text.Contains("ict") || text.Contains("stem"),
            "CHEM" => text.Contains("គីមី") || text.Contains("chem"),
            "BIO" => text.Contains("ជីវ") || text.Contains("bio"),
            "HIST" => text.Contains("ប្រវត្តិ") || text.Contains("hist"),
            "GEO" => text.Contains("ភូមិ") || text.Contains("geo"),
            "CIV" => text.Contains("សីល") || text.Contains("ពលរដ្ឋ") || text.Contains("civic"),
            "ENG" => text.Contains("អង់គ្លេស") || text.Contains("eng"),
            "ES" => text.Contains("ផែនដី") || text.Contains("earth"),
            "PE" => text.Contains("កីឡា") || text.Contains("អប់រំកាយ") || text.Contains("(pe)"),
            _ => false
        };
    }

    private static readonly string[] KnownDisciplineSampleCodes =
    [
        "MATH12", "KHM12", "PHYS12", "CHEM12", "BIO12", "HIST12",
        "GEO12", "CIV12", "ES12", "ENG12", "PE712", "ICT12"
    ];

    private static string? ResolveSpecialtyDiscipline(Teacher teacher)
    {
        var matched = KnownDisciplineSampleCodes.FirstOrDefault(c => MatchesSubjectSpecialization(c, teacher));
        return matched != null ? GetSubjectDiscipline(matched) : null;
    }

    private static List<(Teacher Teacher, bool IsSpecialist)> GetCandidateTeachers(string subjectCode, List<Teacher> teachers)
    {
        var disc = GetSubjectDiscipline(subjectCode);
        var byEmp = teachers.ToDictionary(t => t.EmployeeNumber, t => t);
        Teacher? Pick(string emp) => byEmp.TryGetValue(emp, out var t) ? t : null;

        var preferredEmps = disc switch
        {
            "MATH" => new[] { Pick("TEA-2026-0001"), Pick("TCH-2025-009"), Pick("TCH-2025-020"), Pick("TCH-2025-001") },
            "KHM" => new[] { Pick("TCH-2025-010"), Pick("TCH-2025-008"), Pick("TCH-2025-021"), Pick("TCH-2025-002") },
            "PHYS" => new[] { Pick("TCH-2025-011"), Pick("TCH-2025-022"), Pick("TCH-2025-003") },
            "CHEM" => new[] { Pick("TCH-2025-005"), Pick("TCH-2025-023") },
            "BIO" => new[] { Pick("TCH-2025-013") },
            "HIST" => new[] { Pick("TCH-2025-006"), Pick("TCH-2025-019") },
            "GEO" => new[] { Pick("TCH-2025-014"), Pick("TCH-2025-024") },
            "CIV" => new[] { Pick("TCH-2025-015"), Pick("TCH-2025-025") },
            "ES" => new[] { Pick("TCH-2025-016") },
            "ENG" => new[] { Pick("TCH-2025-012"), Pick("TCH-2025-017"), Pick("TCH-2025-004") },
            "PE" => new[] { Pick("TCH-2025-007") },
            "ICT" => new[] { Pick("TCH-2025-018") },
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
        var teacherDiscipline = new Dictionary<long, string>();
        var teacherSpecialties = teachers.ToDictionary(t => t.Id, ResolveSpecialtyDiscipline);
        if (preExistingOtherClassSlots != null)
        {
            var codeById = subjectsByCode.Values.ToDictionary(s => s.Id, s => s.Code);
            foreach (var slot in preExistingOtherClassSlots)
            {
                occupied.Add((slot.DayOfWeek, slot.StartTime, slot.TeacherId));
                teacherWeeklyLoad[slot.TeacherId] = teacherWeeklyLoad.GetValueOrDefault(slot.TeacherId, 0) + 1;
                if (codeById.TryGetValue(slot.SubjectId, out var existingCode))
                {
                    teacherDiscipline.TryAdd(slot.TeacherId, GetSubjectDiscipline(existingCode));
                }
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
            var unplacedBells = Enumerable.Range(0, slotCount)
                .Select(i => bellSlots[(i + classIdx * 5) % bellSlots.Count])
                .ToList();
            var classPlacements = new List<(BellSlot Bell, string Code, long TeacherId)>();
            var daySubjectCounts = new Dictionary<(DayOfWeek Day, string Code), int>();

            while (unplacedBells.Count > 0)
            {
                var remainingSubjects = remaining.Where(k => k.Value > 0).ToList();
                if (remainingSubjects.Count == 0) break;

                // Measure strict (same-discipline, matching-specialty/generalist, <18h) options per subject for MRV ordering
                var strictOptionCounts = new Dictionary<string, int>(remainingSubjects.Count);
                foreach (var kv in remainingSubjects)
                {
                    var code = kv.Key;
                    var disc = GetSubjectDiscipline(code);
                    var candidates = GetCandidateTeachers(code, teachers);
                    var hasSpecialist = candidates.Any(c => c.IsSpecialist);
                    var count = 0;
                    foreach (var b in unplacedBells)
                    {
                        var hasStrictFree = candidates.Any(c =>
                            !occupied.Contains((b.Day, b.StartTime, c.Teacher.Id)) &&
                            teacherWeeklyLoad.GetValueOrDefault(c.Teacher.Id, 0) < StandardHighSchoolWeeklyHours &&
                            (!teacherDiscipline.TryGetValue(c.Teacher.Id, out var td) || td == disc) &&
                            (!hasSpecialist || c.IsSpecialist) &&
                            (c.IsSpecialist || !teacherSpecialties.TryGetValue(c.Teacher.Id, out var spec) || spec == null || spec == disc));
                        if (hasStrictFree) count++;
                    }
                    strictOptionCounts[code] = count;
                }

                int chosenBellIdx = -1;
                string? chosenCode = null;
                long chosenTeacherId = teachers[0].Id;
                int bestScore = int.MinValue;
                bool bestIsStrict = false;

                for (int bIdx = 0; bIdx < unplacedBells.Count; bIdx++)
                {
                    var bell = unplacedBells[bIdx];
                    foreach (var kv in remainingSubjects)
                    {
                        var code = kv.Key;
                        var disc = GetSubjectDiscipline(code);
                        var left = kv.Value;
                        var sameDayCount = daySubjectCounts.GetValueOrDefault((bell.Day, code), 0);

                        var candidates = GetCandidateTeachers(code, teachers);
                        var freeCandidateEntry = candidates
                            .Where(c => !occupied.Contains((bell.Day, bell.StartTime, c.Teacher.Id)))
                            .OrderBy(c => teacherWeeklyLoad.GetValueOrDefault(c.Teacher.Id, 0) < StandardHighSchoolWeeklyHours ? 0 : 1)
                            .ThenBy(c => !teacherDiscipline.TryGetValue(c.Teacher.Id, out var td) || td == disc ? 0 : 1)
                            .ThenBy(c => c.IsSpecialist || !teacherSpecialties.TryGetValue(c.Teacher.Id, out var spec) || spec == null || spec == disc ? 0 : 1)
                            .ThenByDescending(c => c.IsSpecialist ? 1 : 0)
                            .ThenBy(c => teacherWeeklyLoad.GetValueOrDefault(c.Teacher.Id, 0))
                            .FirstOrDefault();

                        if (freeCandidateEntry.Teacher == null) continue;

                        var load = teacherWeeklyLoad.GetValueOrDefault(freeCandidateEntry.Teacher.Id, 0);
                        var sameDiscipline = !teacherDiscipline.TryGetValue(freeCandidateEntry.Teacher.Id, out var lockedDisc) || lockedDisc == disc;
                        var matchesOrGeneralist = freeCandidateEntry.IsSpecialist ||
                            !teacherSpecialties.TryGetValue(freeCandidateEntry.Teacher.Id, out var spec) ||
                            spec == null ||
                            spec == disc;
                        var withinNorm = load < StandardHighSchoolWeeklyHours;
                        var isStrict = sameDiscipline && matchesOrGeneralist && withinNorm;

                        var withinNormBonus = withinNorm ? 10000 : -10000;
                        var singleSubjectBonus = sameDiscipline ? 4000 : -4000;
                        var specialtyMatchBonus = matchesOrGeneralist ? 1200 : -1200;
                        var specialistBonus = freeCandidateEntry.IsSpecialist ? 600 : 0;
                        var strictCount = strictOptionCounts.GetValueOrDefault(code, 0);
                        var scarcityBonus = strictCount > 0
                            ? Math.Max(0, (unplacedBells.Count - strictCount) * 20) + (strictCount <= left ? 450 : 0)
                            : 0;

                        var score = withinNormBonus + singleSubjectBonus + specialtyMatchBonus + specialistBonus + scarcityBonus
                                    + left * 10 - sameDayCount * 40 - load * 6 - bIdx;
                        if (code == "PE712" && bell.StartTime == "07:00") score -= 25;
                        if (code == "PE712" && (bell.StartTime == "10:05" || bell.StartTime == "14:00" || bell.StartTime == "15:00")) score += 8;

                        if (score > bestScore)
                        {
                            bestScore = score;
                            chosenBellIdx = bIdx;
                            chosenCode = code;
                            chosenTeacherId = freeCandidateEntry.Teacher.Id;
                            bestIsStrict = isStrict;
                        }
                    }
                }

                // If no remaining (bell, subject) pair satisfies single-subject + <=18h directly,
                // try a 1-hop swap with an already placed period in this class before falling back.
                if (!bestIsStrict && TryPlaceBySwappingPlacedBell(
                        unplacedBells, remaining, classPlacements, daySubjectCounts,
                        occupied, teacherWeeklyLoad, teacherDiscipline, teacherSpecialties, teachers))
                {
                    continue;
                }

                BellSlot placedBell;
                if (chosenCode == null || chosenBellIdx < 0)
                {
                    placedBell = unplacedBells[0];
                    chosenBellIdx = 0;
                    chosenCode = remainingSubjects.OrderByDescending(k => k.Value).First().Key;
                    var disc = GetSubjectDiscipline(chosenCode);
                    var candidates = GetCandidateTeachers(chosenCode, teachers);
                    var bestFallback = candidates
                        .OrderBy(c => !teacherDiscipline.TryGetValue(c.Teacher.Id, out var td) || td == disc ? 0 : 1)
                        .ThenBy(c => occupied.Contains((placedBell.Day, placedBell.StartTime, c.Teacher.Id)) ? 1 : 0)
                        .ThenBy(c => teacherWeeklyLoad.GetValueOrDefault(c.Teacher.Id, 0) >= StandardHighSchoolWeeklyHours ? 1 : 0)
                        .ThenBy(c => teacherWeeklyLoad.GetValueOrDefault(c.Teacher.Id, 0))
                        .First();
                    chosenTeacherId = bestFallback.Teacher.Id;
                }
                else
                {
                    placedBell = unplacedBells[chosenBellIdx];
                }

                unplacedBells.RemoveAt(chosenBellIdx);
                remaining[chosenCode]--;
                daySubjectCounts[(placedBell.Day, chosenCode)] = daySubjectCounts.GetValueOrDefault((placedBell.Day, chosenCode), 0) + 1;
                occupied.Add((placedBell.Day, placedBell.StartTime, chosenTeacherId));
                teacherWeeklyLoad[chosenTeacherId] = teacherWeeklyLoad.GetValueOrDefault(chosenTeacherId, 0) + 1;
                teacherDiscipline.TryAdd(chosenTeacherId, GetSubjectDiscipline(chosenCode));
                classPlacements.Add((placedBell, chosenCode, chosenTeacherId));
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

    private static bool TryPlaceBySwappingPlacedBell(
        List<BellSlot> unplacedBells,
        Dictionary<string, int> remaining,
        List<(BellSlot Bell, string Code, long TeacherId)> classPlacements,
        Dictionary<(DayOfWeek Day, string Code), int> daySubjectCounts,
        HashSet<(DayOfWeek Day, string Start, long TeacherId)> occupied,
        Dictionary<long, int> teacherWeeklyLoad,
        Dictionary<long, string> teacherDiscipline,
        Dictionary<long, string?> teacherSpecialties,
        List<Teacher> teachers)
    {
        var remainingSubjects = remaining
            .Where(k => k.Value > 0)
            .OrderByDescending(k => k.Value)
            .ToList();

        foreach (var kv in remainingSubjects)
        {
            var curCode = kv.Key;
            var disc = GetSubjectDiscipline(curCode);
            var strictCandidates = GetCandidateTeachers(curCode, teachers)
                .Where(c =>
                    teacherWeeklyLoad.GetValueOrDefault(c.Teacher.Id, 0) < StandardHighSchoolWeeklyHours &&
                    (!teacherDiscipline.TryGetValue(c.Teacher.Id, out var td) || td == disc) &&
                    (c.IsSpecialist || !teacherSpecialties.TryGetValue(c.Teacher.Id, out var spec) || spec == null || spec == disc))
                .OrderByDescending(c => c.IsSpecialist ? 1 : 0)
                .ThenBy(c => teacherWeeklyLoad.GetValueOrDefault(c.Teacher.Id, 0))
                .ToList();

            if (strictCandidates.Count == 0) continue;

            for (int bIdx = 0; bIdx < unplacedBells.Count; bIdx++)
            {
                var curBell = unplacedBells[bIdx];
                for (int pIdx = 0; pIdx < classPlacements.Count; pIdx++)
                {
                    var prev = classPlacements[pIdx];
                    if (occupied.Contains((curBell.Day, curBell.StartTime, prev.TeacherId)))
                    {
                        continue;
                    }

                    var swapTeacher = strictCandidates.FirstOrDefault(c =>
                        c.Teacher.Id != prev.TeacherId &&
                        !occupied.Contains((prev.Bell.Day, prev.Bell.StartTime, c.Teacher.Id)));

                    if (swapTeacher.Teacher == null) continue;

                    occupied.Remove((prev.Bell.Day, prev.Bell.StartTime, prev.TeacherId));
                    occupied.Add((curBell.Day, curBell.StartTime, prev.TeacherId));
                    occupied.Add((prev.Bell.Day, prev.Bell.StartTime, swapTeacher.Teacher.Id));

                    daySubjectCounts[(prev.Bell.Day, prev.Code)] = Math.Max(0, daySubjectCounts.GetValueOrDefault((prev.Bell.Day, prev.Code), 0) - 1);
                    daySubjectCounts[(curBell.Day, prev.Code)] = daySubjectCounts.GetValueOrDefault((curBell.Day, prev.Code), 0) + 1;
                    daySubjectCounts[(prev.Bell.Day, curCode)] = daySubjectCounts.GetValueOrDefault((prev.Bell.Day, curCode), 0) + 1;

                    classPlacements[pIdx] = (curBell, prev.Code, prev.TeacherId);
                    classPlacements.Add((prev.Bell, curCode, swapTeacher.Teacher.Id));

                    teacherWeeklyLoad[swapTeacher.Teacher.Id] = teacherWeeklyLoad.GetValueOrDefault(swapTeacher.Teacher.Id, 0) + 1;
                    teacherDiscipline.TryAdd(swapTeacher.Teacher.Id, disc);
                    remaining[curCode]--;
                    unplacedBells.RemoveAt(bIdx);
                    return true;
                }
            }
        }

        return false;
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
        var existingSlots = await context.Timetables
            .Include(t => t.Subject)
            .Include(t => t.Class)
            .OrderBy(t => t.DayOfWeek)
            .ThenBy(t => t.StartTime)
            .ToListAsync(cancellationToken);

        var needsRebalance = existingSlots
            .GroupBy(t => t.TeacherId)
            .Any(g => g.Count() > StandardHighSchoolWeeklyHours ||
                      g.Select(s => GetSubjectDiscipline(s.Subject?.Code ?? string.Empty)).Distinct().Count() > 1);

        if (!needsRebalance)
        {
            return 0;
        }

        await EnsureMoeysBaselineDataAsync(context, cancellationToken);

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
        var lockedDiscipline = new Dictionary<long, string>();

        foreach (var s in existingSlots)
        {
            occupied.Add((s.DayOfWeek, s.StartTime, s.TeacherId));
            teacherLoad[s.TeacherId] = teacherLoad.GetValueOrDefault(s.TeacherId, 0) + 1;
        }

        // Determine each teacher's single primary subject discipline
        foreach (var group in existingSlots.GroupBy(s => s.TeacherId))
        {
            teachersById.TryGetValue(group.Key, out var tch);
            var primaryBySpec = tch != null
                ? group.FirstOrDefault(s => s.Subject != null && MatchesSubjectSpecialization(s.Subject.Code, tch))
                : null;
            var disc = primaryBySpec?.Subject != null
                ? GetSubjectDiscipline(primaryBySpec.Subject.Code)
                : group.GroupBy(s => GetSubjectDiscipline(s.Subject?.Code ?? string.Empty))
                       .OrderByDescending(dg => dg.Count())
                       .First().Key;
            lockedDiscipline[group.Key] = disc;
        }

        // Also lock unused specialist teachers cleanly to their specialty discipline
        foreach (var tch in activeTeachers)
        {
            if (lockedDiscipline.ContainsKey(tch.Id)) continue;
            var spec = ResolveSpecialtyDiscipline(tch);
            if (spec != null) lockedDiscipline[tch.Id] = spec;
        }

        var displacedSlots = new List<Timetable>();
        foreach (var group in existingSlots.GroupBy(s => s.TeacherId).ToList())
        {
            var tid = group.Key;
            var disc = lockedDiscipline[tid];
            var ordered = group
                .OrderByDescending(s => GetSubjectDiscipline(s.Subject?.Code ?? string.Empty) == disc ? 1 : 0)
                .ThenByDescending(s => s.Class != null && !IsLowerSecondary(s.Class) ? 1 : 0)
                .ThenBy(s => s.DayOfWeek)
                .ThenBy(s => s.StartTime)
                .ToList();

            var kept = 0;
            foreach (var s in ordered)
            {
                var sDisc = GetSubjectDiscipline(s.Subject?.Code ?? string.Empty);
                if (sDisc == disc && kept < StandardHighSchoolWeeklyHours)
                {
                    kept++;
                }
                else
                {
                    displacedSlots.Add(s);
                }
            }
        }

        var reassignedCount = 0;
        foreach (var slot in displacedSlots)
        {
            var oldTeacherId = slot.TeacherId;
            var subjectCode = slot.Subject?.Code ?? string.Empty;
            var disc = GetSubjectDiscipline(subjectCode);
            var candidates = GetCandidateTeachers(subjectCode, activeTeachers);

            var eligibleCandidates = candidates
                .Where(c => c.Teacher.Id != oldTeacherId &&
                            teacherLoad.GetValueOrDefault(c.Teacher.Id, 0) < StandardHighSchoolWeeklyHours &&
                            (!lockedDiscipline.TryGetValue(c.Teacher.Id, out var td) || td == disc))
                .OrderByDescending(c => c.IsSpecialist ? 1 : 0)
                .ThenBy(c => teacherLoad.GetValueOrDefault(c.Teacher.Id, 0))
                .ToList();

            var replacement = eligibleCandidates.FirstOrDefault(c =>
                !occupied.Contains((slot.DayOfWeek, slot.StartTime, c.Teacher.Id)));

            if (replacement.Teacher != null)
            {
                occupied.Remove((slot.DayOfWeek, slot.StartTime, oldTeacherId));
                teacherLoad[oldTeacherId] = Math.Max(0, teacherLoad.GetValueOrDefault(oldTeacherId, 0) - 1);

                slot.TeacherId = replacement.Teacher.Id;
                occupied.Add((slot.DayOfWeek, slot.StartTime, replacement.Teacher.Id));
                teacherLoad[replacement.Teacher.Id] = teacherLoad.GetValueOrDefault(replacement.Teacher.Id, 0) + 1;
                lockedDiscipline.TryAdd(replacement.Teacher.Id, disc);
                reassignedCount++;
                continue;
            }

            if (TrySwapSlotWithinClassForRebalance(
                    slot, disc, oldTeacherId, eligibleCandidates, existingSlots,
                    occupied, teacherLoad, lockedDiscipline))
            {
                reassignedCount++;
            }
        }

        if (reassignedCount > 0)
        {
            await context.SaveChangesAsync(cancellationToken);
        }

        return reassignedCount;
    }

    private static bool TrySwapSlotWithinClassForRebalance(
        Timetable slot,
        string disc,
        long oldTeacherId,
        List<(Teacher Teacher, bool IsSpecialist)> eligibleCandidates,
        List<Timetable> existingSlots,
        HashSet<(DayOfWeek Day, string Start, long TeacherId)> occupied,
        Dictionary<long, int> teacherLoad,
        Dictionary<long, string> lockedDiscipline)
    {
        foreach (var other in existingSlots)
        {
            if (other.ClassId != slot.ClassId || other.Id == slot.Id || other.TeacherId == oldTeacherId)
            {
                continue;
            }
            if (occupied.Contains((slot.DayOfWeek, slot.StartTime, other.TeacherId)))
            {
                continue;
            }

            var replacement = eligibleCandidates.FirstOrDefault(c =>
                c.Teacher.Id != other.TeacherId &&
                !occupied.Contains((other.DayOfWeek, other.StartTime, c.Teacher.Id)));

            if (replacement.Teacher == null) continue;

            var slotDay = slot.DayOfWeek;
            var slotStart = slot.StartTime;
            var slotEnd = slot.EndTime;

            occupied.Remove((slotDay, slotStart, oldTeacherId));
            occupied.Remove((other.DayOfWeek, other.StartTime, other.TeacherId));

            slot.DayOfWeek = other.DayOfWeek;
            slot.StartTime = other.StartTime;
            slot.EndTime = other.EndTime;
            slot.TeacherId = replacement.Teacher.Id;

            other.DayOfWeek = slotDay;
            other.StartTime = slotStart;
            other.EndTime = slotEnd;

            occupied.Add((slot.DayOfWeek, slot.StartTime, replacement.Teacher.Id));
            occupied.Add((other.DayOfWeek, other.StartTime, other.TeacherId));

            teacherLoad[oldTeacherId] = Math.Max(0, teacherLoad.GetValueOrDefault(oldTeacherId, 0) - 1);
            teacherLoad[replacement.Teacher.Id] = teacherLoad.GetValueOrDefault(replacement.Teacher.Id, 0) + 1;
            lockedDiscipline.TryAdd(replacement.Teacher.Id, disc);
            return true;
        }

        return false;
    }
}
