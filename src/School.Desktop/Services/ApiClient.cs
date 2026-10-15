using System.Net.Http;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using School.Application.Common;
using School.Application.DTOs;

namespace School.Desktop.Services;

public class ApiClient
{
    private readonly HttpClient _httpClient;
    public string? AccessToken { get; private set; }
    public UserDto? CurrentUser { get; private set; }
    public bool IsAuthenticated => !string.IsNullOrEmpty(AccessToken) && CurrentUser != null;

    public ApiClient(string baseUrl = "http://localhost:5000")
    {
        _httpClient = new HttpClient
        {
            BaseAddress = new Uri(baseUrl)
        };
    }

    public void SetAuthToken(string token, UserDto user)
    {
        AccessToken = token;
        CurrentUser = user;
        _httpClient.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
    }

    public void Logout()
    {
        AccessToken = null;
        CurrentUser = null;
        _httpClient.DefaultRequestHeaders.Authorization = null;
    }

    public async Task<ApiResponse<LoginResponseDto>?> LoginAsync(string username, string password)
    {
        try
        {
            var response = await _httpClient.PostAsJsonAsync("/api/v1/auth/login", new LoginRequestDto
            {
                Username = username,
                Password = password
            });

            var result = await response.Content.ReadFromJsonAsync<ApiResponse<LoginResponseDto>>();
            if (result?.Success == true && result.Data != null)
            {
                SetAuthToken(result.Data.AccessToken, result.Data.User);
            }
            return result;
        }
        catch (Exception ex)
        {
            return ApiResponse<LoginResponseDto>.Fail("NETWORK_ERROR", $"Failed to connect to server: {ex.Message}");
        }
    }

    public async Task<ApiResponse<DashboardStatsDto>?> GetDashboardStatsAsync()
    {
        return await _httpClient.GetFromJsonAsync<ApiResponse<DashboardStatsDto>>("/api/v1/dashboard/stats");
    }

    public async Task<ApiResponse<PagedResult<StudentDto>>?> GetStudentsAsync(string? search = null, int page = 1)
    {
        var url = $"/api/v1/students?search={Uri.EscapeDataString(search ?? "")}&pageNumber={page}&pageSize=20";
        return await _httpClient.GetFromJsonAsync<ApiResponse<PagedResult<StudentDto>>>(url);
    }

    public async Task<ApiResponse<StudentDto>?> CreateStudentAsync(CreateStudentDto dto)
    {
        var response = await _httpClient.PostAsJsonAsync("/api/v1/students", dto);
        return await response.Content.ReadFromJsonAsync<ApiResponse<StudentDto>>();
    }

    public async Task<ApiResponse<List<TeacherDto>>?> GetTeachersAsync()
    {
        return await _httpClient.GetFromJsonAsync<ApiResponse<List<TeacherDto>>>("/api/v1/teachers");
    }

    public async Task<ApiResponse<List<SchoolClassDto>>?> GetClassesAsync()
    {
        return await _httpClient.GetFromJsonAsync<ApiResponse<List<SchoolClassDto>>>("/api/v1/academics/classes");
    }

    public async Task<ApiResponse<List<SubjectDto>>?> GetSubjectsAsync()
    {
        return await _httpClient.GetFromJsonAsync<ApiResponse<List<SubjectDto>>>("/api/v1/academics/subjects");
    }

    public async Task<ApiResponse<List<StudentInvoiceDto>>?> GetInvoicesAsync()
    {
        return await _httpClient.GetFromJsonAsync<ApiResponse<List<StudentInvoiceDto>>>("/api/v1/finance/invoices");
    }

    public async Task<ApiResponse<PaymentDto>?> RecordPaymentAsync(RecordPaymentDto dto)
    {
        var response = await _httpClient.PostAsJsonAsync("/api/v1/finance/payments", dto);
        return await response.Content.ReadFromJsonAsync<ApiResponse<PaymentDto>>();
    }

    public async Task<ApiResponse<List<AnnouncementDto>>?> GetAnnouncementsAsync()
    {
        return await _httpClient.GetFromJsonAsync<ApiResponse<List<AnnouncementDto>>>("/api/v1/announcements");
    }
}
