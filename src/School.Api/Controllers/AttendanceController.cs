using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using School.Application.Common;
using School.Application.DTOs;
using School.Application.Services;

namespace School.Api.Controllers;

[ApiController]
[Route("api/v1/attendance")]
[Authorize]
public class AttendanceController : ControllerBase
{
    private readonly AttendanceService _attendanceService;

    public AttendanceController(AttendanceService attendanceService)
    {
        _attendanceService = attendanceService;
    }

    [HttpGet]
    public async Task<ActionResult<ApiResponse<List<AttendanceRecordDto>>>> GetAttendanceRecords([FromQuery] AttendanceFilterDto filter, CancellationToken cancellationToken)
    {
        var result = await _attendanceService.GetAttendanceRecordsAsync(filter, cancellationToken);
        return Ok(result);
    }

    [HttpGet("summary")]
    public async Task<ActionResult<ApiResponse<AttendanceSummaryDto>>> GetAttendanceSummary([FromQuery] long? classId, [FromQuery] DateTime? date, CancellationToken cancellationToken)
    {
        var result = await _attendanceService.GetAttendanceSummaryAsync(classId, date, cancellationToken);
        return Ok(result);
    }

    [HttpPost("bulk")]
    [Authorize(Roles = "SuperAdmin,SchoolAdmin,Principal,Teacher")]
    public async Task<ActionResult<ApiResponse<int>>> SaveBulkAttendance([FromBody] BulkAttendanceDto request, CancellationToken cancellationToken)
    {
        var result = await _attendanceService.SaveBulkAttendanceAsync(request, cancellationToken);
        if (!result.Success)
        {
            return BadRequest(result);
        }
        return Ok(result);
    }
}
