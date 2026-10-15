using System.ComponentModel;
using System.Runtime.CompilerServices;

namespace School.Desktop.Services;

public class LocalizationService : INotifyPropertyChanged
{
    private static LocalizationService? _instance;
    public static LocalizationService Instance => _instance ??= new LocalizationService();

    private string _currentLanguage = "km"; // "km" or "en"
    public string CurrentLanguage
    {
        get => _currentLanguage;
        set
        {
            if (_currentLanguage != value)
            {
                _currentLanguage = value;
                OnPropertyChanged(string.Empty); // refresh all bindings
            }
        }
    }

    public string AppTitle => _currentLanguage == "km" ? "ប្រព័ន្ធគ្រប់គ្រងសាលារៀន" : "School Management System";
    public string Dashboard => _currentLanguage == "km" ? "ផ្ទាំងព័ត៌មាន (Dashboard)" : "Dashboard";
    public string Students => _currentLanguage == "km" ? "សិស្សានុសិស្ស (Students)" : "Students";
    public string Teachers => _currentLanguage == "km" ? "លោកគ្រូ-អ្នកគ្រូ (Teachers)" : "Teachers";
    public string Classes => _currentLanguage == "km" ? "ថ្នាក់រៀន (Classes)" : "Classes";
    public string Attendance => _currentLanguage == "km" ? "វត្តមាន (Attendance)" : "Attendance";
    public string Grades => _currentLanguage == "km" ? "ពិន្ទុ & ការប្រឡង (Grades)" : "Grades";
    public string Finance => _currentLanguage == "km" ? "ហិរញ្ញវត្ថុ & វិក្កយបត្រ (Finance)" : "Finance";
    public string Announcements => _currentLanguage == "km" ? "សេចក្តីជូនដំណឹង (Notices)" : "Announcements";
    public string Logout => _currentLanguage == "km" ? "ចាកចេញ" : "Logout";
    public string Search => _currentLanguage == "km" ? "ស្វែងរក..." : "Search...";
    public string AddNew => _currentLanguage == "km" ? "+ បន្ថែមថ្មី" : "+ Add New";
    public string TotalStudents => _currentLanguage == "km" ? "ចំនួនសិស្សសរុប" : "Total Students";
    public string TotalTeachers => _currentLanguage == "km" ? "ចំនួនគ្រូសរុប" : "Total Teachers";
    public string TotalClasses => _currentLanguage == "km" ? "ចំនួនថ្នាក់រៀន" : "Total Classes";
    public string AttendanceRate => _currentLanguage == "km" ? "អត្រាវត្តមានថ្ងៃនេះ" : "Today's Attendance";
    public string Revenue => _currentLanguage == "km" ? "ចំណូលសរុប" : "Total Revenue";
    public string Outstanding => _currentLanguage == "km" ? "បំណុលនៅសល់" : "Outstanding Balance";

    public event PropertyChangedEventHandler? PropertyChanged;
    protected void OnPropertyChanged([CallerMemberName] string? propertyName = null)
    {
        PropertyChanged?.Invoke(this, new PropertyChangedEventArgs(propertyName));
    }
}
