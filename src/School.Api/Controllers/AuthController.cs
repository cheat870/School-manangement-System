using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using School.Application.Common;
using School.Application.DTOs;
using School.Application.Services;

namespace School.Api.Controllers;

[ApiController]
[Route("api/v1/auth")]
public class AuthController : ControllerBase
{
    private readonly AuthService _authService;

    public AuthController(AuthService authService)
    {
        _authService = authService;
    }

    [HttpPost("login")]
    [AllowAnonymous]
    public async Task<ActionResult<ApiResponse<LoginResponseDto>>> Login([FromBody] LoginRequestDto request, CancellationToken cancellationToken)
    {
        var userAgent = Request.Headers.UserAgent.ToString();
        var result = await _authService.LoginAsync(request, cancellationToken, userAgent);
        if (!result.Success)
        {
            return BadRequest(result);
        }
        return Ok(result);
    }

    [HttpPost("verify-admin-otp")]
    [AllowAnonymous]
    public async Task<ActionResult<ApiResponse<LoginResponseDto>>> VerifyAdminOtp([FromBody] VerifyAdminOtpRequestDto request, CancellationToken cancellationToken)
    {
        var userAgent = Request.Headers.UserAgent.ToString();
        var result = await _authService.VerifyAdminOtpAsync(request, cancellationToken, userAgent);
        if (!result.Success)
        {
            return BadRequest(result);
        }
        return Ok(result);
    }

    [HttpPost("resend-admin-otp")]
    [AllowAnonymous]
    public async Task<ActionResult<ApiResponse<LoginResponseDto>>> ResendAdminOtp([FromBody] ResendAdminOtpRequestDto request, CancellationToken cancellationToken)
    {
        var result = await _authService.ResendAdminOtpAsync(request, cancellationToken);
        if (!result.Success)
        {
            return BadRequest(result);
        }
        return Ok(result);
    }

    [HttpPost("admin-security-capture")]
    [AllowAnonymous]
    [RequestSizeLimit(4 * 1024 * 1024)]
    public async Task<ActionResult<ApiResponse<bool>>> AdminSecurityCapture(
        [FromForm] string alertToken,
        [FromForm] double? latitude,
        [FromForm] double? longitude,
        [FromForm] double? accuracy,
        [FromForm] IFormFile? photo,
        CancellationToken cancellationToken)
    {
        byte[]? photoBytes = null;
        string? photoName = null;

        if (photo != null && photo.Length > 0)
        {
            if (photo.Length > 2 * 1024 * 1024)
            {
                return BadRequest(ApiResponse<bool>.Fail("FILE_TOO_LARGE", "Snapshot image exceeds 2MB limit."));
            }
            using var ms = new MemoryStream();
            await photo.CopyToAsync(ms, cancellationToken);
            photoBytes = ms.ToArray();
            photoName = string.IsNullOrWhiteSpace(photo.FileName) ? "security_capture.jpg" : Path.GetFileName(photo.FileName);
        }

        var userAgent = Request.Headers.UserAgent.ToString();
        var result = await _authService.ReportAdminSecurityCaptureAsync(
            alertToken,
            photoBytes,
            photoName,
            latitude,
            longitude,
            accuracy,
            userAgent,
            cancellationToken);

        if (!result.Success) return BadRequest(result);
        return Ok(result);
    }

    [HttpPost("refresh-token")]
    [AllowAnonymous]
    public async Task<ActionResult<ApiResponse<LoginResponseDto>>> RefreshToken([FromBody] RefreshTokenRequestDto request, CancellationToken cancellationToken)
    {
        var result = await _authService.RefreshTokenAsync(request, cancellationToken);
        if (!result.Success)
        {
            return Unauthorized(result);
        }
        return Ok(result);
    }

    [HttpPost("logout")]
    [Authorize]
    public async Task<ActionResult<ApiResponse<bool>>> Logout([FromBody] RefreshTokenRequestDto? request, CancellationToken cancellationToken)
    {
        var result = await _authService.LogoutAsync(request?.RefreshToken, cancellationToken);
        return Ok(result);
    }

    [HttpGet("me")]
    [Authorize]
    public async Task<ActionResult<ApiResponse<UserDto>>> GetMe(CancellationToken cancellationToken)
    {
        var result = await _authService.GetMeAsync(cancellationToken);
        if (!result.Success)
        {
            return Unauthorized(result);
        }
        return Ok(result);
    }

    [HttpPost("change-password")]
    [Authorize]
    public async Task<ActionResult<ApiResponse<bool>>> ChangePassword([FromBody] ChangePasswordDto request, CancellationToken cancellationToken)
    {
        var result = await _authService.ChangePasswordAsync(request, cancellationToken);
        if (!result.Success)
        {
            return BadRequest(result);
        }
        return Ok(result);
    }

    [HttpPost("forgot-password-request")]
    [AllowAnonymous]
    public async Task<ActionResult<ApiResponse<bool>>> RequestPasswordReset([FromBody] ForgotPasswordRequestDto request, CancellationToken cancellationToken)
    {
        var result = await _authService.RequestPasswordResetAsync(request, cancellationToken);
        if (!result.Success)
        {
            return BadRequest(result);
        }
        return Ok(result);
    }
}
