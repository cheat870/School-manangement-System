using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using School.Application.Common;
using School.Application.DTOs;
using School.Application.Services;

namespace School.Api.Controllers;

[ApiController]
[Route("api/v1/grades")]
[Authorize]
public class GradesController : ControllerBase
{
    private readonly GradeService _gradeService;

    public GradesController(GradeService gradeService)
    {
        _gradeService = gradeService;
    }

    [HttpGet("exams")]
    public async Task<ActionResult<ApiResponse<List<ExamDto>>>> GetExams([FromQuery] long? classId, [FromQuery] long? subjectId, CancellationToken cancellationToken)
    {
        var result = await _gradeService.GetExamsAsync(classId, subjectId, cancellationToken);
        return Ok(result);
    }

    [HttpPost("exams")]
    [Authorize(Roles = "SuperAdmin,SchoolAdmin,Principal,Teacher")]
    public async Task<ActionResult<ApiResponse<ExamDto>>> CreateExam([FromBody] CreateExamDto request, CancellationToken cancellationToken)
    {
        var result = await _gradeService.CreateExamAsync(request, cancellationToken);
        if (!result.Success)
        {
            return BadRequest(result);
        }
        return Ok(result);
    }

    [HttpGet("exams/{examId:long}/records")]
    public async Task<ActionResult<ApiResponse<List<GradeRecordDto>>>> GetGradesByExam(long examId, CancellationToken cancellationToken)
    {
        var result = await _gradeService.GetGradesByExamAsync(examId, cancellationToken);
        if (!result.Success)
        {
            return NotFound(result);
        }
        return Ok(result);
    }

    [HttpPost("bulk")]
    [Authorize(Roles = "SuperAdmin,SchoolAdmin,Principal,Teacher")]
    public async Task<ActionResult<ApiResponse<int>>> BulkSaveGrades([FromBody] BulkSaveGradesDto request, CancellationToken cancellationToken)
    {
        var result = await _gradeService.BulkSaveGradesAsync(request, cancellationToken);
        if (!result.Success)
        {
            return BadRequest(result);
        }
        return Ok(result);
    }

    [HttpGet("students/{studentId:long}/report-card")]
    public async Task<ActionResult<ApiResponse<StudentReportCardDto>>> GetStudentReportCard(long studentId, [FromQuery] string? period, CancellationToken cancellationToken)
    {
        var result = await _gradeService.GetStudentReportCardAsync(studentId, period, cancellationToken);
        if (!result.Success)
        {
            return NotFound(result);
        }
        return Ok(result);
    }

    [HttpPost("student-scores")]
    [Authorize(Roles = "SuperAdmin,SchoolAdmin,Principal,Teacher")]
    public async Task<ActionResult<ApiResponse<StudentReportCardDto>>> UpsertStudentScores([FromBody] UpsertStudentScoresDto request, CancellationToken cancellationToken)
    {
        var result = await _gradeService.UpsertStudentScoresAsync(request, cancellationToken);
        if (!result.Success)
        {
            return BadRequest(result);
        }
        return Ok(result);
    }

    [HttpGet("class-sheet")]
    public async Task<ActionResult<ApiResponse<ClassScoreSheetDto>>> GetClassScoreSheet([FromQuery] long? classId, [FromQuery] string? period, CancellationToken cancellationToken)
    {
        var result = await _gradeService.GetClassScoreSheetAsync(classId, period, cancellationToken);
        return Ok(result);
    }

    [HttpPost("class-sheet")]
    [Authorize(Roles = "SuperAdmin,SchoolAdmin,Principal,Teacher")]
    public async Task<ActionResult<ApiResponse<ClassScoreSheetDto>>> SaveClassScoreSheet([FromBody] SaveClassScoreSheetDto request, CancellationToken cancellationToken)
    {
        var result = await _gradeService.SaveClassScoreSheetAsync(request, cancellationToken);
        if (!result.Success)
        {
            return BadRequest(result);
        }
        return Ok(result);
    }
}
