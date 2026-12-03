using Microsoft.EntityFrameworkCore;
using School.Application.Common.Interfaces;
using School.Domain.Entities;
using School.Domain.Enums;

namespace School.Infrastructure.Persistence;

public static class DbInitializer
{
    public static async Task SeedAsync(ApplicationDbContext context, IPasswordHasher passwordHasher)
    {
        // Check if database already initialized
        if (await context.Users.AnyAsync())
        {
            await EnsureSupplementalSecondaryDataAsync(context, passwordHasher);
            return;
        }

        // 1. Seed Roles
        var roleNames = Enum.GetNames<UserRoleType>();
        var roles = new Dictionary<string, Role>();
        foreach (var rName in roleNames)
        {
            var role = new Role
            {
                Name = rName,
                Description = $"{rName} role of High School Management System (ប្រព័ន្ធគ្រប់គ្រងវិទ្យាល័យ)"
            };
            context.Roles.Add(role);
            roles[rName] = role;
        }
        await context.SaveChangesAsync();

        // 2. Seed Permissions
        var permissionCodes = new[]
        {
            ("users.manage", "Manage Users", "Users"),
            ("students.view", "View High School Students", "Students"),
            ("students.create", "Enroll High School Student", "Students"),
            ("students.edit", "Edit Student Record", "Students"),
            ("students.delete", "Delete Student", "Students"),
            ("teachers.view", "View High School Teachers", "Teachers"),
            ("teachers.manage", "Manage Teaching Staff", "Teachers"),
            ("academics.view", "View Curriculum & Classes", "Academics"),
            ("academics.manage", "Manage Tracks & Classes", "Academics"),
            ("attendance.view", "View Attendance", "Attendance"),
            ("attendance.mark", "Mark Attendance", "Attendance"),
            ("grades.view", "View Term Grades & BACII", "Grades"),
            ("grades.entry", "Enter Monthly & Term Grades", "Grades"),
            ("grades.approve", "Approve Report Cards", "Grades"),
            ("finance.view", "View School Contributions", "Finance"),
            ("finance.invoices", "Manage Fee Invoices", "Finance"),
            ("finance.payments", "Record Fee Payments", "Finance"),
            ("reports.view", "View Academic & Report Cards", "Reports"),
            ("announcements.manage", "Manage School Bulletins", "Announcements")
        };

        var permissions = new List<Permission>();
        foreach (var (code, name, mod) in permissionCodes)
        {
            var p = new Permission { Code = code, Name = name, Module = mod };
            context.Permissions.Add(p);
            permissions.Add(p);
        }
        await context.SaveChangesAsync();

        // Map all permissions to SuperAdmin & SchoolAdmin
        foreach (var p in permissions)
        {
            context.RolePermissions.Add(new RolePermission { RoleId = roles[UserRoleType.SuperAdmin.ToString()].Id, PermissionId = p.Id });
            context.RolePermissions.Add(new RolePermission { RoleId = roles[UserRoleType.SchoolAdmin.ToString()].Id, PermissionId = p.Id });
        }

        // Map teacher-specific permissions to Teacher role
        var teacherPermCodes = new HashSet<string>
        {
            "students.view",
            "attendance.view",
            "attendance.mark",
            "grades.view",
            "grades.entry",
            "academics.view",
            "announcements.manage"
        };
        foreach (var p in permissions.Where(x => teacherPermCodes.Contains(x.Code)))
        {
            context.RolePermissions.Add(new RolePermission { RoleId = roles[UserRoleType.Teacher.ToString()].Id, PermissionId = p.Id });
        }
        await context.SaveChangesAsync();

        // 3. Seed Administrator User ONLY (All demo users removed for clean slate)
        var adminUser = new User
        {
            Username = "admin",
            Email = "admin@school.gov.kh",
            PasswordHash = passwordHasher.HashPassword("Admin@123"),
            FullNameKhmer = "នាយកវិទ្យាល័យ",
            FullNameEnglish = "High School Principal",
            Phone = "012345678",
            Role = UserRoleType.SuperAdmin,
            IsActive = true
        };

        context.Users.Add(adminUser);
        await context.SaveChangesAsync();

        // 4. Seed Academic Year & Terms
        var academicYear = new AcademicYear
        {
            Name = "2025-2026",
            StartDate = new DateTime(2025, 10, 1, 0, 0, 0, DateTimeKind.Utc),
            EndDate = new DateTime(2026, 8, 31, 0, 0, 0, DateTimeKind.Utc),
            IsActive = true
        };
        context.AcademicYears.Add(academicYear);
        await context.SaveChangesAsync();

        var term1 = new Term
        {
            AcademicYearId = academicYear.Id,
            Name = "ឆមាសទី១ (Semester 1)",
            StartDate = new DateTime(2025, 10, 1, 0, 0, 0, DateTimeKind.Utc),
            EndDate = new DateTime(2026, 2, 28, 0, 0, 0, DateTimeKind.Utc),
            IsCurrent = true
        };
        var term2 = new Term
        {
            AcademicYearId = academicYear.Id,
            Name = "ឆមាសទី២ (Semester 2)",
            StartDate = new DateTime(2026, 3, 1, 0, 0, 0, DateTimeKind.Utc),
            EndDate = new DateTime(2026, 8, 31, 0, 0, 0, DateTimeKind.Utc),
            IsCurrent = false
        };
        context.Terms.AddRange(term1, term2);
        await context.SaveChangesAsync();

        // Seed Secondary School Grade Levels (អនុវិទ្យាល័យ ថ្នាក់ទី៧-៩ និងវិទ្យាល័យ ថ្នាក់ទី១០-១២)
        var gradeLevels = new[]
        {
            new GradeLevel { Name = "ថ្នាក់ទី៧ (Grade 7 - Lower Secondary)", OrderIndex = 1 },
            new GradeLevel { Name = "ថ្នាក់ទី៨ (Grade 8 - Lower Secondary)", OrderIndex = 2 },
            new GradeLevel { Name = "ថ្នាក់ទី៩ (Grade 9 - Lower Secondary Diploma)", OrderIndex = 3 },
            new GradeLevel { Name = "ថ្នាក់ទី១០ (Grade 10 - Upper Secondary Foundation)", OrderIndex = 4 },
            new GradeLevel { Name = "ថ្នាក់ទី១១ វិទ្យាសាស្ត្រ (Grade 11 - Science Track)", OrderIndex = 5 },
            new GradeLevel { Name = "ថ្នាក់ទី១១ សង្គម (Grade 11 - Social Science Track)", OrderIndex = 6 },
            new GradeLevel { Name = "ថ្នាក់ទី១២ វិទ្យាសាស្ត្រ (Grade 12 - Science Track / BACII)", OrderIndex = 7 },
            new GradeLevel { Name = "ថ្នាក់ទី១២ សង្គម (Grade 12 - Social Science Track / BACII)", OrderIndex = 8 }
        };
        context.GradeLevels.AddRange(gradeLevels);
        await context.SaveChangesAsync();

        // 5. Seed MoEYS Standard Grading Scale (កម្រិតនិទ្ទេសក្រសួងអប់រំ យុវជន និងកីឡា A - F)
        context.GradingScales.AddRange(
            new GradingScale { GradeLetter = "A", MinScore = 90.00m, MaxScore = 100.00m, GradePoint = 4.00m, DescriptionKhmer = "និទ្ទេស ល្អប្រសើរ (A) - ពិន្ទុចាប់ពី ៩០% ឡើងទៅ", DescriptionEnglish = "Excellent" },
            new GradingScale { GradeLetter = "B", MinScore = 80.00m, MaxScore = 89.99m, GradePoint = 3.50m, DescriptionKhmer = "និទ្ទេស ល្អណាស់ (B) - ពិន្ទុចាប់ពី ៨០% ដល់ ៨៩%", DescriptionEnglish = "Very Good" },
            new GradingScale { GradeLetter = "C", MinScore = 70.00m, MaxScore = 79.99m, GradePoint = 3.00m, DescriptionKhmer = "និទ្ទេស ល្អ (C) - ពិន្ទុចាប់ពី ៧០% ដល់ ៧៩%", DescriptionEnglish = "Good" },
            new GradingScale { GradeLetter = "D", MinScore = 60.00m, MaxScore = 69.99m, GradePoint = 2.50m, DescriptionKhmer = "និទ្ទេស មធ្យម (D) - ពិន្ទុចាប់ពី ៦០% ដល់ ៦៩%", DescriptionEnglish = "Fair" },
            new GradingScale { GradeLetter = "E", MinScore = 50.00m, MaxScore = 59.99m, GradePoint = 2.00m, DescriptionKhmer = "និទ្ទេស ខ្សោយ (E) - ពិន្ទុចាប់ពី ៥០% ដល់ ៥៩%", DescriptionEnglish = "Poor" },
            new GradingScale { GradeLetter = "F", MinScore = 0.00m, MaxScore = 49.99m, GradePoint = 0.00m, DescriptionKhmer = "និទ្ទេស ធ្លាក់ (F) - ពិន្ទុក្រោម ៥០%", DescriptionEnglish = "Fail" }
        );
        await context.SaveChangesAsync();

        // 6. Fee Categories
        context.FeeCategories.AddRange(
            new FeeCategory { Name = "ជំនួយឧបត្ថម្ភការសិក្សាពីរដ្ឋ (MoEYS 100% Free Tuition Grant)", Description = "ការអប់រំចំណេះទូទៅកម្រិតវិទ្យាល័យដោយឥតគិតថ្លៃ ឧបត្ថម្ភដោយរដ្ឋាភិបាល", DefaultAmount = 0.00m, IsActive = true },
            new FeeCategory { Name = "កញ្ចប់ថវិកាប្រតិបត្តិការសាលារដ្ឋ (MoEYS PB Grants)", Description = "កញ្ចប់ថវិកាកម្មវិធីសម្រាប់ដំណើរការរដ្ឋបាល និងសម្ភារៈបង្រៀន", DefaultAmount = 30500.00m, IsActive = true }
        );
        await context.SaveChangesAsync();

        // 7. High School Profile Setting
        context.SchoolSettings.Add(new SchoolSetting
        {
            SchoolNameKhmer = "វិទ្យាល័យចំណេះទូទៅ និងបច្ចេកទេស",
            SchoolNameEnglish = "General and Technical High School",
            Address = "រាជធានីភ្នំពេញ ព្រះរាជាណាចក្រកម្ពុជា",
            Phone = "023 888 999",
            Email = "info@school.gov.kh",
            Website = "https://moeys.gov.kh",
            Currency = "USD",
            CurrentAcademicYearId = academicYear.Id
        });
        await context.SaveChangesAsync();

        await EnsureSupplementalSecondaryDataAsync(context, passwordHasher);
    }

    public static async Task PurgeSampleDataAsync(ApplicationDbContext context)
    {
        // Remove sample transactional/dependent data first
        if (await context.GradeRecords.AnyAsync())
        {
            context.GradeRecords.RemoveRange(await context.GradeRecords.ToListAsync());
            await context.SaveChangesAsync();
        }

        if (await context.Exams.AnyAsync())
        {
            context.Exams.RemoveRange(await context.Exams.ToListAsync());
            await context.SaveChangesAsync();
        }

        if (await context.AttendanceRecords.AnyAsync())
        {
            context.AttendanceRecords.RemoveRange(await context.AttendanceRecords.ToListAsync());
            await context.SaveChangesAsync();
        }

        if (await context.Timetables.AnyAsync())
        {
            context.Timetables.RemoveRange(await context.Timetables.ToListAsync());
            await context.SaveChangesAsync();
        }

        if (await context.StudentSubjectEnrollments.AnyAsync())
        {
            context.StudentSubjectEnrollments.RemoveRange(await context.StudentSubjectEnrollments.ToListAsync());
            await context.SaveChangesAsync();
        }

        if (await context.Enrollments.AnyAsync())
        {
            context.Enrollments.RemoveRange(await context.Enrollments.ToListAsync());
            await context.SaveChangesAsync();
        }

        if (await context.Payments.AnyAsync())
        {
            context.Payments.RemoveRange(await context.Payments.ToListAsync());
            await context.SaveChangesAsync();
        }

        if (await context.InvoiceItems.AnyAsync())
        {
            context.InvoiceItems.RemoveRange(await context.InvoiceItems.ToListAsync());
            await context.SaveChangesAsync();
        }

        if (await context.StudentInvoices.AnyAsync())
        {
            context.StudentInvoices.RemoveRange(await context.StudentInvoices.ToListAsync());
            await context.SaveChangesAsync();
        }

        if (await context.StudentParents.AnyAsync())
        {
            context.StudentParents.RemoveRange(await context.StudentParents.ToListAsync());
            await context.SaveChangesAsync();
        }

        if (await context.Parents.AnyAsync())
        {
            context.Parents.RemoveRange(await context.Parents.ToListAsync());
            await context.SaveChangesAsync();
        }

        if (await context.Students.AnyAsync())
        {
            context.Students.RemoveRange(await context.Students.ToListAsync());
            await context.SaveChangesAsync();
        }

        if (await context.TeacherAssignments.AnyAsync())
        {
            context.TeacherAssignments.RemoveRange(await context.TeacherAssignments.ToListAsync());
            await context.SaveChangesAsync();
        }

        if (await context.ClassSubjects.AnyAsync())
        {
            context.ClassSubjects.RemoveRange(await context.ClassSubjects.ToListAsync());
            await context.SaveChangesAsync();
        }

        if (await context.SchoolClasses.AnyAsync())
        {
            context.SchoolClasses.RemoveRange(await context.SchoolClasses.ToListAsync());
            await context.SaveChangesAsync();
        }

        if (await context.Teachers.AnyAsync())
        {
            context.Teachers.RemoveRange(await context.Teachers.ToListAsync());
            await context.SaveChangesAsync();
        }

        if (await context.Staff.AnyAsync())
        {
            context.Staff.RemoveRange(await context.Staff.ToListAsync());
            await context.SaveChangesAsync();
        }

        if (await context.Announcements.AnyAsync())
        {
            context.Announcements.RemoveRange(await context.Announcements.ToListAsync());
            await context.SaveChangesAsync();
        }

        if (await context.Notifications.AnyAsync())
        {
            context.Notifications.RemoveRange(await context.Notifications.ToListAsync());
            await context.SaveChangesAsync();
        }

        if (await context.AuditLogs.AnyAsync())
        {
            context.AuditLogs.RemoveRange(await context.AuditLogs.ToListAsync());
            await context.SaveChangesAsync();
        }

        var demoUsers = await context.Users.Where(u => u.Username != "admin").ToListAsync();
        if (demoUsers.Any())
        {
            context.Users.RemoveRange(demoUsers);
            await context.SaveChangesAsync();
        }
    }

    public static async Task EnsureSupplementalSecondaryDataAsync(ApplicationDbContext context, IPasswordHasher passwordHasher)
    {
        var academicYear = await context.AcademicYears.FirstOrDefaultAsync(y => y.IsActive)
            ?? await context.AcademicYears.FirstOrDefaultAsync();

        if (academicYear == null)
        {
            academicYear = new AcademicYear
            {
                Name = "2025-2026",
                StartDate = new DateTime(2025, 10, 1, 0, 0, 0, DateTimeKind.Utc),
                EndDate = new DateTime(2026, 8, 31, 0, 0, 0, DateTimeKind.Utc),
                IsActive = true
            };
            context.AcademicYears.Add(academicYear);
            await context.SaveChangesAsync();
        }

        // 1. Ensure standard secondary classes exist if none exist
        if (!await context.SchoolClasses.AnyAsync())
        {
            var defaultClasses = new List<SchoolClass>
            {
                new SchoolClass { Name = "ថ្នាក់ទី ៧A", GradeLevel = "ថ្នាក់ទី៧ (Grade 7)", AcademicYearId = academicYear.Id, RoomNumber = "A-101", Capacity = 45 },
                new SchoolClass { Name = "ថ្នាក់ទី ៨A", GradeLevel = "ថ្នាក់ទី៨ (Grade 8)", AcademicYearId = academicYear.Id, RoomNumber = "A-102", Capacity = 45 },
                new SchoolClass { Name = "ថ្នាក់ទី ៩A", GradeLevel = "ថ្នាក់ទី៩ (Grade 9)", AcademicYearId = academicYear.Id, RoomNumber = "A-103", Capacity = 45 },
                new SchoolClass { Name = "ថ្នាក់ទី ១០A", GradeLevel = "ថ្នាក់ទី១០ (Grade 10)", AcademicYearId = academicYear.Id, RoomNumber = "B-201", Capacity = 45 },
                new SchoolClass { Name = "ថ្នាក់ទី ១១ វិទ្យាសាស្ត្រ (11Sc-A)", GradeLevel = "ថ្នាក់ទី១១ វិទ្យាសាស្ត្រ", AcademicYearId = academicYear.Id, RoomNumber = "B-202", Capacity = 40 },
                new SchoolClass { Name = "ថ្នាក់ទី ១១ សង្គម (11Soc-A)", GradeLevel = "ថ្នាក់ទី១១ សង្គម", AcademicYearId = academicYear.Id, RoomNumber = "B-203", Capacity = 40 },
                new SchoolClass { Name = "ថ្នាក់ទី ១២ វិទ្យាសាស្ត្រ (12Sc-A)", GradeLevel = "ថ្នាក់ទី១២ វិទ្យាសាស្ត្រ", AcademicYearId = academicYear.Id, RoomNumber = "C-301", Capacity = 40 },
                new SchoolClass { Name = "ថ្នាក់ទី ១២ សង្គម (12Soc-A)", GradeLevel = "ថ្នាក់ទី១២ សង្គម", AcademicYearId = academicYear.Id, RoomNumber = "C-302", Capacity = 40 },
            };
            context.SchoolClasses.AddRange(defaultClasses);
            await context.SaveChangesAsync();
        }

        // 2. Ensure Teacher role permissions exist
        var teacherRole = await context.Roles
            .Include(r => r.RolePermissions)
            .FirstOrDefaultAsync(r => r.Name == UserRoleType.Teacher.ToString());
        if (teacherRole != null && !teacherRole.RolePermissions.Any())
        {
            var teacherPermCodes = new HashSet<string>
            {
                "students.view",
                "attendance.view",
                "attendance.mark",
                "grades.view",
                "grades.entry",
                "academics.view",
                "announcements.manage"
            };
            var permissions = await context.Permissions
                .Where(p => teacherPermCodes.Contains(p.Code))
                .ToListAsync();
            foreach (var p in permissions)
            {
                context.RolePermissions.Add(new RolePermission { RoleId = teacherRole.Id, PermissionId = p.Id });
            }
            await context.SaveChangesAsync();
        }

        // 3. Ensure default Teacher exists if none exist
        if (!await context.Teachers.AnyAsync())
        {
            var defaultTeacher = new Teacher
            {
                EmployeeNumber = "TEA-2026-0001",
                KhmerName = "សុភាព សុជាតិ",
                EnglishName = "SOPHEAP SOCHEAT",
                Email = "sopheapsocheat4@gmail.com",
                Phone = "0973262369",
                Department = "គណិតវិទ្យា",
                Specialization = "គណិតវិទ្យាថ្នាក់ទី៧-១២",
                HireDate = DateTime.UtcNow,
                Status = TeacherStatus.Active
            };
            context.Teachers.Add(defaultTeacher);
            await context.SaveChangesAsync();

            var teacherUser = await context.Users.FirstOrDefaultAsync(u => u.Email == "sopheapsocheat4@gmail.com" || u.Username == "sopheapsocheat4@gmail.com");
            if (teacherUser == null)
            {
                teacherUser = new User
                {
                    Username = "sopheapsocheat4@gmail.com",
                    Email = "sopheapsocheat4@gmail.com",
                    PasswordHash = passwordHasher.HashPassword("0973262369"),
                    FullNameKhmer = "សុភាព សុជាតិ",
                    FullNameEnglish = "SOPHEAP SOCHEAT",
                    Phone = "0973262369",
                    Role = UserRoleType.Teacher,
                    TeacherId = defaultTeacher.Id,
                    IsActive = true
                };
                context.Users.Add(teacherUser);
                await context.SaveChangesAsync();
            }
            defaultTeacher.UserId = teacherUser.Id;
            await context.SaveChangesAsync();
        }

        // 2. Ensure complete Grades 7-12 Individual Curriculum Subjects exist for selection
        var desiredSubjects = new List<(string Code, string Khmer, string English, int Credits)>
        {
            ("MATH12", "គណិតវិទ្យា (ថ្នាក់ទី១២ វិទ្យាសាស្ត្រ)", "Advanced Mathematics Grade 12 (Science)", 6),
            ("PHYS12", "រូបវិទ្យា (ថ្នាក់ទី១២ វិទ្យាសាស្ត្រ)", "Physics Grade 12 (Science)", 4),
            ("CHEM12", "គីមីវិទ្យា (ថ្នាក់ទី១២ វិទ្យាសាស្ត្រ)", "Chemistry Grade 12 (Science)", 4),
            ("BIO12", "ជីវវិទ្យា (ថ្នាក់ទី១២ វិទ្យាសាស្ត្រ)", "Biology Grade 12 (Science)", 3),
            ("KHM12", "អក្សរសាស្ត្រខ្មែរ (ថ្នាក់ទី១២)", "Khmer Literature Grade 12", 4),
            ("ENG12", "ភាសាអង់គ្លេស (ថ្នាក់ទី១២)", "English Grade 12", 4),
            ("HIST12", "ប្រវត្តិវិទ្យា (ថ្នាក់ទី១២ សង្គម)", "History Grade 12 (Social)", 4),
            ("GEO12", "ភូមិវិទ្យា (ថ្នាក់ទី១២ សង្គម)", "Geography Grade 12 (Social)", 4),
            ("CIV12", "សីលធម៌-ពលរដ្ឋវិជ្ជា (ថ្នាក់ទី១២ សង្គម)", "Civics Grade 12 (Social)", 4),
            ("ES12", "ផែនដីនិងបរិស្ថានវិទ្យា (ថ្នាក់ទី១២ សង្គម)", "Earth & Environmental Science Grade 12 (Social)", 1),
            ("PE712", "អប់រំកាយ និងកីឡា (ទី៧-១២)", "Physical Education & Sports (Grades 7-12)", 2),
            ("ICT12", "ពត៌មានវិទ្យា និង STEM", "Information Technology & STEM (High School)", 2),

            // Lower Secondary Individual Disciplines (ថ្នាក់ទី៧ ដល់ ទី៩)
            ("KHM09", "ភាសាខ្មែរ (អនុវិទ្យាល័យ ៧-៩)", "Khmer Language (Grades 7-9)", 6),
            ("MATH09", "គណិតវិទ្យា (អនុវិទ្យាល័យ ៧-៩)", "Mathematics (Grades 7-9)", 5),
            ("PHYS09", "រូបវិទ្យា (អនុវិទ្យាល័យ ៧-៩)", "Physics (Grades 7-9)", 2),
            ("CHEM09", "គីមីវិទ្យា (អនុវិទ្យាល័យ ៧-៩)", "Chemistry (Grades 7-9)", 2),
            ("BIO09", "ជីវវិទ្យា (អនុវិទ្យាល័យ ៧-៩)", "Biology (Grades 7-9)", 1),
            ("ES09", "ផែនដីវិទ្យា (អនុវិទ្យាល័យ ៧-៩)", "Earth Science (Grades 7-9)", 1),
            ("HIST09", "ប្រវត្តិវិទ្យា (អនុវិទ្យាល័យ ៧-៩)", "History (Grades 7-9)", 2),
            ("GEO09", "ភូមិវិទ្យា (អនុវិទ្យាល័យ ៧-៩)", "Geography (Grades 7-9)", 2),
            ("CIV09", "សីលធម៌-ពលរដ្ឋ (អនុវិទ្យាល័យ ៧-៩)", "Civics & Morality (Grades 7-9)", 2),
            ("ENG09", "ភាសាអង់គ្លេស (អនុវិទ្យាល័យ ៧-៩)", "English (Grades 7-9)", 4)
        };

        var existingSubjects = await context.Subjects.ToListAsync();
        var subjectsByCode = existingSubjects.ToDictionary(s => s.Code, s => s);

        foreach (var ds in desiredSubjects)
        {
            if (!subjectsByCode.TryGetValue(ds.Code, out var subj))
            {
                var newSubj = new Subject
                {
                    Code = ds.Code,
                    KhmerName = ds.Khmer,
                    EnglishName = ds.English,
                    CreditHours = ds.Credits,
                    IsActive = true
                };
                context.Subjects.Add(newSubj);
                subjectsByCode[ds.Code] = newSubj;
            }
            else
            {
                bool modified = false;
                if (subj.KhmerName != ds.Khmer) { subj.KhmerName = ds.Khmer; modified = true; }
                if (subj.EnglishName != ds.English) { subj.EnglishName = ds.English; modified = true; }
                if (subj.CreditHours != ds.Credits) { subj.CreditHours = ds.Credits; modified = true; }
                if (modified) context.Subjects.Update(subj);
            }
        }

        await context.SaveChangesAsync();
    }
}
