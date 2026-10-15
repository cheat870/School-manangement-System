using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Mvc.Testing;
using School.Application.Common;
using School.Application.DTOs;
using Xunit;

namespace School.IntegrationTests;

public class AuthAndEndpointIntegrationTests : IClassFixture<WebApplicationFactory<Program>>
{
    private readonly WebApplicationFactory<Program> _factory;
    private readonly HttpClient _client;

    public AuthAndEndpointIntegrationTests(WebApplicationFactory<Program> factory)
    {
        _factory = factory;
        _client = _factory.CreateClient();
    }

    [Fact]
    public async Task GetHealth_AnonymousUser_ReturnsSuccess()
    {
        var response = await _client.GetAsync("/api/v1/settings/health");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var content = await response.Content.ReadFromJsonAsync<ApiResponse<object>>();
        Assert.NotNull(content);
        Assert.True(content.Success);
    }

    [Fact]
    public async Task GetStudents_Unauthenticated_ReturnsUnauthorized()
    {
        var response = await _client.GetAsync("/api/v1/students");
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Login_ValidAdminCredentials_ReturnsTokenAndUserData()
    {
        var loginDto = new LoginRequestDto
        {
            Username = "admin",
            Password = "Admin@123"
        };

        var response = await _client.PostAsJsonAsync("/api/v1/auth/login", loginDto);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var result = await response.Content.ReadFromJsonAsync<ApiResponse<LoginResponseDto>>();
        Assert.NotNull(result);
        Assert.True(result.Success);
        Assert.NotNull(result.Data);
        Assert.False(string.IsNullOrWhiteSpace(result.Data.AccessToken));
        Assert.Equal("admin", result.Data.User.Username);
    }

    [Fact]
    public async Task Login_InvalidPassword_ReturnsBadRequest()
    {
        var loginDto = new LoginRequestDto
        {
            Username = "admin",
            Password = "WrongPassword999!"
        };

        var response = await _client.PostAsJsonAsync("/api/v1/auth/login", loginDto);
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);

        var result = await response.Content.ReadFromJsonAsync<ApiResponse<LoginResponseDto>>();
        Assert.NotNull(result);
        Assert.False(result.Success);
        Assert.Equal("INVALID_CREDENTIALS", result.Error?.Code);
    }
}
