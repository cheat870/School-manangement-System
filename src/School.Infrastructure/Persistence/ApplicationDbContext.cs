using Microsoft.EntityFrameworkCore;
using School.Application.Common.Interfaces;
using School.Domain.Entities;

namespace School.Infrastructure.Persistence;

public class ApplicationDbContext : DbContext, IApplicationDbContext
{
    public ApplicationDbContext(DbContextOptions<ApplicationDbContext> options) : base(options)
    {
    }

    public DbSet<User> Users => Set<User>();
    public DbSet<Role> Roles => Set<Role>();
    public DbSet<Permission> Permissions => Set<Permission>();
    public DbSet<RolePermission> RolePermissions => Set<RolePermission>();
    public DbSet<UserRefreshToken> RefreshTokens => Set<UserRefreshToken>();

    public DbSet<Student> Students => Set<Student>();
    public DbSet<Parent> Parents => Set<Parent>();
    public DbSet<StudentParent> StudentParents => Set<StudentParent>();
    public DbSet<Teacher> Teachers => Set<Teacher>();
    public DbSet<Staff> Staff => Set<Staff>();

    public DbSet<AcademicYear> AcademicYears => Set<AcademicYear>();
    public DbSet<Term> Terms => Set<Term>();
    public DbSet<GradeLevel> GradeLevels => Set<GradeLevel>();
    public DbSet<SchoolClass> SchoolClasses => Set<SchoolClass>();
    public DbSet<Subject> Subjects => Set<Subject>();
    public DbSet<ClassSubject> ClassSubjects => Set<ClassSubject>();
    public DbSet<TeacherAssignment> TeacherAssignments => Set<TeacherAssignment>();
    public DbSet<Enrollment> Enrollments => Set<Enrollment>();
    public DbSet<Timetable> Timetables => Set<Timetable>();
    public DbSet<StudentSubjectEnrollment> StudentSubjectEnrollments => Set<StudentSubjectEnrollment>();

    public DbSet<AttendanceRecord> AttendanceRecords => Set<AttendanceRecord>();
    public DbSet<AttendanceSessionLog> AttendanceSessionLogs => Set<AttendanceSessionLog>();
    public DbSet<Exam> Exams => Set<Exam>();
    public DbSet<GradeRecord> GradeRecords => Set<GradeRecord>();
    public DbSet<GradingScale> GradingScales => Set<GradingScale>();

    public DbSet<FeeCategory> FeeCategories => Set<FeeCategory>();
    public DbSet<StudentInvoice> StudentInvoices => Set<StudentInvoice>();
    public DbSet<InvoiceItem> InvoiceItems => Set<InvoiceItem>();
    public DbSet<Payment> Payments => Set<Payment>();

    public DbSet<Announcement> Announcements => Set<Announcement>();
    public DbSet<Notification> Notifications => Set<Notification>();
    public DbSet<AuditLog> AuditLogs => Set<AuditLog>();
    public DbSet<SchoolSetting> SchoolSettings => Set<SchoolSetting>();
    public DbSet<AdminOtpChallenge> AdminOtpChallenges => Set<AdminOtpChallenge>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        // --- Security ---
        modelBuilder.Entity<User>(entity =>
        {
            entity.HasIndex(u => u.Username).IsUnique();
            entity.HasIndex(u => u.Email).IsUnique();
            entity.Property(u => u.Role).HasConversion<string>();

            entity.HasOne(u => u.Teacher)
                  .WithOne()
                  .HasForeignKey<User>(u => u.TeacherId)
                  .OnDelete(DeleteBehavior.SetNull);

            entity.HasOne(u => u.Student)
                  .WithOne()
                  .HasForeignKey<User>(u => u.StudentId)
                  .OnDelete(DeleteBehavior.SetNull);
        });

        modelBuilder.Entity<RolePermission>(entity =>
        {
            entity.HasKey(rp => new { rp.RoleId, rp.PermissionId });
            entity.HasOne(rp => rp.Role).WithMany(r => r.RolePermissions).HasForeignKey(rp => rp.RoleId);
            entity.HasOne(rp => rp.Permission).WithMany(p => p.RolePermissions).HasForeignKey(rp => rp.PermissionId);
        });

        // --- Students ---
        modelBuilder.Entity<Student>(entity =>
        {
            entity.HasIndex(s => s.AdmissionNumber).IsUnique();
            entity.Property(s => s.Status).HasConversion<string>();
            entity.Property(s => s.Gender).HasConversion<string>();
        });

        modelBuilder.Entity<StudentParent>(entity =>
        {
            entity.HasKey(sp => new { sp.StudentId, sp.ParentId });
            entity.HasOne(sp => sp.Student).WithMany(s => s.StudentParents).HasForeignKey(sp => sp.StudentId);
            entity.HasOne(sp => sp.Parent).WithMany(p => p.StudentParents).HasForeignKey(sp => sp.ParentId);
        });

        modelBuilder.Entity<Teacher>(entity =>
        {
            entity.HasIndex(t => t.EmployeeNumber).IsUnique();
            entity.Property(t => t.Status).HasConversion<string>();
            entity.HasOne(t => t.User)
                  .WithMany()
                  .HasForeignKey(t => t.UserId)
                  .OnDelete(DeleteBehavior.SetNull);
        });

        modelBuilder.Entity<Parent>(entity =>
        {
            entity.HasOne(p => p.User)
                  .WithMany()
                  .HasForeignKey(p => p.UserId)
                  .OnDelete(DeleteBehavior.SetNull);
        });

        // --- Academics ---
        modelBuilder.Entity<AcademicYear>(entity =>
        {
            entity.HasIndex(y => y.Name).IsUnique();
        });

        modelBuilder.Entity<SchoolClass>(entity =>
        {
            entity.HasIndex(c => new { c.Name, c.AcademicYearId }).IsUnique();
            entity.HasOne(c => c.HomeroomTeacher)
                  .WithMany(t => t.HomeroomClasses)
                  .HasForeignKey(c => c.HomeroomTeacherId)
                  .OnDelete(DeleteBehavior.SetNull);
        });

        modelBuilder.Entity<Subject>(entity =>
        {
            entity.HasIndex(s => s.Code).IsUnique();
        });

        modelBuilder.Entity<ClassSubject>(entity =>
        {
            entity.HasIndex(cs => new { cs.ClassId, cs.SubjectId }).IsUnique();
            entity.Property(cs => cs.MaxScore).HasPrecision(7, 2);
        });

        modelBuilder.Entity<Enrollment>(entity =>
        {
            entity.HasIndex(e => new { e.StudentId, e.ClassId }).IsUnique();
            entity.HasIndex(e => new { e.ClassId, e.Status });
            entity.Property(e => e.Status).HasConversion<string>();
        });

        modelBuilder.Entity<StudentSubjectEnrollment>(entity =>
        {
            entity.HasIndex(e => new { e.StudentId, e.SubjectId }).IsUnique();
        });

        // --- Attendance ---
        modelBuilder.Entity<AttendanceRecord>(entity =>
        {
            entity.HasIndex(a => new { a.StudentId, a.ClassId, a.AttendanceDate }).IsUnique();
            entity.HasIndex(a => new { a.ClassId, a.AttendanceDate });
            entity.Property(a => a.Status).HasConversion<string>();
        });

        modelBuilder.Entity<AttendanceSessionLog>(entity =>
        {
            entity.HasIndex(a => new { a.ClassId, a.StudentId, a.AttendanceDate });
            entity.HasIndex(a => new { a.ClassId, a.AttendanceDate });
            entity.Property(a => a.Status).HasConversion<string>();
        });

        // --- Grades ---
        modelBuilder.Entity<Exam>(entity =>
        {
            entity.Property(e => e.MaximumScore).HasPrecision(7, 2);
            entity.Property(e => e.WeightPercentage).HasPrecision(5, 2);
        });

        modelBuilder.Entity<GradeRecord>(entity =>
        {
            entity.HasIndex(g => new { g.ExamId, g.StudentId }).IsUnique();
            entity.HasIndex(g => g.StudentId);
            entity.Property(g => g.Score).HasPrecision(7, 2);
        });

        // --- Finance ---
        modelBuilder.Entity<StudentInvoice>(entity =>
        {
            entity.HasIndex(i => i.InvoiceNumber).IsUnique();
            entity.HasIndex(i => new { i.StudentId, i.Status });
            entity.Property(i => i.Amount).HasPrecision(12, 2);
            entity.Property(i => i.DiscountAmount).HasPrecision(12, 2);
            entity.Property(i => i.TotalAmount).HasPrecision(12, 2);
            entity.Property(i => i.PaidAmount).HasPrecision(12, 2);
            entity.Property(i => i.Status).HasConversion<string>();
        });

        modelBuilder.Entity<InvoiceItem>(entity =>
        {
            entity.Property(ii => ii.UnitPrice).HasPrecision(12, 2);
            entity.Property(ii => ii.TotalPrice).HasPrecision(12, 2);
        });

        modelBuilder.Entity<Payment>(entity =>
        {
            entity.HasIndex(p => p.ReceiptNumber).IsUnique();
            entity.HasIndex(p => p.InvoiceId);
            entity.Property(p => p.Amount).HasPrecision(12, 2);
            entity.Property(p => p.PaymentMethod).HasConversion<string>();

            entity.HasOne(p => p.Invoice)
                  .WithMany(i => i.Payments)
                  .HasForeignKey(p => p.InvoiceId)
                  .OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<AdminOtpChallenge>(entity =>
        {
            entity.HasIndex(c => c.ChallengeToken).IsUnique();
            entity.HasIndex(c => c.UserId);
        });
    }
}
