using System.Collections.ObjectModel;
using CommunityToolkit.Mvvm.ComponentModel;
using CommunityToolkit.Mvvm.Input;
using School.Application.DTOs;
using School.Desktop.Services;

namespace School.Desktop.ViewModels;

public partial class MainViewModel : ObservableObject
{
    private readonly ApiClient _apiClient;
    public LocalizationService Loc => LocalizationService.Instance;

    [ObservableProperty]
    private bool _isLoggedIn;

    [ObservableProperty]
    private string _loginUsername = "admin";

    [ObservableProperty]
    private string _loginPassword = "Admin@123";

    [ObservableProperty]
    private string _loginErrorMessage = string.Empty;

    [ObservableProperty]
    private string _currentUserName = string.Empty;

    [ObservableProperty]
    private string _currentUserRole = string.Empty;

    [ObservableProperty]
    private string _selectedTab = "Dashboard";

    [ObservableProperty]
    private bool _isLoading;

    // Dashboard Data
    [ObservableProperty]
    private DashboardStatsDto? _dashboardStats;

    // Students Data
    [ObservableProperty]
    private ObservableCollection<StudentDto> _students = new();

    [ObservableProperty]
    private string _studentSearchText = string.Empty;

    // Teachers Data
    [ObservableProperty]
    private ObservableCollection<TeacherDto> _teachers = new();

    // Classes Data
    [ObservableProperty]
    private ObservableCollection<SchoolClassDto> _classes = new();

    // Invoices Data
    [ObservableProperty]
    private ObservableCollection<StudentInvoiceDto> _invoices = new();

    // Announcements
    [ObservableProperty]
    private ObservableCollection<AnnouncementDto> _announcements = new();

    public MainViewModel()
    {
        _apiClient = new ApiClient();
    }

    [RelayCommand]
    public async Task LoginAsync()
    {
        LoginErrorMessage = string.Empty;
        IsLoading = true;

        try
        {
            var res = await _apiClient.LoginAsync(LoginUsername, LoginPassword);
            if (res?.Success == true && res.Data != null)
            {
                IsLoggedIn = true;
                CurrentUserName = res.Data.User.FullNameKhmer;
                CurrentUserRole = res.Data.User.RoleName;
                await LoadAllDataAsync();
            }
            else
            {
                LoginErrorMessage = res?.Error?.Message ?? "Invalid username or password.";
            }
        }
        catch (Exception ex)
        {
            LoginErrorMessage = $"Connection error: {ex.Message}";
        }
        finally
        {
            IsLoading = false;
        }
    }

    [RelayCommand]
    public void Logout()
    {
        _apiClient.Logout();
        IsLoggedIn = false;
        CurrentUserName = string.Empty;
        CurrentUserRole = string.Empty;
        SelectedTab = "Dashboard";
    }

    [RelayCommand]
    public void ToggleLanguage()
    {
        Loc.CurrentLanguage = Loc.CurrentLanguage == "km" ? "en" : "km";
    }

    [RelayCommand]
    public async Task NavigateAsync(string tabName)
    {
        SelectedTab = tabName;
        if (tabName == "Dashboard") await LoadDashboardAsync();
        else if (tabName == "Students") await LoadStudentsAsync();
        else if (tabName == "Teachers") await LoadTeachersAsync();
        else if (tabName == "Classes") await LoadClassesAsync();
        else if (tabName == "Finance") await LoadInvoicesAsync();
        else if (tabName == "Announcements") await LoadAnnouncementsAsync();
    }

    [RelayCommand]
    public async Task SearchStudentsAsync()
    {
        await LoadStudentsAsync();
    }

    private async Task LoadAllDataAsync()
    {
        await LoadDashboardAsync();
        await LoadStudentsAsync();
        await LoadTeachersAsync();
        await LoadClassesAsync();
        await LoadInvoicesAsync();
        await LoadAnnouncementsAsync();
    }

    private async Task LoadDashboardAsync()
    {
        try
        {
            var res = await _apiClient.GetDashboardStatsAsync();
            if (res?.Success == true && res.Data != null)
            {
                DashboardStats = res.Data;
            }
        }
        catch { }
    }

    private async Task LoadStudentsAsync()
    {
        try
        {
            var res = await _apiClient.GetStudentsAsync(StudentSearchText);
            if (res?.Success == true && res.Data != null)
            {
                Students.Clear();
                foreach (var s in res.Data.Items) Students.Add(s);
            }
        }
        catch { }
    }

    private async Task LoadTeachersAsync()
    {
        try
        {
            var res = await _apiClient.GetTeachersAsync();
            if (res?.Success == true && res.Data != null)
            {
                Teachers.Clear();
                foreach (var t in res.Data) Teachers.Add(t);
            }
        }
        catch { }
    }

    private async Task LoadClassesAsync()
    {
        try
        {
            var res = await _apiClient.GetClassesAsync();
            if (res?.Success == true && res.Data != null)
            {
                Classes.Clear();
                foreach (var c in res.Data) Classes.Add(c);
            }
        }
        catch { }
    }

    private async Task LoadInvoicesAsync()
    {
        try
        {
            var res = await _apiClient.GetInvoicesAsync();
            if (res?.Success == true && res.Data != null)
            {
                Invoices.Clear();
                foreach (var inv in res.Data) Invoices.Add(inv);
            }
        }
        catch { }
    }

    private async Task LoadAnnouncementsAsync()
    {
        try
        {
            var res = await _apiClient.GetAnnouncementsAsync();
            if (res?.Success == true && res.Data != null)
            {
                Announcements.Clear();
                foreach (var a in res.Data) Announcements.Add(a);
            }
        }
        catch { }
    }
}
