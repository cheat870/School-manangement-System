using School.Application.Services;
using School.Domain.Entities;
using School.Domain.Enums;
using Xunit;

namespace School.UnitTests;

public class MoeysTimetableBuilderTests
{
    [Fact]
    public void BuildTimetables_DistributesPeriodsWithin18HourMoeysStandard()
    {
        var classes = new List<SchoolClass>
        {
            new() { Id = 1, Name = "12Sc-A", GradeLevel = "ថ្នាក់ទី១២ វិទ្យាសាស្ត្រ", RoomNumber = "C-301" },
            new() { Id = 2, Name = "12Soc-A", GradeLevel = "ថ្នាក់ទី១២ សង្គម", RoomNumber = "C-302" }
        };

        var codes = new[] { "MATH12", "PHYS12", "CHEM12", "BIO12", "KHM12", "ENG12", "HIST12", "GEO12", "CIV12", "ES12", "ICT12", "PE712" };
        var subjectsByCode = codes.Select((c, i) => new Subject
        {
            Id = i + 1,
            Code = c,
            KhmerName = c,
            EnglishName = c,
            IsActive = true
        }).ToDictionary(s => s.Code, s => s);

        var teachers = new List<Teacher>
        {
            new() { Id = 1, EmployeeNumber = "T1", KhmerName = "T1", Specialization = "គណិតវិទ្យា", Status = TeacherStatus.Active },
            new() { Id = 2, EmployeeNumber = "T2", KhmerName = "T2", Specialization = "រូបវិទ្យា គីមី ជីវ", Status = TeacherStatus.Active },
            new() { Id = 3, EmployeeNumber = "T3", KhmerName = "T3", Specialization = "ភាសាខ្មែរ អង់គ្លេស", Status = TeacherStatus.Active },
            new() { Id = 4, EmployeeNumber = "T4", KhmerName = "T4", Specialization = "ប្រវត្តិ ភូមិ សីលធម៌ អប់រំកាយ", Status = TeacherStatus.Active }
        };

        var slots = MoeysTimetableBuilder.BuildTimetables(classes, subjectsByCode, teachers);

        Assert.Equal(64, slots.Count); // 32 periods x 2 high school classes

        // No teacher double-booked in same day/bell slot
        var distinctTeacherTimes = slots.Select(s => (s.DayOfWeek, s.StartTime, s.TeacherId)).Distinct().Count();
        Assert.Equal(slots.Count, distinctTeacherTimes);

        // Every teacher stays within Cambodia's 18-period statutory upper secondary norm
        var loads = slots.GroupBy(s => s.TeacherId).Select(g => g.Count()).ToList();
        Assert.All(loads, count => Assert.InRange(count, 1, MoeysTimetableBuilder.StandardHighSchoolWeeklyHours));
    }

    [Fact]
    public void BuildTimetables_EightSecondaryClassesWith16Teachers_NeverExceeds18HoursPerTeacher()
    {
        var classes = new List<SchoolClass>
        {
            new() { Id = 1, Name = "7A", GradeLevel = "ថ្នាក់ទី៧", RoomNumber = "A-101" },
            new() { Id = 2, Name = "8A", GradeLevel = "ថ្នាក់ទី៨", RoomNumber = "A-102" },
            new() { Id = 3, Name = "9A", GradeLevel = "ថ្នាក់ទី៩", RoomNumber = "A-103" },
            new() { Id = 4, Name = "10A", GradeLevel = "ថ្នាក់ទី១០", RoomNumber = "A-104" },
            new() { Id = 5, Name = "11Sc-A", GradeLevel = "ថ្នាក់ទី១១ វិទ្យាសាស្ត្រ", RoomNumber = "A-105" },
            new() { Id = 6, Name = "11Soc-A", GradeLevel = "ថ្នាក់ទី១១ សង្គម", RoomNumber = "A-106" },
            new() { Id = 7, Name = "12Sc-A", GradeLevel = "ថ្នាក់ទី១២ វិទ្យាសាស្ត្រ", RoomNumber = "A-107" },
            new() { Id = 8, Name = "12Soc-A", GradeLevel = "ថ្នាក់ទី១២ សង្គម", RoomNumber = "A-108" }
        };

        var codes = new[]
        {
            "MATH12", "PHYS12", "CHEM12", "BIO12", "KHM12", "ENG12", "HIST12", "GEO12", "CIV12", "ES12", "ICT12", "PE712",
            "KHM09", "MATH09", "PHYS09", "CHEM09", "BIO09", "ES09", "HIST09", "GEO09", "CIV09", "ENG09"
        };
        var subjectsByCode = codes.Select((c, i) => new Subject
        {
            Id = i + 1,
            Code = c,
            KhmerName = c,
            EnglishName = c,
            IsActive = true
        }).ToDictionary(s => s.Code, s => s);

        var specs = new[]
        {
            "គណិតវិទ្យា", "គណិតវិទ្យា", "គណិតវិទ្យា",
            "ភាសាខ្មែរ", "ភាសាខ្មែរ", "ភាសាខ្មែរ",
            "រូបវិទ្យា", "រូបវិទ្យា",
            "គីមីវិទ្យា",
            "ជីវវិទ្យា",
            "ប្រវត្តិវិទ្យា", "ប្រវត្តិវិទ្យា",
            "ភូមិវិទ្យា",
            "សីលធម៌-ពលរដ្ឋ",
            "ផែនដីវិទ្យា",
            "ភាសាអង់គ្លេស", "ភាសាអង់គ្លេស",
            "អប់រំកាយ និងកីឡា",
            "ពត៌មានវិទ្យា និង STEM"
        };
        var teachers = specs.Select((sp, idx) => new Teacher
        {
            Id = idx + 1,
            EmployeeNumber = $"T-{idx + 1}",
            KhmerName = $"T-{idx + 1}",
            Specialization = sp,
            Status = TeacherStatus.Active
        }).ToList();

        var slots = MoeysTimetableBuilder.BuildTimetables(classes, subjectsByCode, teachers);
        var codeById = subjectsByCode.Values.ToDictionary(s => s.Id, s => s.Code);

        Assert.Equal(248, slots.Count); // 4*30 (Grades 7-10) + 4*32 (Grades 11-12)
        var maxTeacherHours = slots.GroupBy(s => s.TeacherId).Max(g => g.Count());
        Assert.True(maxTeacherHours <= MoeysTimetableBuilder.StandardHighSchoolWeeklyHours, $"Expected <= 18 hours/teacher, got {maxTeacherHours}");

        // Every teacher teaches strictly 1 subject discipline
        foreach (var group in slots.GroupBy(s => s.TeacherId))
        {
            var distinctDisciplines = group
                .Select(s => MoeysTimetableBuilder.GetSubjectDiscipline(codeById[s.SubjectId]))
                .Distinct()
                .ToList();
            Assert.Single(distinctDisciplines);
        }
    }

    [Fact]
    public void GetMoeysQuotas_MatchesCambodianMoeysWeeklyPeriodAllocationByGradeAndTrack()
    {
        var g7 = MoeysTimetableBuilder.GetMoeysQuotas(new SchoolClass { Name = "7A", GradeLevel = "ថ្នាក់ទី៧" }).ToDictionary(x => x.Code, x => x.Periods);
        var g10 = MoeysTimetableBuilder.GetMoeysQuotas(new SchoolClass { Name = "10A", GradeLevel = "ថ្នាក់ទី១០" }).ToDictionary(x => x.Code, x => x.Periods);
        var g12Sci = MoeysTimetableBuilder.GetMoeysQuotas(new SchoolClass { Name = "12Sc-A", GradeLevel = "ថ្នាក់ទី១២ វិទ្យាសាស្ត្រ" }).ToDictionary(x => x.Code, x => x.Periods);
        var g12Soc = MoeysTimetableBuilder.GetMoeysQuotas(new SchoolClass { Name = "12Soc-A", GradeLevel = "ថ្នាក់ទី១២ សង្គម" }).ToDictionary(x => x.Code, x => x.Periods);

        Assert.Equal(30, g7.Values.Sum());
        Assert.Equal(4, g7["ENG09"]);

        Assert.Equal(30, g10.Values.Sum());
        Assert.Equal(4, g10["MATH12"]);
        Assert.Equal(4, g10["KHM12"]);
        Assert.Equal(4, g10["ENG12"]);
        Assert.Equal(2, g10["PHYS12"]);

        Assert.Equal(32, g12Sci.Values.Sum());
        Assert.Equal(6, g12Sci["MATH12"]);
        Assert.Equal(3, g12Sci["KHM12"]);
        Assert.Equal(4, g12Sci["ENG12"]);
        Assert.InRange(g12Sci["PHYS12"], 3, 4);
        Assert.InRange(g12Sci["GEO12"], 1, 2);

        Assert.Equal(32, g12Soc.Values.Sum());
        Assert.Equal(6, g12Soc["KHM12"]);
        Assert.Equal(4, g12Soc["MATH12"]);
        Assert.Equal(4, g12Soc["ENG12"]);
        Assert.InRange(g12Soc["HIST12"], 3, 4);
        Assert.InRange(g12Soc["PHYS12"], 1, 2);
    }
}
