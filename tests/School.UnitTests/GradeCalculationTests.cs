using School.Application.Services;
using Xunit;

namespace School.UnitTests;

public class GradeCalculationTests
{
    [Theory]
    [InlineData(95, 100, "A")]
    [InlineData(90, 100, "A")]
    [InlineData(89.9, 100, "B")]
    [InlineData(80, 100, "B")]
    [InlineData(75, 100, "C")]
    [InlineData(65, 100, "D")]
    [InlineData(55, 100, "E")]
    [InlineData(45, 100, "F")]
    [InlineData(0, 100, "F")]
    public void CalculateGradeLetter_ValidScores_ReturnsExpectedGrade(decimal score, decimal maxScore, string expectedGrade)
    {
        var grade = GradeService.CalculateGradeLetter(score, maxScore);
        Assert.Equal(expectedGrade, grade);
    }

    [Fact]
    public void CalculateGradeLetter_ZeroMaxScore_ReturnsF()
    {
        var grade = GradeService.CalculateGradeLetter(50, 0);
        Assert.Equal("F", grade);
    }

    [Fact]
    public void CalculateGradeLetter_ScaledMaxScore50_CalculatesCorrectly()
    {
        // 45 out of 50 = 90% -> A
        var gradeA = GradeService.CalculateGradeLetter(45, 50);
        Assert.Equal("A", gradeA);

        // 35 out of 50 = 70% -> C
        var gradeC = GradeService.CalculateGradeLetter(35, 50);
        Assert.Equal("C", gradeC);
    }
}
