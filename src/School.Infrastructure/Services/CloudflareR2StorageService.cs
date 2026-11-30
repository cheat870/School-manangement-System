using Amazon.Runtime;
using Amazon.S3;
using Amazon.S3.Model;
using Microsoft.Data.Sqlite;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using School.Application.Common.Interfaces;

namespace School.Infrastructure.Services;

public class CloudflareR2StorageService : ICloudStorageService, IDisposable
{
    private readonly ILogger<CloudflareR2StorageService> _logger;
    private readonly string? _accountId;
    private readonly string? _accessKeyId;
    private readonly string? _secretAccessKey;
    private readonly string _bucketName;
    private readonly string? _publicDomain;
    private readonly string _databaseKey;

    private IAmazonS3? _s3Client;
    private readonly object _lock = new();

    public CloudflareR2StorageService(IConfiguration configuration, ILogger<CloudflareR2StorageService> logger)
    {
        _logger = logger;
        
        // Read configuration from R2:* or R2__* environment variables
        _accountId = configuration["R2:AccountId"] ?? configuration["R2__AccountId"];
        _accessKeyId = configuration["R2:AccessKeyId"] ?? configuration["R2__AccessKeyId"];
        _secretAccessKey = configuration["R2:SecretAccessKey"] ?? configuration["R2__SecretAccessKey"];
        _bucketName = configuration["R2:BucketName"] ?? configuration["R2__BucketName"] ?? "school-system-data";
        _publicDomain = configuration["R2:PublicDomain"] ?? configuration["R2__PublicDomain"];
        _databaseKey = configuration["R2:DatabaseKey"] ?? configuration["R2__DatabaseKey"] ?? "database/school_dev.db";

        if (IsConfigured)
        {
            _logger.LogInformation("Cloudflare R2 is configured for bucket '{Bucket}' with account '{AccountId}'.", 
                _bucketName, MaskAccountId(_accountId));
        }
        else
        {
            _logger.LogInformation("Cloudflare R2 is not configured. Falling back to local storage.");
        }
    }

    public bool IsConfigured => 
        !string.IsNullOrWhiteSpace(_accountId) &&
        !string.IsNullOrWhiteSpace(_accessKeyId) &&
        !string.IsNullOrWhiteSpace(_secretAccessKey) &&
        !string.IsNullOrWhiteSpace(_bucketName);

    public string? LastError { get; private set; }

    public async Task<bool> UploadDatabaseAsync(string localFilePath, CancellationToken cancellationToken = default)
    {
        LastError = null;
        if (!IsConfigured)
        {
            LastError = "Cloudflare R2 credentials (AccountId, AccessKeyId, SecretAccessKey, BucketName) are missing.";
            return false;
        }

        if (!File.Exists(localFilePath))
        {
            LastError = $"Local database file not found at {localFilePath}.";
            _logger.LogWarning("Local database file not found at {Path}. Upload skipped.", localFilePath);
            return false;
        }

        var tempBackupPath = Path.Combine(Path.GetTempPath(), $"r2_backup_{Guid.NewGuid():N}.db");
        try
        {
            bool snapshotCreated = false;

            // Attempt safe SQLite VACUUM INTO to create an atomic snapshot while avoiding WAL lock contention
            try
            {
                using (var connection = new SqliteConnection($"Data Source={localFilePath};Mode=ReadOnly;"))
                {
                    await connection.OpenAsync(cancellationToken);
                    using var cmd = connection.CreateCommand();
                    cmd.CommandText = $"VACUUM INTO '{tempBackupPath.Replace("'", "''")}';";
                    await cmd.ExecuteNonQueryAsync(cancellationToken);
                }
                snapshotCreated = File.Exists(tempBackupPath);
            }
            catch (Exception ex)
            {
                _logger.LogDebug(ex, "VACUUM INTO failed, falling back to file copy after checkpoint.");
            }

            if (!snapshotCreated)
            {
                // Fallback: passive WAL checkpoint then copy
                try
                {
                    using (var connection = new SqliteConnection($"Data Source={localFilePath};"))
                    {
                        await connection.OpenAsync(cancellationToken);
                        using var cmd = connection.CreateCommand();
                        cmd.CommandText = "PRAGMA wal_checkpoint(PASSIVE);";
                        await cmd.ExecuteNonQueryAsync(cancellationToken);
                    }
                }
                catch { }

                File.Copy(localFilePath, tempBackupPath, overwrite: true);
            }

            var client = GetClient();
            long fileBytes = new FileInfo(tempBackupPath).Length;
            bool success;

            using (var fileStream = File.OpenRead(tempBackupPath))
            {
                var putRequest = new PutObjectRequest
                {
                    BucketName = _bucketName,
                    Key = _databaseKey,
                    InputStream = fileStream,
                    ContentType = "application/x-sqlite3",
                    DisablePayloadSigning = true,
                    DisableDefaultChecksumValidation = true,
                    AutoCloseStream = false
                };

                var response = await client.PutObjectAsync(putRequest, cancellationToken);
                success = response.HttpStatusCode == System.Net.HttpStatusCode.OK;
            }

            if (success)
            {
                _logger.LogInformation("Database synced successfully to Cloudflare R2 ({Bucket}/{Key}, {Bytes} bytes).",
                    _bucketName, _databaseKey, fileBytes);
            }

            return success;
        }
        catch (Exception ex)
        {
            LastError = $"{ex.GetType().Name}: {ex.Message}";
            _logger.LogError(ex, "Failed to upload database to Cloudflare R2: {Message}", ex.Message);
            return false;
        }
        finally
        {
            if (File.Exists(tempBackupPath))
            {
                try { File.Delete(tempBackupPath); } catch { }
            }
        }
    }

    public async Task<bool> DownloadDatabaseAsync(string targetFilePath, CancellationToken cancellationToken = default)
    {
        if (!IsConfigured) return false;

        try
        {
            var client = GetClient();
            var getRequest = new GetObjectRequest
            {
                BucketName = _bucketName,
                Key = _databaseKey
            };

            using var response = await client.GetObjectAsync(getRequest, cancellationToken);

            var targetDir = Path.GetDirectoryName(targetFilePath);
            if (!string.IsNullOrEmpty(targetDir) && !Directory.Exists(targetDir))
            {
                Directory.CreateDirectory(targetDir);
            }

            var tempTarget = targetFilePath + $".r2download_{Guid.NewGuid():N}";
            using (var outputStream = File.Create(tempTarget))
            {
                await response.ResponseStream.CopyToAsync(outputStream, cancellationToken);
            }

            // Clean any old WAL or SHM files so SQLite starts cleanly with downloaded copy
            var walFile = targetFilePath + "-wal";
            var shmFile = targetFilePath + "-shm";
            if (File.Exists(walFile)) try { File.Delete(walFile); } catch { }
            if (File.Exists(shmFile)) try { File.Delete(shmFile); } catch { }

            File.Move(tempTarget, targetFilePath, overwrite: true);

            _logger.LogInformation("Successfully restored database from Cloudflare R2 ({Bucket}/{Key}) into {Path}.",
                _bucketName, _databaseKey, targetFilePath);
            return true;
        }
        catch (AmazonS3Exception ex) when (ex.StatusCode == System.Net.HttpStatusCode.NotFound)
        {
            _logger.LogInformation("Database key '{Key}' not found in Cloudflare R2 bucket '{Bucket}'. Starting with new database.",
                _databaseKey, _bucketName);
            return false;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to download database from Cloudflare R2.");
            return false;
        }
    }

    public async Task<string?> UploadFileAsync(Stream stream, string fileName, string contentType, CancellationToken cancellationToken = default)
    {
        if (!IsConfigured) return null;

        try
        {
            var ext = Path.GetExtension(fileName);
            var uniqueKey = $"uploads/{DateTime.UtcNow:yyyy/MM}/{Guid.NewGuid():N}{ext}";

            var client = GetClient();
            var putRequest = new PutObjectRequest
            {
                BucketName = _bucketName,
                Key = uniqueKey,
                InputStream = stream,
                ContentType = string.IsNullOrWhiteSpace(contentType) ? "application/octet-stream" : contentType,
                DisablePayloadSigning = true,
                DisableDefaultChecksumValidation = true,
                AutoCloseStream = false
            };

            var response = await client.PutObjectAsync(putRequest, cancellationToken);
            if (response.HttpStatusCode != System.Net.HttpStatusCode.OK)
            {
                return null;
            }

            if (!string.IsNullOrWhiteSpace(_publicDomain))
            {
                var baseDomain = _publicDomain.TrimEnd('/');
                if (!baseDomain.StartsWith("http://") && !baseDomain.StartsWith("https://"))
                {
                    baseDomain = "https://" + baseDomain;
                }
                return $"{baseDomain}/{uniqueKey}";
            }

            return uniqueKey;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to upload file '{FileName}' to Cloudflare R2: {Message}", fileName, ex.Message);
            return null;
        }
    }

    private IAmazonS3 GetClient()
    {
        if (_s3Client != null) return _s3Client;

        lock (_lock)
        {
            if (_s3Client != null) return _s3Client;

            var credentials = new BasicAWSCredentials(_accessKeyId, _secretAccessKey);
            var s3Config = new AmazonS3Config
            {
                ServiceURL = $"https://{_accountId}.r2.cloudflarestorage.com",
                ForcePathStyle = true,
                AuthenticationRegion = "auto"
            };
            _s3Client = new AmazonS3Client(credentials, s3Config);
            return _s3Client;
        }
    }

    private static string MaskAccountId(string? id)
    {
        if (string.IsNullOrEmpty(id) || id.Length <= 6) return "***";
        return id[..3] + "..." + id[^3..];
    }

    public void Dispose()
    {
        _s3Client?.Dispose();
    }
}
