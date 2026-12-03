using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using School.Application.Common;
using School.Application.DTOs;
using School.Application.Services;

namespace School.Api.Controllers;

[ApiController]
[Route("api/v1/academics")]
[Authorize]
public class AcademicsController : ControllerBase
{
    private readonly AcademicService _academicService;

    public AcademicsController(AcademicService academicService)
    {
        _academicService = academicService;
    }

    [HttpGet("years")]
    [HttpGet("academic-years")]
    public async Task<ActionResult<ApiResponse<List<AcademicYearDto>>>> GetAcademicYears(CancellationToken cancellationToken)
    {
        var result = await _academicService.GetAcademicYearsAsync(cancellationToken);
        return Ok(result);
    }

    [HttpPost("years")]
    [Authorize(Roles = "SuperAdmin,SchoolAdmin")]
    public async Task<ActionResult<ApiResponse<AcademicYearDto>>> CreateAcademicYear([FromBody] CreateAcademicYearDto request, CancellationToken cancellationToken)
    {
        var result = await _academicService.CreateAcademicYearAsync(request, cancellationToken);
        if (!result.Success) return BadRequest(result);
        return Ok(result);
    }

    [HttpGet("classes")]
    public async Task<ActionResult<ApiResponse<List<SchoolClassDto>>>> GetClasses([FromQuery] int? academicYearId, CancellationToken cancellationToken)
    {
        var result = await _academicService.GetClassesAsync(academicYearId, cancellationToken);
        return Ok(result);
    }

    [HttpPost("classes")]
    [Authorize(Roles = "SuperAdmin,SchoolAdmin,Principal")]
    public async Task<ActionResult<ApiResponse<SchoolClassDto>>> CreateClass([FromBody] CreateSchoolClassDto request, CancellationToken cancellationToken)
    {
        var result = await _academicService.CreateClassAsync(request, cancellationToken);
        if (!result.Success) return BadRequest(result);
        return Ok(result);
    }

    [HttpPut("classes/{id:long}")]
    [Authorize(Roles = "SuperAdmin,SchoolAdmin,Principal")]
    public async Task<ActionResult<ApiResponse<SchoolClassDto>>> UpdateClass(long id, [FromBody] CreateSchoolClassDto request, CancellationToken cancellationToken)
    {
        var result = await _academicService.UpdateClassAsync(id, request, cancellationToken);
        if (!result.Success) return BadRequest(result);
        return Ok(result);
    }

    [HttpDelete("classes/{id:long}")]
    [Authorize(Roles = "SuperAdmin,SchoolAdmin,Principal")]
    public async Task<ActionResult<ApiResponse<bool>>> DeleteClass(long id, CancellationToken cancellationToken)
    {
        var result = await _academicService.DeleteClassAsync(id, cancellationToken);
        if (!result.Success) return BadRequest(result);
        return Ok(result);
    }

    [HttpGet("subjects")]
    public async Task<ActionResult<ApiResponse<List<SubjectDto>>>> GetSubjects(CancellationToken cancellationToken)
    {
        var result = await _academicService.GetSubjectsAsync(cancellationToken);
        return Ok(result);
    }

    [HttpPost("subjects")]
    [Authorize(Roles = "SuperAdmin,SchoolAdmin")]
    public async Task<ActionResult<ApiResponse<SubjectDto>>> CreateSubject([FromBody] CreateSubjectDto request, CancellationToken cancellationToken)
    {
        var result = await _academicService.CreateSubjectAsync(request, cancellationToken);
        if (!result.Success) return BadRequest(result);
        return Ok(result);
    }

    [HttpPut("subjects/{id:long}")]
    [Authorize(Roles = "SuperAdmin,SchoolAdmin,Principal")]
    public async Task<ActionResult<ApiResponse<SubjectDto>>> UpdateSubject(long id, [FromBody] CreateSubjectDto request, CancellationToken cancellationToken)
    {
        var result = await _academicService.UpdateSubjectAsync(id, request, cancellationToken);
        if (!result.Success) return result.Error?.Code == "NOT_FOUND" ? NotFound(result) : BadRequest(result);
        return Ok(result);
    }

    [HttpDelete("subjects/{id:long}")]
    [Authorize(Roles = "SuperAdmin,SchoolAdmin")]
    public async Task<ActionResult<ApiResponse<bool>>> DeleteSubject(long id, CancellationToken cancellationToken)
    {
        var result = await _academicService.DeleteSubjectAsync(id, cancellationToken);
        if (!result.Success) return result.Error?.Code == "NOT_FOUND" ? NotFound(result) : BadRequest(result);
        return Ok(result);
    }

    [HttpPost("enrollments")]
    [Authorize(Roles = "SuperAdmin,SchoolAdmin,Registrar")]
    public async Task<ActionResult<ApiResponse<EnrollmentDto>>> EnrollStudent([FromBody] CreateEnrollmentDto request, CancellationToken cancellationToken)
    {
        var result = await _academicService.EnrollStudentAsync(request, cancellationToken);
        if (!result.Success) return BadRequest(result);
        return Ok(result);
    }

    [HttpPost("promotions/bulk")]
    [Authorize(Roles = "SuperAdmin,SchoolAdmin,Principal,Registrar")]
    public async Task<ActionResult<ApiResponse<BulkPromoteResultDto>>> BulkPromoteStudents([FromBody] BulkPromoteRequestDto request, CancellationToken cancellationToken)
    {
        var result = await _academicService.BulkPromoteStudentsAsync(request, cancellationToken);
        if (!result.Success) return BadRequest(result);
        return Ok(result);
    }

    [HttpGet("classes/{classId:long}/timetable")]
    public async Task<ActionResult<ApiResponse<List<TimetableDto>>>> GetTimetable(long classId, CancellationToken cancellationToken)
    {
        var result = await _academicService.GetTimetableAsync(classId, cancellationToken);
        return Ok(result);
    }

    private bool IsTeacherOnlyCaller() =>
        User.IsInRole("Teacher") &&
        !User.IsInRole("SuperAdmin") &&
        !User.IsInRole("SchoolAdmin") &&
        !User.IsInRole("Principal") &&
        !User.IsInRole("Registrar");

    private async Task<bool> CanAccessTeacherTimetableAsync(long teacherId, CancellationToken cancellationToken)
    {
        if (!IsTeacherOnlyCaller()) return true;
        var rawId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (!long.TryParse(rawId, out var userId)) return false;
        var ownTeacherId = await _academicService.ResolveTeacherIdForUserAsync(userId, cancellationToken);
        return ownTeacherId.HasValue && ownTeacherId.Value == teacherId;
    }

    [HttpGet("teachers/{teacherId:long}/timetable")]
    public async Task<ActionResult<ApiResponse<List<TimetableDto>>>> GetTeacherTimetable(long teacherId, CancellationToken cancellationToken)
    {
        if (!await CanAccessTeacherTimetableAsync(teacherId, cancellationToken))
        {
            return StatusCode(403, ApiResponse<List<TimetableDto>>.Fail("FORBIDDEN", "Teachers can only view their own timetable."));
        }
        var result = await _academicService.GetTeacherTimetableAsync(teacherId, cancellationToken);
        return Ok(result);
    }

    [HttpGet("timetables")]
    public async Task<ActionResult<ApiResponse<List<TimetableDto>>>> GetTimetablesByQuery(
        [FromQuery] long? classId,
        [FromQuery] long? teacherId,
        CancellationToken cancellationToken)
    {
        if (teacherId is > 0)
        {
            if (!await CanAccessTeacherTimetableAsync(teacherId.Value, cancellationToken))
            {
                return StatusCode(403, ApiResponse<List<TimetableDto>>.Fail("FORBIDDEN", "Teachers can only view their own timetable."));
            }
            return Ok(await _academicService.GetTeacherTimetableAsync(teacherId.Value, cancellationToken));
        }

        var result = await _academicService.GetTimetableAsync(classId ?? 0, cancellationToken);
        return Ok(result);
    }

    [HttpPost("timetable")]
    [Authorize(Roles = "SuperAdmin,SchoolAdmin,Principal")]
    public async Task<ActionResult<ApiResponse<TimetableDto>>> CreateTimetableSlot([FromBody] CreateTimetableDto request, CancellationToken cancellationToken)
    {
        var result = await _academicService.CreateTimetableSlotAsync(request, cancellationToken);
        if (!result.Success) return BadRequest(result);
        return Ok(result);
    }

    [HttpPut("timetable/{id:long}")]
    [Authorize(Roles = "SuperAdmin,SchoolAdmin,Principal")]
    public async Task<ActionResult<ApiResponse<TimetableDto>>> UpdateTimetableSlot(long id, [FromBody] CreateTimetableDto request, CancellationToken cancellationToken)
    {
        var result = await _academicService.UpdateTimetableSlotAsync(id, request, cancellationToken);
        if (!result.Success) return BadRequest(result);
        return Ok(result);
    }

    [HttpDelete("timetable/{id:long}")]
    [Authorize(Roles = "SuperAdmin,SchoolAdmin,Principal")]
    public async Task<ActionResult<ApiResponse<bool>>> DeleteTimetableSlot(long id, CancellationToken cancellationToken)
    {
        var result = await _academicService.DeleteTimetableSlotAsync(id, cancellationToken);
        if (!result.Success) return NotFound(result);
        return Ok(result);
    }

    [HttpPost("timetable/generate-moeys")]
    [Authorize(Roles = "SuperAdmin,SchoolAdmin,Principal")]
    public async Task<ActionResult<ApiResponse<int>>> GenerateMoeysTimetables([FromQuery] long? classId = null, CancellationToken cancellationToken = default)
    {
        var result = await _academicService.GenerateMoeysTimetablesAsync(classId, cancellationToken);
        if (!result.Success) return BadRequest(result);
        return Ok(result);
    }

    [HttpGet("students/{studentId:long}/subjects")]
    public async Task<ActionResult<ApiResponse<List<StudentSubjectEnrollmentDto>>>> GetStudentSubjects(long studentId, CancellationToken cancellationToken)
    {
        var result = await _academicService.GetStudentSubjectsAsync(studentId, cancellationToken);
        if (!result.Success) return NotFound(result);
        return Ok(result);
    }

    [HttpPost("students/{studentId:long}/subjects")]
    [Authorize(Roles = "SuperAdmin,SchoolAdmin,Registrar,Student")]
    public async Task<ActionResult<ApiResponse<StudentSubjectEnrollmentDto>>> EnrollStudentSubject(long studentId, [FromBody] EnrollSubjectDto request, CancellationToken cancellationToken)
    {
        var result = await _academicService.EnrollStudentSubjectAsync(studentId, request.SubjectId, cancellationToken);
        if (!result.Success) return BadRequest(result);
        return Ok(result);
    }

    [HttpDelete("students/{studentId:long}/subjects/{subjectId:long}")]
    [Authorize(Roles = "SuperAdmin,SchoolAdmin,Registrar,Student")]
    public async Task<ActionResult<ApiResponse<bool>>> DropStudentSubject(long studentId, long subjectId, CancellationToken cancellationToken)
    {
        var result = await _academicService.DropStudentSubjectAsync(studentId, subjectId, cancellationToken);
        if (!result.Success) return NotFound(result);
        return Ok(result);
    }

    [HttpPost("purge-all")]
    [Authorize(Roles = "SuperAdmin")]
    public async Task<ActionResult<ApiResponse<bool>>> PurgeAllData(CancellationToken cancellationToken)
    {
        var result = await _academicService.PurgeAllDataAsync(cancellationToken);
        return Ok(result);
    }
}
