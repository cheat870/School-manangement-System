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

    [HttpGet("submissions")]
    [Authorize(Roles = "SuperAdmin,SchoolAdmin,Principal")]
    public async Task<ActionResult<ApiResponse<List<GradeSubmissionNotificationDto>>>> GetGradeSubmissions(
        [FromQuery] bool includeRead = false,
        CancellationToken cancellationToken = default)
    {
        var result = await _gradeService.GetSubmittedGradeNotificationsAsync(includeRead, cancellationToken);
        return Ok(result);
    }

    [HttpGet("submission-status")]
    [Authorize(Roles = "SuperAdmin,SchoolAdmin,Principal,Teacher")]
    public async Task<ActionResult<ApiResponse<GradeSubmissionStatusDto>>> GetGradeSubmissionStatus(
        [FromQuery] long classId,
        [FromQuery] string? period = "sem1",
        CancellationToken cancellationToken = default)
    {
        var result = await _gradeService.GetGradeSubmissionStatusAsync(classId, period, cancellationToken);
        return Ok(result);
    }

    [HttpPost("submissions/{notificationId:long}/dismiss")]
    [Authorize(Roles = "SuperAdmin,SchoolAdmin,Principal")]
    public async Task<ActionResult<ApiResponse<bool>>> DismissGradeSubmission(long notificationId, CancellationToken cancellationToken)
    {
        var result = await _gradeService.DismissGradeSubmissionAsync(notificationId, cancellationToken);
        if (!result.Success)
        {
            return NotFound(result);
        }
        return Ok(result);
    }

    [HttpGet("classes/{classId:long}/subject-rules")]
    public async Task<ActionResult<ApiResponse<List<ClassSubjectScoreRuleDto>>>> GetClassSubjectScoreRules(long classId, CancellationToken cancellationToken)
    {
        var result = await _gradeService.GetClassSubjectScoreRulesAsync(classId, cancellationToken);
        if (!result.Success) return NotFound(result);
        return Ok(result);
    }

    [HttpPut("classes/{classId:long}/subject-rules")]
    [Authorize(Roles = "SuperAdmin,SchoolAdmin,Principal")]
    public async Task<ActionResult<ApiResponse<List<ClassSubjectScoreRuleDto>>>> SaveClassSubjectScoreRules(
        long classId,
        [FromBody] SaveClassSubjectScoreRulesDto request,
        CancellationToken cancellationToken)
    {
        var result = await _gradeService.SaveClassSubjectScoreRulesAsync(classId, request, cancellationToken);
        if (!result.Success) return result.Error?.Code == "NOT_FOUND" ? NotFound(result) : BadRequest(result);
        return Ok(result);
    }

    [HttpDelete("classes/{classId:long}/subject-rules")]
    [Authorize(Roles = "SuperAdmin,SchoolAdmin,Principal")]
    public async Task<ActionResult<ApiResponse<List<ClassSubjectScoreRuleDto>>>> ResetClassSubjectScoreRules(long classId, CancellationToken cancellationToken)
    {
        var result = await _gradeService.ResetClassSubjectScoreRulesAsync(classId, cancellationToken);
        if (!result.Success) return NotFound(result);
        return Ok(result);
    }

    [HttpGet("scales")]
    public async Task<ActionResult<ApiResponse<List<GradingScaleDto>>>> GetGradingScales(CancellationToken cancellationToken)
    {
        var result = await _gradeService.GetGradingScalesAsync(cancellationToken);
        return Ok(result);
    }

    [HttpPut("scales")]
    [Authorize(Roles = "SuperAdmin,SchoolAdmin,Principal")]
    public async Task<ActionResult<ApiResponse<List<GradingScaleDto>>>> UpdateGradingScales([FromBody] UpdateGradingScalesDto request, CancellationToken cancellationToken)
    {
        var result = await _gradeService.UpdateGradingScalesAsync(request, cancellationToken);
        if (!result.Success) return BadRequest(result);
        return Ok(result);
    }
}
