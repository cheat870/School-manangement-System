using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using School.Application.Common;
using School.Application.DTOs;
using School.Application.Services;
using School.Domain.Enums;

namespace School.Api.Controllers;

[ApiController]
[Route("api/v1/teachers")]
[Authorize]
public class TeachersController : ControllerBase
{
    private readonly TeacherService _teacherService;

    public TeachersController(TeacherService teacherService)
    {
        _teacherService = teacherService;
    }

    [HttpGet]
    public async Task<ActionResult<ApiResponse<List<TeacherDto>>>> GetTeachers([FromQuery] string? search, [FromQuery] TeacherStatus? status, CancellationToken cancellationToken)
    {
        var result = await _teacherService.GetTeachersAsync(search, status, cancellationToken);
        return Ok(result);
    }

    [HttpGet("{id:long}")]
    public async Task<ActionResult<ApiResponse<TeacherDto>>> GetTeacherById(long id, CancellationToken cancellationToken)
    {
        var result = await _teacherService.GetTeacherByIdAsync(id, cancellationToken);
        if (!result.Success)
        {
            return NotFound(result);
        }
        return Ok(result);
    }

    [HttpPost]
    [Authorize(Roles = "SuperAdmin,SchoolAdmin,Principal")]
    public async Task<ActionResult<ApiResponse<TeacherDto>>> CreateTeacher([FromBody] CreateTeacherDto request, CancellationToken cancellationToken)
    {
        var result = await _teacherService.CreateTeacherAsync(request, cancellationToken);
        if (!result.Success)
        {
            return BadRequest(result);
        }
        return CreatedAtAction(nameof(GetTeacherById), new { id = result.Data!.Id }, result);
    }

    [HttpPut("{id:long}")]
    [Authorize(Roles = "SuperAdmin,SchoolAdmin,Principal")]
    public async Task<ActionResult<ApiResponse<TeacherDto>>> UpdateTeacher(long id, [FromBody] UpdateTeacherDto request, CancellationToken cancellationToken)
    {
        var result = await _teacherService.UpdateTeacherAsync(id, request, cancellationToken);
        if (!result.Success)
        {
            return BadRequest(result);
        }
        return Ok(result);
    }

    [HttpDelete("{id:long}")]
    [Authorize(Roles = "SuperAdmin,SchoolAdmin,Principal")]
    public async Task<ActionResult<ApiResponse<bool>>> DeleteTeacher(long id, CancellationToken cancellationToken)
    {
        var result = await _teacherService.DeleteTeacherAsync(id, cancellationToken);
        if (!result.Success)
        {
            return NotFound(result);
        }
        return Ok(result);
    }

    [HttpPost("{id:long}/photo")]
    [Authorize(Roles = "SuperAdmin,SchoolAdmin,Principal,Teacher")]
    public async Task<ActionResult<ApiResponse<TeacherDto>>> UploadTeacherPhoto(
        long id,
        [FromBody] PhotoUploadDto request,
        CancellationToken cancellationToken)
    {
        var userIdRaw = User.FindFirstValue(ClaimTypes.NameIdentifier);
        long? actingUserId = long.TryParse(userIdRaw, out var parsed) ? parsed : null;
        var isAdmin = User.IsInRole("SuperAdmin") || User.IsInRole("SchoolAdmin") || User.IsInRole("Principal");

        var result = await _teacherService.UpdateTeacherPhotoAsync(id, request.PhotoUrl, actingUserId, isAdmin, cancellationToken);
        if (!result.Success)
        {
            return result.Error?.Code == "FORBIDDEN" ? StatusCode(403, result) : NotFound(result);
        }
        return Ok(result);
    }

    [HttpGet("password-reset-requests")]
    [Authorize(Roles = "SuperAdmin,SchoolAdmin,Principal")]
    public async Task<ActionResult<ApiResponse<List<PasswordResetNotificationDto>>>> GetPasswordResetRequests(CancellationToken cancellationToken)
    {
        return Ok(await _teacherService.GetPasswordResetRequestsAsync(cancellationToken));
    }

    [HttpPost("password-reset-requests/{notificationId:long}/dismiss")]
    [Authorize(Roles = "SuperAdmin,SchoolAdmin,Principal")]
    public async Task<ActionResult<ApiResponse<bool>>> DismissPasswordResetRequest(long notificationId, CancellationToken cancellationToken)
    {
        var result = await _teacherService.DismissPasswordResetRequestAsync(notificationId, cancellationToken);
        if (!result.Success) return NotFound(result);
        return Ok(result);
    }

    [HttpPost("{id:long}/reset-password")]
    [Authorize(Roles = "SuperAdmin,SchoolAdmin,Principal")]
    public async Task<ActionResult<ApiResponse<ResetTeacherPasswordResultDto>>> ResetTeacherPassword(
        long id,
        [FromBody] AdminResetTeacherPasswordDto? request,
        CancellationToken cancellationToken)
    {
        var result = await _teacherService.ResetTeacherPasswordAsync(id, request?.NewPassword, cancellationToken);
        if (!result.Success)
        {
            return result.Error?.Code == "NOT_FOUND" ? NotFound(result) : BadRequest(result);
        }
        return Ok(result);
    }
}
