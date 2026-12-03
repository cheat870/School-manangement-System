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
}
