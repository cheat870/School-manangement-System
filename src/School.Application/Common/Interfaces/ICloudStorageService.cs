namespace School.Application.Common.Interfaces;

public interface ICloudStorageService
{
    bool IsConfigured { get; }
    string? LastError { get; }
    Task<bool> UploadDatabaseAsync(string localFilePath, CancellationToken cancellationToken = default);
    Task<bool> DownloadDatabaseAsync(string targetFilePath, CancellationToken cancellationToken = default);
    Task<string?> UploadFileAsync(Stream stream, string fileName, string contentType, CancellationToken cancellationToken = default);
}
