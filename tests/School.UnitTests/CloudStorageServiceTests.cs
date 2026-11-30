using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging.Abstractions;
using School.Infrastructure.Services;
using Xunit;

namespace School.UnitTests;

public class CloudStorageServiceTests
{
    [Fact]
    public void IsConfigured_ReturnsFalse_WhenCredentialsAreMissing()
    {
        var config = new ConfigurationBuilder().Build();
        using var service = new CloudflareR2StorageService(config, NullLogger<CloudflareR2StorageService>.Instance);

        Assert.False(service.IsConfigured);
    }

    [Fact]
    public void IsConfigured_ReturnsTrue_WhenAllRequiredKeysAreProvided()
    {
        var inMemorySettings = new Dictionary<string, string?>
        {
            { "R2:AccountId", "test-account-id-123456" },
            { "R2:AccessKeyId", "test-access-key-id" },
            { "R2:SecretAccessKey", "test-secret-access-key" },
            { "R2:BucketName", "school-system-data" }
        };

        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(inMemorySettings)
            .Build();

        using var service = new CloudflareR2StorageService(config, NullLogger<CloudflareR2StorageService>.Instance);

        Assert.True(service.IsConfigured);
    }

    [Fact]
    public async Task UploadDatabaseAsync_ReturnsFalse_WhenNotConfigured()
    {
        var config = new ConfigurationBuilder().Build();
        using var service = new CloudflareR2StorageService(config, NullLogger<CloudflareR2StorageService>.Instance);

        var result = await service.UploadDatabaseAsync("dummy.db");

        Assert.False(result);
    }

    [Fact]
    public async Task DownloadDatabaseAsync_ReturnsFalse_WhenNotConfigured()
    {
        var config = new ConfigurationBuilder().Build();
        using var service = new CloudflareR2StorageService(config, NullLogger<CloudflareR2StorageService>.Instance);

        var result = await service.DownloadDatabaseAsync("dummy.db");

        Assert.False(result);
    }
}
