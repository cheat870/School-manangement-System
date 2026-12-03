using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using School.Application.Common;
using School.Application.DTOs;
using School.Application.Services;

namespace School.Api.Controllers;

[ApiController]
[Route("api/v1/students")]
[Authorize]
public class StudentsController : ControllerBase
{
    private readonly StudentService _studentService;

    public StudentsController(StudentService studentService)
    {
        _studentService = studentService;
    }

    private (long? UserId, bool IsTeacherOnly) GetCallerScope()
    {
        var rawId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        long? userId = long.TryParse(rawId, out var parsed) ? parsed : null;
        var isTeacherOnly =
            User.IsInRole("Teacher") &&
            !User.IsInRole("SuperAdmin") &&
            !User.IsInRole("SchoolAdmin") &&
            !User.IsInRole("Principal") &&
            !User.IsInRole("Registrar");
        return (userId, isTeacherOnly);
    }

    [HttpGet]
    public async Task<ActionResult<ApiResponse<PagedResult<StudentDto>>>> GetStudents([FromQuery] StudentFilterDto filter, CancellationToken cancellationToken)
    {
        var (actingUserId, isTeacherOnly) = GetCallerScope();
        var result = await _studentService.GetStudentsAsync(filter, actingUserId, isTeacherOnly, cancellationToken);
        return Ok(result);
    }

    [HttpGet("{id:long}")]
    public async Task<ActionResult<ApiResponse<StudentDto>>> GetStudentById(long id, CancellationToken cancellationToken)
    {
        var (actingUserId, isTeacherOnly) = GetCallerScope();
        var result = await _studentService.GetStudentByIdAsync(id, actingUserId, isTeacherOnly, cancellationToken);
        if (!result.Success)
        {
            return result.Error?.Code == "FORBIDDEN" ? StatusCode(403, result) : NotFound(result);
        }
        return Ok(result);
    }

    [HttpPost]
    [Authorize(Roles = "SuperAdmin,SchoolAdmin,Registrar")]
    public async Task<ActionResult<ApiResponse<StudentDto>>> CreateStudent([FromBody] CreateStudentDto request, CancellationToken cancellationToken)
    {
        var result = await _studentService.CreateStudentAsync(request, cancellationToken);
        if (!result.Success)
        {
            return BadRequest(result);
        }
        return CreatedAtAction(nameof(GetStudentById), new { id = result.Data!.Id }, result);
    }

    [HttpPost("bulk")]
    [Authorize(Roles = "SuperAdmin,SchoolAdmin,Registrar")]
    public async Task<ActionResult<ApiResponse<BulkStudentImportResultDto>>> BulkCreateStudents([FromBody] BulkStudentImportRequestDto request, CancellationToken cancellationToken)
    {
        var result = await _studentService.BulkCreateStudentsAsync(request, cancellationToken);
        if (!result.Success)
        {
            return BadRequest(result);
        }
        return Ok(result);
    }

    [HttpPut("{id:long}")]
    [Authorize(Roles = "SuperAdmin,SchoolAdmin,Registrar")]
    public async Task<ActionResult<ApiResponse<StudentDto>>> UpdateStudent(long id, [FromBody] UpdateStudentDto request, CancellationToken cancellationToken)
    {
        var result = await _studentService.UpdateStudentAsync(id, request, cancellationToken);
        if (!result.Success)
        {
            return BadRequest(result);
        }
        return Ok(result);
    }

    [HttpDelete("{id:long}")]
    [Authorize(Roles = "SuperAdmin,SchoolAdmin")]
    public async Task<ActionResult<ApiResponse<bool>>> DeleteStudent(long id, CancellationToken cancellationToken)
    {
        var result = await _studentService.DeleteStudentAsync(id, cancellationToken);
        if (!result.Success)
        {
            return NotFound(result);
        }
        return Ok(result);
    }

    [HttpDelete("all")]
    [Authorize(Roles = "SuperAdmin,SchoolAdmin")]
    public async Task<ActionResult<ApiResponse<int>>> DeleteAllStudents(CancellationToken cancellationToken)
    {
        var result = await _studentService.DeleteAllStudentsAsync(cancellationToken);
        return Ok(result);
    }

    [HttpPost("{id:long}/photo")]
    [Authorize(Roles = "SuperAdmin,SchoolAdmin,Registrar")]
    public async Task<ActionResult<ApiResponse<StudentDto>>> UploadStudentPhoto(long id, [FromBody] PhotoUploadDto request, CancellationToken cancellationToken)
    {
        var student = await _studentService.GetStudentByIdAsync(id, cancellationToken: cancellationToken);
        if (!student.Success) return NotFound(student);

        var updateDto = new UpdateStudentDto
        {
            KhmerName = student.Data!.KhmerName,
            EnglishName = student.Data!.EnglishName,
            DateOfBirth = student.Data!.DateOfBirth,
            Gender = student.Data!.Gender,
            Phone = student.Data!.Phone,
            Email = student.Data!.Email,
            Address = student.Data!.Address,
            GuardianName = student.Data!.GuardianName,
            GuardianPhone = student.Data!.GuardianPhone,
            GuardianRelationship = student.Data!.GuardianRelationship,
            Status = student.Data!.Status,
            ClassId = student.Data!.CurrentClassId,
            PhotoUrl = request.PhotoUrl
        };

        var result = await _studentService.UpdateStudentAsync(id, updateDto, cancellationToken);
        return Ok(result);
    }
}
