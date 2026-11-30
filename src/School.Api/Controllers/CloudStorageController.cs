using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.Sqlite;
using School.Application.Common;
using School.Application.Common.Interfaces;

namespace School.Api.Controllers;

[ApiController]
[Route("api/v1/cloud-storage")]
[Authorize]
public class CloudStorageController : ControllerBase
{
    private readonly ICloudStorageService _cloudStorageService;
    private readonly IConfiguration _configuration;
    private readonly IHostEnvironment _environment;
    private readonly ILogger<CloudStorageController> _logger;

    public CloudStorageController(
        ICloudStorageService cloudStorageService,
        IConfiguration configuration,
        IHostEnvironment environment,
        ILogger<CloudStorageController> logger)
    {
        _cloudStorageService = cloudStorageService;
        _configuration = configuration;
        _environment = environment;
        _logger = logger;
    }

    private string GetLocalDbPath()
    {
        var sqliteConnRaw = _configuration.GetConnectionString("SqliteConnection") ?? "Data Source=school_dev.db";
        var sqliteBuilder = new SqliteConnectionStringBuilder(sqliteConnRaw);
        var dataSource = sqliteBuilder.DataSource;
        if (!Path.IsPathRooted(dataSource))
        {
            dataSource = Path.GetFullPath(Path.Combine(_environment.ContentRootPath, dataSource));
        }
        return dataSource;
    }

    [HttpGet("status")]
    public ActionResult<ApiResponse<object>> GetStatus()
    {
        var dbPath = GetLocalDbPath();
        var fileExists = System.IO.File.Exists(dbPath);
        long fileSize = fileExists ? new System.IO.FileInfo(dbPath).Length : 0;
        var bucketName = _configuration["R2:BucketName"] ?? _configuration["R2__BucketName"] ?? "school-system-data";

        var status = new
        {
            isConfigured = _cloudStorageService.IsConfigured,
            provider = "Cloudflare R2",
            bucket = bucketName,
            localDbPath = Path.GetFileName(dbPath),
            localDbExists = fileExists,
            localDbSizeBytes = fileSize,
            serverUtcTime = DateTime.UtcNow
        };

        return Ok(ApiResponse<object>.Ok(status, "Cloud storage status retrieved successfully"));
    }

    [HttpPost("sync")]
    public async Task<ActionResult<ApiResponse<object>>> TriggerSync(CancellationToken cancellationToken)
    {
        if (!_cloudStorageService.IsConfigured)
        {
            return BadRequest(ApiResponse<object>.Fail("NOT_CONFIGURED", "Cloudflare R2 is not configured with valid credentials."));
        }

        var dbPath = GetLocalDbPath();
        if (!System.IO.File.Exists(dbPath))
        {
            return NotFound(ApiResponse<object>.Fail("NOT_FOUND", "Local SQLite database file does not exist."));
        }

        _logger.LogInformation("Manual SQLite database sync triggered via API.");
        var success = await _cloudStorageService.UploadDatabaseAsync(dbPath, cancellationToken);

        if (!success)
        {
            var detail = _cloudStorageService.LastError ?? "Failed to upload database to Cloudflare R2. Check server logs.";
            return StatusCode(500, ApiResponse<object>.Fail("SYNC_FAILED", detail));
        }

        var fileInfo = new System.IO.FileInfo(dbPath);
        return Ok(ApiResponse<object>.Ok(new
        {
            syncedAtUtc = DateTime.UtcNow,
            sizeBytes = fileInfo.Length
        }, "Database synced successfully to Cloudflare R2"));
    }

    [HttpPost("restore")]
    [Authorize(Roles = "SuperAdmin")]
    public async Task<ActionResult<ApiResponse<object>>> TriggerRestore(CancellationToken cancellationToken)
    {
        if (!_cloudStorageService.IsConfigured)
        {
            return BadRequest(ApiResponse<object>.Fail("NOT_CONFIGURED", "Cloudflare R2 is not configured with valid credentials."));
        }

        var dbPath = GetLocalDbPath();
        _logger.LogInformation("Manual SQLite database restore triggered via API.");
        var success = await _cloudStorageService.DownloadDatabaseAsync(dbPath, cancellationToken);

        if (!success)
        {
            return StatusCode(500, ApiResponse<object>.Fail("RESTORE_FAILED", "Failed to restore database from Cloudflare R2. Check server logs."));
        }

        return Ok(ApiResponse<object>.Ok(new
        {
            restoredAtUtc = DateTime.UtcNow
        }, "Database restored successfully from Cloudflare R2"));
    }
}
