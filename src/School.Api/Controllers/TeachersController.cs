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
}
