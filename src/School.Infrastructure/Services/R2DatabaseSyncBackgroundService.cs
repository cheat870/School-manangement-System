using Microsoft.Data.Sqlite;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using School.Application.Common.Interfaces;

namespace School.Infrastructure.Services;

public class R2DatabaseSyncBackgroundService : BackgroundService
{
    private readonly ICloudStorageService _cloudStorageService;
    private readonly ILogger<R2DatabaseSyncBackgroundService> _logger;
    private readonly string _localDbPath;
    private readonly TimeSpan _syncInterval;

    public R2DatabaseSyncBackgroundService(
        ICloudStorageService cloudStorageService,
        IConfiguration configuration,
        IHostEnvironment hostEnvironment,
        ILogger<R2DatabaseSyncBackgroundService> logger)
    {
        _cloudStorageService = cloudStorageService;
        _logger = logger;

        // Resolve SQLite DB file path
        var sqliteConnRaw = configuration.GetConnectionString("SqliteConnection") ?? "Data Source=school_dev.db";
        var sqliteBuilder = new SqliteConnectionStringBuilder(sqliteConnRaw);
        var dataSource = sqliteBuilder.DataSource;
        if (!Path.IsPathRooted(dataSource))
        {
            dataSource = Path.GetFullPath(Path.Combine(hostEnvironment.ContentRootPath, dataSource));
        }
        _localDbPath = dataSource;

        // Sync interval in minutes (default 1 minute for fast auto sync)
        var intervalMinutes = configuration.GetValue<int?>("R2:SyncIntervalMinutes") ?? 1;
        _syncInterval = TimeSpan.FromMinutes(Math.Max(1, intervalMinutes));
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        if (!_cloudStorageService.IsConfigured)
        {
            _logger.LogInformation("R2 database sync background service is idle because Cloudflare R2 is not configured.");
            return;
        }

        _logger.LogInformation("R2 database sync background service started. Auto-Sync Interval: {Interval} minutes. Target DB: {Path}",
            _syncInterval.TotalMinutes, _localDbPath);

        // Initial 10s delay then auto-sync
        await Task.Delay(TimeSpan.FromSeconds(10), stoppingToken);

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                if (File.Exists(_localDbPath))
                {
                    _logger.LogDebug("Starting periodic SQLite sync to Cloudflare R2...");
                    await _cloudStorageService.UploadDatabaseAsync(_localDbPath, stoppingToken);
                }
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error occurred during periodic Cloudflare R2 database sync.");
            }

            try
            {
                await Task.Delay(_syncInterval, stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
        }
    }

    public override async Task StopAsync(CancellationToken cancellationToken)
    {
        if (_cloudStorageService.IsConfigured && File.Exists(_localDbPath))
        {
            try
            {
                _logger.LogInformation("Application shutting down: Performing final SQLite database sync to Cloudflare R2...");
                // Use a dedicated cancellation token with a 15-second timeout for the final upload
                using var cts = new CancellationTokenSource(TimeSpan.FromSeconds(15));
                await _cloudStorageService.UploadDatabaseAsync(_localDbPath, cts.Token);
                _logger.LogInformation("Final database sync completed successfully.");
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to perform final database sync during application shutdown.");
            }
        }

        await base.StopAsync(cancellationToken);
    }
}
