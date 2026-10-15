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

    public string AppTitle => _currentLanguage == "km" ? "ប្រព័ន្ធគ្រប់គ្រងសាកលវិទ្យាល័យ" : "University Management System";
    public string UniversityName => _currentLanguage == "km" ? "សាកលវិទ្យាល័យភូមិន្ទភ្នំពេញ (RUPP)" : "Royal University of Phnom Penh (RUPP)";
    public string Dashboard => _currentLanguage == "km" ? "ផ្ទាំងព័ត៌មាន (Dashboard)" : "Dashboard";
    public string Students => _currentLanguage == "km" ? "និស្សិត (Students)" : "Students";
    public string Teachers => _currentLanguage == "km" ? "សាស្ត្រាចារ្យ (Faculty & Professors)" : "Professors";
    public string Classes => _currentLanguage == "km" ? "ជំនាញ & ក្រុម (Cohorts)" : "Cohorts";
    public string Attendance => _currentLanguage == "km" ? "វត្តមានម៉ោងបង្រៀន (Attendance)" : "Attendance";
    public string Grades => _currentLanguage == "km" ? "ពិន្ទុ & GPA (Grades)" : "Grades & GPA";
    public string Finance => _currentLanguage == "km" ? "ថ្លៃសិក្សា & ក្រេឌីត (Tuition)" : "Tuition & Fees";
    public string Announcements => _currentLanguage == "km" ? "សេចក្តីជូនដំណឹង (Bulletins)" : "Bulletins";
    public string Logout => _currentLanguage == "km" ? "ចាកចេញ" : "Logout";
    public string Search => _currentLanguage == "km" ? "ស្វែងរក..." : "Search...";
    public string AddNew => _currentLanguage == "km" ? "+ បន្ថែមថ្មី" : "+ Add New";
    public string TotalStudents => _currentLanguage == "km" ? "ចំនួននិស្សិតសរុប" : "Total Students";
    public string TotalTeachers => _currentLanguage == "km" ? "ចំនួនសាស្ត្រាចារ្យ" : "Faculty Members";
    public string TotalClasses => _currentLanguage == "km" ? "ក្រុមជំនាន់សកម្ម" : "Active Cohorts";
    public string AttendanceRate => _currentLanguage == "km" ? "អត្រាវត្តមានថ្ងៃនេះ" : "Lecture Attendance";
    public string Revenue => _currentLanguage == "km" ? "ថ្លៃសិក្សាទទួលបាន" : "Tuition Revenue";
    public string Outstanding => _currentLanguage == "km" ? "បំណុលថ្លៃសិក្សានៅសល់" : "Outstanding Tuition";

    public event PropertyChangedEventHandler? PropertyChanged;
    protected void OnPropertyChanged([CallerMemberName] string? propertyName = null)
    {
        PropertyChanged?.Invoke(this, new PropertyChangedEventArgs(propertyName));
    }
}
