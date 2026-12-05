using Microsoft.EntityFrameworkCore;
using School.Domain.Entities;

namespace School.Application.Common.Interfaces;

public interface IApplicationDbContext
{
    DbSet<User> Users { get; }
    DbSet<Role> Roles { get; }
    DbSet<Permission> Permissions { get; }
    DbSet<RolePermission> RolePermissions { get; }
    DbSet<UserRefreshToken> RefreshTokens { get; }

    DbSet<Student> Students { get; }
    DbSet<Parent> Parents { get; }
    DbSet<StudentParent> StudentParents { get; }
    DbSet<Teacher> Teachers { get; }
    DbSet<Staff> Staff { get; }

    DbSet<AcademicYear> AcademicYears { get; }
    DbSet<Term> Terms { get; }
    DbSet<GradeLevel> GradeLevels { get; }
    DbSet<SchoolClass> SchoolClasses { get; }
    DbSet<Subject> Subjects { get; }
    DbSet<ClassSubject> ClassSubjects { get; }
    DbSet<TeacherAssignment> TeacherAssignments { get; }
    DbSet<Enrollment> Enrollments { get; }
    DbSet<Timetable> Timetables { get; }
    DbSet<StudentSubjectEnrollment> StudentSubjectEnrollments { get; }

    DbSet<AttendanceRecord> AttendanceRecords { get; }
    DbSet<AttendanceSessionLog> AttendanceSessionLogs { get; }
    DbSet<Exam> Exams { get; }
    DbSet<GradeRecord> GradeRecords { get; }
    DbSet<GradingScale> GradingScales { get; }

    DbSet<FeeCategory> FeeCategories { get; }
    DbSet<StudentInvoice> StudentInvoices { get; }
    DbSet<InvoiceItem> InvoiceItems { get; }
    DbSet<Payment> Payments { get; }

    DbSet<Announcement> Announcements { get; }
    DbSet<Notification> Notifications { get; }
    DbSet<AuditLog> AuditLogs { get; }
    DbSet<SchoolSetting> SchoolSettings { get; }
    DbSet<AdminOtpChallenge> AdminOtpChallenges { get; }

    Task<int> SaveChangesAsync(CancellationToken cancellationToken = default);
}
