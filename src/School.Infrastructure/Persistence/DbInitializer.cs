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
            await EnsureSupplementalSecondaryDataAsync(context);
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
        await context.SaveChangesAsync();

        // 3. Seed Default Users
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

        var accountantUser = new User
        {
            Username = "accountant",
            Email = "finance@school.gov.kh",
            PasswordHash = passwordHasher.HashPassword("Accountant@123"),
            FullNameKhmer = "កែវ សុវណ្ណារ៉ា (Keo Sovannara)",
            FullNameEnglish = "Keo Sovannara (Bursar / គណនេយ្យករ)",
            Phone = "012888999",
            Role = UserRoleType.Accountant,
            IsActive = true
        };

        var registrarUser = new User
        {
            Username = "registrar",
            Email = "registrar@school.gov.kh",
            PasswordHash = passwordHasher.HashPassword("Registrar@123"),
            FullNameKhmer = "លឹម ចរិយា (Lim Chariya)",
            FullNameEnglish = "Lim Chariya (ការិយាល័យសិក្សាធិការ)",
            Phone = "098765432",
            Role = UserRoleType.Registrar,
            IsActive = true
        };

        context.Users.AddRange(adminUser, accountantUser, registrarUser);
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
        var grade7 = new GradeLevel { Name = "ថ្នាក់ទី៧ (Grade 7 - Lower Secondary)", OrderIndex = 1 };
        var grade8 = new GradeLevel { Name = "ថ្នាក់ទី៨ (Grade 8 - Lower Secondary)", OrderIndex = 2 };
        var grade9 = new GradeLevel { Name = "ថ្នាក់ទី៩ (Grade 9 - Lower Secondary Diploma)", OrderIndex = 3 };
        var grade10 = new GradeLevel { Name = "ថ្នាក់ទី១០ (Grade 10 - Upper Secondary Foundation)", OrderIndex = 4 };
        var grade11Sc = new GradeLevel { Name = "ថ្នាក់ទី១១ វិទ្យាសាស្ត្រ (Grade 11 - Science Track)", OrderIndex = 5 };
        var grade11Soc = new GradeLevel { Name = "ថ្នាក់ទី១១ សង្គម (Grade 11 - Social Science Track)", OrderIndex = 6 };
        var grade12Sc = new GradeLevel { Name = "ថ្នាក់ទី១២ វិទ្យាសាស្ត្រ (Grade 12 - Science Track / BACII)", OrderIndex = 7 };
        var grade12Soc = new GradeLevel { Name = "ថ្នាក់ទី១២ សង្គម (Grade 12 - Social Science Track / BACII)", OrderIndex = 8 };
        context.GradeLevels.AddRange(grade7, grade8, grade9, grade10, grade11Sc, grade11Soc, grade12Sc, grade12Soc);
        await context.SaveChangesAsync();

        // 5. Seed Teachers (លោកគ្រូ-អ្នកគ្រូ)
        var teacher1 = new Teacher
        {
            EmployeeNumber = "TCH-2025-001",
            KhmerName = "លោកគ្រូ សុខ វិបុល",
            EnglishName = "Mr. Vibol Sok (M.Ed.)",
            Email = "vibol.sok@school.gov.kh",
            Phone = "012111222",
            Department = "ក្រុមបច្ចេកទេស គណិតវិទ្យា (Math Department)",
            Specialization = "គណិតវិទ្យាថ្នាក់ទី១១-១២ & ត្រៀមប្រឡងបាក់ឌុប",
            Status = TeacherStatus.Active,
            HireDate = new DateTime(2018, 9, 1, 0, 0, 0, DateTimeKind.Utc)
        };

        var teacher2 = new Teacher
        {
            EmployeeNumber = "TCH-2025-002",
            KhmerName = "អ្នកគ្រូ កែវ ចរិយា",
            EnglishName = "Mrs. Chariya Keo",
            Email = "chariya.keo@school.gov.kh",
            Phone = "012333444",
            Department = "ក្រុមបច្ចេកទេស ភាសាខ្មែរ (Khmer Literature Department)",
            Specialization = "អក្សរសាស្ត្រខ្មែរ និងតែងសេចក្តី",
            Status = TeacherStatus.Active,
            HireDate = new DateTime(2016, 10, 1, 0, 0, 0, DateTimeKind.Utc)
        };

        var teacher3 = new Teacher
        {
            EmployeeNumber = "TCH-2025-003",
            KhmerName = "លោកគ្រូ ហេង វុទ្ធី",
            EnglishName = "Mr. Vuthy Heng",
            Email = "vuthy.heng@school.gov.kh",
            Phone = "012555666",
            Department = "ក្រុមបច្ចេកទេស រូបវិទ្យា & គីមីវិទ្យា (Physics & Chemistry)",
            Specialization = "រូបវិទ្យាពិសោធន៍ & STEM",
            Status = TeacherStatus.Active,
            HireDate = new DateTime(2019, 11, 1, 0, 0, 0, DateTimeKind.Utc)
        };

        var teacher4 = new Teacher
        {
            EmployeeNumber = "TCH-2025-004",
            KhmerName = "អ្នកគ្រូ ម៉ម សុភ័ក្ត្រ",
            EnglishName = "Ms. Sopheak Mom",
            Email = "sopheak.mom@school.gov.kh",
            Phone = "012777888",
            Department = "ក្រុមបច្ចេកទេស ភាសាបរទេស (English Department)",
            Specialization = "ភាសាអង់គ្លេសទូទៅ & IELTS Prep",
            Status = TeacherStatus.Active,
            HireDate = new DateTime(2021, 1, 15, 0, 0, 0, DateTimeKind.Utc)
        };

        context.Teachers.AddRange(teacher1, teacher2, teacher3, teacher4);
        await context.SaveChangesAsync();

        // Create Teacher user
        var teacherUser = new User
        {
            Username = "teacher.sok",
            Email = "vibol.sok@school.gov.kh",
            PasswordHash = passwordHasher.HashPassword("Teacher@123"),
            FullNameKhmer = "លោកគ្រូ សុខ វិបុល",
            FullNameEnglish = "Mr. Vibol Sok",
            Phone = "012111222",
            Role = UserRoleType.Teacher,
            IsActive = true,
            TeacherId = teacher1.Id
        };
        context.Users.Add(teacherUser);
        await context.SaveChangesAsync();
        teacher1.UserId = teacherUser.Id;
        await context.SaveChangesAsync();

        // 6. Seed Classes (អនុវិទ្យាល័យ ៧-៩ និងវិទ្យាល័យ ១០-១២)
        var class12ScA = new SchoolClass
        {
            Name = "12Sc-A",
            GradeLevel = "ថ្នាក់ទី១២ វិទ្យាសាស្ត្រ (Grade 12 Science - BACII)",
            AcademicYearId = academicYear.Id,
            HomeroomTeacherId = teacher1.Id,
            RoomNumber = "បន្ទប់ 301",
            Capacity = 40
        };

        var class12SocA = new SchoolClass
        {
            Name = "12Soc-A",
            GradeLevel = "ថ្នាក់ទី១២ សង្គម (Grade 12 Social Science - BACII)",
            AcademicYearId = academicYear.Id,
            HomeroomTeacherId = teacher2.Id,
            RoomNumber = "បន្ទប់ 302",
            Capacity = 42
        };

        var class11ScA = new SchoolClass
        {
            Name = "11Sc-A",
            GradeLevel = "ថ្នាក់ទី១១ វិទ្យាសាស្ត្រ (Grade 11 Science)",
            AcademicYearId = academicYear.Id,
            HomeroomTeacherId = teacher3.Id,
            RoomNumber = "បន្ទប់ 201",
            Capacity = 38
        };

        var class11SocA = new SchoolClass
        {
            Name = "11Soc-A",
            GradeLevel = "ថ្នាក់ទី១១ សង្គម (Grade 11 Social Science)",
            AcademicYearId = academicYear.Id,
            HomeroomTeacherId = teacher4.Id,
            RoomNumber = "បន្ទប់ 202",
            Capacity = 38
        };

        var class10A = new SchoolClass
        {
            Name = "10A",
            GradeLevel = "ថ្នាក់ទី១០ (Grade 10 Foundation)",
            AcademicYearId = academicYear.Id,
            HomeroomTeacherId = teacher4.Id,
            RoomNumber = "បន្ទប់ 104",
            Capacity = 45
        };

        var class9A = new SchoolClass
        {
            Name = "9A",
            GradeLevel = "ថ្នាក់ទី៩ (Grade 9 - Lower Secondary Diploma)",
            AcademicYearId = academicYear.Id,
            HomeroomTeacherId = teacher2.Id,
            RoomNumber = "បន្ទប់ 103",
            Capacity = 45
        };

        var class8A = new SchoolClass
        {
            Name = "8A",
            GradeLevel = "ថ្នាក់ទី៨ (Grade 8 - Lower Secondary)",
            AcademicYearId = academicYear.Id,
            HomeroomTeacherId = teacher3.Id,
            RoomNumber = "បន្ទប់ 102",
            Capacity = 45
        };

        var class7A = new SchoolClass
        {
            Name = "7A",
            GradeLevel = "ថ្នាក់ទី៧ (Grade 7 - Lower Secondary)",
            AcademicYearId = academicYear.Id,
            HomeroomTeacherId = teacher4.Id,
            RoomNumber = "បន្ទប់ 101",
            Capacity = 45
        };

        context.SchoolClasses.AddRange(class12ScA, class12SocA, class11ScA, class11SocA, class10A, class9A, class8A, class7A);
        await context.SaveChangesAsync();

        // 7. Seed High School Subjects (មុខវិជ្ជាវិទ្យាល័យ)
        var subMath = new Subject { Code = "MATH12", KhmerName = "គណិតវិទ្យា (ថ្នាក់ទី១២)", EnglishName = "Advanced Mathematics Grade 12", CreditHours = 6, IsActive = true };
        var subPhys = new Subject { Code = "PHYS12", KhmerName = "រូបវិទ្យា (ថ្នាក់ទី១២)", EnglishName = "Physics Grade 12", CreditHours = 4, IsActive = true };
        var subChem = new Subject { Code = "CHEM12", KhmerName = "គីមីវិទ្យា (ថ្នាក់ទី១២)", EnglishName = "Chemistry Grade 12", CreditHours = 4, IsActive = true };
        var subBio = new Subject { Code = "BIO12", KhmerName = "ជីវវិទ្យា (ថ្នាក់ទី១២)", EnglishName = "Biology Grade 12", CreditHours = 4, IsActive = true };
        var subKhm = new Subject { Code = "KHM12", KhmerName = "អក្សរសាស្ត្រខ្មែរ (ថ្នាក់ទី១២)", EnglishName = "Khmer Literature Grade 12", CreditHours = 5, IsActive = true };
        var subHist = new Subject { Code = "HIST12", KhmerName = "ប្រវត្តិវិទ្យា (ថ្នាក់ទី១២)", EnglishName = "History Grade 12", CreditHours = 3, IsActive = true };
        var subEng = new Subject { Code = "ENG12", KhmerName = "ភាសាអង់គ្លេស (ថ្នាក់ទី១២)", EnglishName = "English Grade 12", CreditHours = 3, IsActive = true };
        var subIct = new Subject { Code = "ICT12", KhmerName = "ពត៌មានវិទ្យា និង STEM", EnglishName = "ICT & STEM Education", CreditHours = 2, IsActive = true };

        context.Subjects.AddRange(subMath, subPhys, subChem, subBio, subKhm, subHist, subEng, subIct);
        await context.SaveChangesAsync();

        // Assign Teachers to Classes & Subjects
        context.TeacherAssignments.AddRange(
            new TeacherAssignment { TeacherId = teacher1.Id, ClassId = class12ScA.Id, SubjectId = subMath.Id, AcademicYearId = academicYear.Id },
            new TeacherAssignment { TeacherId = teacher2.Id, ClassId = class12ScA.Id, SubjectId = subKhm.Id, AcademicYearId = academicYear.Id },
            new TeacherAssignment { TeacherId = teacher3.Id, ClassId = class12ScA.Id, SubjectId = subPhys.Id, AcademicYearId = academicYear.Id },
            new TeacherAssignment { TeacherId = teacher4.Id, ClassId = class12ScA.Id, SubjectId = subEng.Id, AcademicYearId = academicYear.Id }
        );
        await context.SaveChangesAsync();

        // 8. Seed Students (សិស្សអនុវិទ្យាល័យ ៧-៩ និងវិទ្យាល័យ ១០-១២)
        var students = new List<Student>
        {
            new()
            {
                AdmissionNumber = "SEC-2025-001",
                KhmerName = "ចាន់ តារា",
                EnglishName = "Chan Dara",
                DateOfBirth = new DateTime(2008, 5, 12, 0, 0, 0, DateTimeKind.Utc),
                Gender = Gender.Male,
                Phone = "011223344",
                Email = "dara.chan@school.gov.kh",
                Address = "ភូមិ១ សង្កាត់ជ័យជំនះ ខណ្ឌដូនពេញ រាជធានីភ្នំពេញ",
                GuardianName = "ចាន់ សុវណ្ណ (Chan Sovann)",
                GuardianPhone = "012998877",
                GuardianRelationship = "ឪពុក (Father)",
                Status = StudentStatus.Active
            },
            new()
            {
                AdmissionNumber = "SEC-2025-002",
                KhmerName = "រ័ត្ន ធីតា",
                EnglishName = "Roth Thida",
                DateOfBirth = new DateTime(2008, 8, 20, 0, 0, 0, DateTimeKind.Utc),
                Gender = Gender.Female,
                Phone = "011556677",
                Email = "thida.roth@school.gov.kh",
                Address = "ភូមិ៣ សង្កាត់ទឹកល្អក់១ ខណ្ឌទួលគោក រាជធានីភ្នំពេញ",
                GuardianName = "រ័ត្ន វិសាល (Roth Visal)",
                GuardianPhone = "012445566",
                GuardianRelationship = "ឪពុក (Father)",
                Status = StudentStatus.Active
            },
            new()
            {
                AdmissionNumber = "SEC-2025-003",
                KhmerName = "ម៉ៅ វីរៈ",
                EnglishName = "Mao Virak",
                DateOfBirth = new DateTime(2008, 3, 15, 0, 0, 0, DateTimeKind.Utc),
                Gender = Gender.Male,
                Phone = "011889900",
                Email = "virak.mao@school.gov.kh",
                Address = "ភូមិ៤ សង្កាត់ទន្លេបាសាក់ ខណ្ឌចំការមន រាជធានីភ្នំពេញ",
                GuardianName = "ម៉ៅ សុផល (Mao Sophal)",
                GuardianPhone = "012223311",
                GuardianRelationship = "ឪពុក (Father)",
                Status = StudentStatus.Active
            },
            new()
            {
                AdmissionNumber = "SEC-2025-004",
                KhmerName = "ហេង ចិន្តា",
                EnglishName = "Heng Chenda",
                DateOfBirth = new DateTime(2008, 11, 2, 0, 0, 0, DateTimeKind.Utc),
                Gender = Gender.Female,
                Phone = "011334455",
                Email = "chenda.heng@school.gov.kh",
                Address = "ភូមិ២ សង្កាត់បឹងកេងកង១ ខណ្ឌបឹងកេងកង រាជធានីភ្នំពេញ",
                GuardianName = "ហេង សំបូរ (Heng Sambath)",
                GuardianPhone = "012332211",
                GuardianRelationship = "ម្តាយ (Mother)",
                Status = StudentStatus.Active
            },
            new()
            {
                AdmissionNumber = "SEC-2025-005",
                KhmerName = "ស៊ុន សុភា",
                EnglishName = "Sun Sophear",
                DateOfBirth = new DateTime(2009, 4, 18, 0, 0, 0, DateTimeKind.Utc),
                Gender = Gender.Female,
                Phone = "011778899",
                Email = "sophear.sun@school.gov.kh",
                Address = "ភូមិ៥ សង្កាត់ភ្នំពេញថ្មី ខណ្ឌសែនសុខ រាជធានីភ្នំពេញ",
                GuardianName = "ស៊ុន សុភាព (Sun Sopheap)",
                GuardianPhone = "012776655",
                GuardianRelationship = "ឪពុក (Father)",
                Status = StudentStatus.Active
            },
            new()
            {
                AdmissionNumber = "SEC-2025-006",
                KhmerName = "ជា សុភ័ក្ត្រ",
                EnglishName = "Chea Sopheak",
                DateOfBirth = new DateTime(2010, 1, 25, 0, 0, 0, DateTimeKind.Utc),
                Gender = Gender.Male,
                Phone = "011990011",
                Email = "sopheak.chea@school.gov.kh",
                Address = "ភូមិ១ សង្កាត់ជ្រោយចង្វារ ខណ្ឌជ្រោយចង្វារ រាជធានីភ្នំពេញ",
                GuardianName = "ជា វ៉ាន់នី (Chea Vanny)",
                GuardianPhone = "012990088",
                GuardianRelationship = "ម្តាយ (Mother)",
                Status = StudentStatus.Active
            },
            new()
            {
                AdmissionNumber = "SEC-2025-007",
                KhmerName = "សុខ វិសាល",
                EnglishName = "Sok Visal",
                DateOfBirth = new DateTime(2011, 6, 14, 0, 0, 0, DateTimeKind.Utc),
                Gender = Gender.Male,
                Phone = "012443322",
                Email = "visal.sok@school.gov.kh",
                Address = "ភូមិ២ សង្កាត់ផ្សារដេប៉ូ២ ខណ្ឌទួលគោក រាជធានីភ្នំពេញ",
                GuardianName = "សុខ សម្បត្តិ (Sok Sambath)",
                GuardianPhone = "012556677",
                GuardianRelationship = "ឪពុក (Father)",
                Status = StudentStatus.Active
            },
            new()
            {
                AdmissionNumber = "SEC-2025-008",
                KhmerName = "កែវ មុនី",
                EnglishName = "Keo Mony",
                DateOfBirth = new DateTime(2012, 9, 8, 0, 0, 0, DateTimeKind.Utc),
                Gender = Gender.Female,
                Phone = "017887766",
                Email = "mony.keo@school.gov.kh",
                Address = "ភូមិ៣ សង្កាត់បឹងកក់២ ខណ្ឌទួលគោក រាជធានីភ្នំពេញ",
                GuardianName = "កែវ ប៊ុនធឿន (Keo Bunthoeun)",
                GuardianPhone = "012334411",
                GuardianRelationship = "ឪពុក (Father)",
                Status = StudentStatus.Active
            },
            new()
            {
                AdmissionNumber = "SEC-2025-009",
                KhmerName = "លឹម ធីតា",
                EnglishName = "Lim Thida",
                DateOfBirth = new DateTime(2013, 2, 19, 0, 0, 0, DateTimeKind.Utc),
                Gender = Gender.Female,
                Phone = "015998811",
                Email = "thida.lim@school.gov.kh",
                Address = "ភូមិ៤ សង្កាត់ស្រះចក ខណ្ឌដូនពេញ រាជធានីភ្នំពេញ",
                GuardianName = "លឹម សារ៉េត (Lim Sareth)",
                GuardianPhone = "012667788",
                GuardianRelationship = "ម្តាយ (Mother)",
                Status = StudentStatus.Active
            }
        };

        context.Students.AddRange(students);
        await context.SaveChangesAsync();

        // Create student portal account
        var studentUser = new User
        {
            Username = "student.dara",
            Email = "dara.chan@school.gov.kh",
            PasswordHash = passwordHasher.HashPassword("Student@123"),
            FullNameKhmer = "ចាន់ តារា",
            FullNameEnglish = "Chan Dara",
            Phone = "011223344",
            Role = UserRoleType.Student,
            IsActive = true,
            StudentId = students[0].Id
        };
        context.Users.Add(studentUser);
        await context.SaveChangesAsync();

        // Create parent account
        var parentUser = new User
        {
            Username = "parent.sovann",
            Email = "sovann.parent@school.gov.kh",
            PasswordHash = passwordHasher.HashPassword("Parent@123"),
            FullNameKhmer = "ចាន់ សុវណ្ណ",
            FullNameEnglish = "Chan Sovann",
            Phone = "012998877",
            Role = UserRoleType.Parent,
            IsActive = true
        };
        context.Users.Add(parentUser);
        await context.SaveChangesAsync();

        // 9. Secondary School Enrollments (អនុវិទ្យាល័យ & វិទ្យាល័យ)
        context.Enrollments.AddRange(
            new Enrollment { StudentId = students[0].Id, ClassId = class12ScA.Id, AcademicYearId = academicYear.Id, EnrolledAt = DateTime.UtcNow },
            new Enrollment { StudentId = students[1].Id, ClassId = class12ScA.Id, AcademicYearId = academicYear.Id, EnrolledAt = DateTime.UtcNow },
            new Enrollment { StudentId = students[2].Id, ClassId = class12SocA.Id, AcademicYearId = academicYear.Id, EnrolledAt = DateTime.UtcNow },
            new Enrollment { StudentId = students[3].Id, ClassId = class11ScA.Id, AcademicYearId = academicYear.Id, EnrolledAt = DateTime.UtcNow },
            new Enrollment { StudentId = students[4].Id, ClassId = class11SocA.Id, AcademicYearId = academicYear.Id, EnrolledAt = DateTime.UtcNow },
            new Enrollment { StudentId = students[5].Id, ClassId = class10A.Id, AcademicYearId = academicYear.Id, EnrolledAt = DateTime.UtcNow },
            new Enrollment { StudentId = students[6].Id, ClassId = class9A.Id, AcademicYearId = academicYear.Id, EnrolledAt = DateTime.UtcNow },
            new Enrollment { StudentId = students[7].Id, ClassId = class8A.Id, AcademicYearId = academicYear.Id, EnrolledAt = DateTime.UtcNow },
            new Enrollment { StudentId = students[8].Id, ClassId = class7A.Id, AcademicYearId = academicYear.Id, EnrolledAt = DateTime.UtcNow }
        );
        await context.SaveChangesAsync();

        // 10. Public High School Operational Grants & Free Tuition (សាលារដ្ឋមិនបង់ថ្លៃសិក្សាទេ)
        var feeFreeTuition = new FeeCategory { Name = "ជំនួយឧបត្ថម្ភការសិក្សាពីរដ្ឋ (MoEYS 100% Free Tuition Grant)", Description = "ការអប់រំចំណេះទូទៅកម្រិតវិទ្យាល័យដោយឥតគិតថ្លៃ ឧបត្ថម្ភដោយរដ្ឋាភិបាល", DefaultAmount = 0.00m, IsActive = true };
        var feePbAdmin = new FeeCategory { Name = "ថវិកាកម្មវិធីរដ្ឋ PB សម្រាប់ដំណើរការសាលា (MoEYS Operational Grant)", Description = "ថវិការដ្ឋបាលទូទៅ អគ្គិសនី-ទឹក និងការរៀបចំសាលារៀន", DefaultAmount = 18000.00m, IsActive = true };
        var feePbStem = new FeeCategory { Name = "ថវិកាមន្ទីរពិសោធន៍ STEM & បច្ចេកវិទ្យា (MoEYS STEM & ICT Grant)", Description = "សម្ភារពិសោធន៍រូប-គីមី-ជីវវិទ្យា និងបន្ទប់កុំព្យូទ័រ", DefaultAmount = 12500.00m, IsActive = true };

        context.FeeCategories.AddRange(feeFreeTuition, feePbAdmin, feePbStem);
        await context.SaveChangesAsync();

        // High school students are 100% tuition-free (គ្មានបំណុល ឬការទារប្រាក់ពីសិស្សឡើយ)
        var inv1 = new StudentInvoice
        {
            InvoiceNumber = "FREE-2025-0001",
            StudentId = students[0].Id,
            FeeCategoryId = feeFreeTuition.Id,
            AcademicYearId = academicYear.Id,
            Amount = 0.00m,
            DiscountAmount = 0.00m,
            TotalAmount = 0.00m,
            PaidAmount = 0.00m,
            DueDate = DateTime.UtcNow.AddDays(30),
            Status = InvoiceStatus.Paid
        };
        inv1.Items.Add(new InvoiceItem { Description = "ការអប់រំកម្រិតវិទ្យាល័យរដ្ឋ - ឥតគិតថ្លៃ ១០០% (State Funded / Free Education)", UnitPrice = 0.00m, Quantity = 1, TotalPrice = 0.00m });

        var inv2 = new StudentInvoice
        {
            InvoiceNumber = "FREE-2025-0002",
            StudentId = students[1].Id,
            FeeCategoryId = feeFreeTuition.Id,
            AcademicYearId = academicYear.Id,
            Amount = 0.00m,
            DiscountAmount = 0.00m,
            TotalAmount = 0.00m,
            PaidAmount = 0.00m,
            DueDate = DateTime.UtcNow.AddDays(30),
            Status = InvoiceStatus.Paid
        };
        inv2.Items.Add(new InvoiceItem { Description = "ការអប់រំកម្រិតវិទ្យាល័យរដ្ឋ - ឥតគិតថ្លៃ ១០០% (State Funded / Free Education)", UnitPrice = 0.00m, Quantity = 1, TotalPrice = 0.00m });

        var inv3 = new StudentInvoice
        {
            InvoiceNumber = "FREE-2025-0003",
            StudentId = students[2].Id,
            FeeCategoryId = feeFreeTuition.Id,
            AcademicYearId = academicYear.Id,
            Amount = 0.00m,
            DiscountAmount = 0.00m,
            TotalAmount = 0.00m,
            PaidAmount = 0.00m,
            DueDate = DateTime.UtcNow.AddDays(30),
            Status = InvoiceStatus.Paid
        };
        inv3.Items.Add(new InvoiceItem { Description = "ការអប់រំកម្រិតវិទ្យាល័យរដ្ឋ - ឥតគិតថ្លៃ ១០០% (State Funded / Free Education)", UnitPrice = 0.00m, Quantity = 1, TotalPrice = 0.00m });

        context.StudentInvoices.AddRange(inv1, inv2, inv3);
        await context.SaveChangesAsync();

        // State Program Budget Disbursement Voucher (ការបើកផ្តល់ថវិការដ្ឋ)
        var pay1 = new Payment
        {
            ReceiptNumber = "MOEYS-PB-2025-01",
            InvoiceId = inv1.Id,
            StudentId = students[0].Id,
            Amount = 0.00m,
            PaymentMethod = PaymentMethod.BankTransfer,
            ReferenceCode = "MOEYS-FREE-EDUCATION",
            RecordedByUserId = adminUser.Id,
            PaidAtUtc = DateTime.UtcNow.AddDays(-2)
        };

        context.Payments.Add(pay1);
        await context.SaveChangesAsync();

        // 11. High School Attendance Records for 12Sc-A
        var today = DateTime.UtcNow.Date;
        context.AttendanceRecords.AddRange(
            new AttendanceRecord { ClassId = class12ScA.Id, StudentId = students[0].Id, AttendanceDate = today, Status = AttendanceStatus.Present, RecordedByUserId = adminUser.Id },
            new AttendanceRecord { ClassId = class12ScA.Id, StudentId = students[1].Id, AttendanceDate = today, Status = AttendanceStatus.Present, RecordedByUserId = adminUser.Id },
            new AttendanceRecord { ClassId = class12ScA.Id, StudentId = students[2].Id, AttendanceDate = today, Status = AttendanceStatus.Late, Remarks = "មកយឺតដោយសារបញ្ហាចរាចរណ៍", RecordedByUserId = adminUser.Id }
        );
        await context.SaveChangesAsync();

        // 12. High School Term Exams and Scores
        var examMath = new Exam
        {
            Name = "ការប្រឡងឆមាសទី១: គណិតវិទ្យាថ្នាក់ទី១២ (Semester 1 Math Exam)",
            ClassId = class12ScA.Id,
            SubjectId = subMath.Id,
            AcademicYearId = academicYear.Id,
            TermId = term1.Id,
            ExamDate = DateTime.UtcNow.AddDays(-5),
            MaximumScore = 100.00m,
            WeightPercentage = 100.00m
        };
        context.Exams.Add(examMath);
        await context.SaveChangesAsync();

        context.GradeRecords.AddRange(
            new GradeRecord { ExamId = examMath.Id, StudentId = students[0].Id, Score = 96.00m, Remarks = "និទ្ទេស A - ល្អប្រសើរ (ចំណាត់ថ្នាក់លេខ ១)", GradedByUserId = teacherUser.Id },
            new GradeRecord { ExamId = examMath.Id, StudentId = students[1].Id, Score = 85.00m, Remarks = "និទ្ទេស B - ល្អណាស់ (ចំណាត់ថ្នាក់លេខ ២)", GradedByUserId = teacherUser.Id },
            new GradeRecord { ExamId = examMath.Id, StudentId = students[2].Id, Score = 74.00m, Remarks = "និទ្ទេស C - ល្អ (ចំណាត់ថ្នាក់លេខ ៣)", GradedByUserId = teacherUser.Id }
        );
        await context.SaveChangesAsync();

        // 13. MoEYS Standard Grading Scale (កម្រិតនិទ្ទេសក្រសួងអប់រំ យុវជន និងកីឡា A - F)
        context.GradingScales.AddRange(
            new GradingScale { GradeLetter = "A", MinScore = 90.00m, MaxScore = 100.00m, GradePoint = 4.0m, DescriptionKhmer = "និទ្ទេស A - ល្អប្រសើរ (Outstanding)", DescriptionEnglish = "Grade A - Outstanding" },
            new GradingScale { GradeLetter = "B", MinScore = 80.00m, MaxScore = 89.99m, GradePoint = 3.5m, DescriptionKhmer = "និទ្ទេស B - ល្អណាស់ (Very Good)", DescriptionEnglish = "Grade B - Very Good" },
            new GradingScale { GradeLetter = "C", MinScore = 70.00m, MaxScore = 79.99m, GradePoint = 3.0m, DescriptionKhmer = "និទ្ទេស C - ល្អ (Good)", DescriptionEnglish = "Grade C - Good" },
            new GradingScale { GradeLetter = "D", MinScore = 60.00m, MaxScore = 69.99m, GradePoint = 2.0m, DescriptionKhmer = "និទ្ទេស D - ល្អបង្គួរ (Fairly Good)", DescriptionEnglish = "Grade D - Fairly Good" },
            new GradingScale { GradeLetter = "E", MinScore = 50.00m, MaxScore = 59.99m, GradePoint = 1.0m, DescriptionKhmer = "និទ្ទេស E - មធ្យម (Average / Pass)", DescriptionEnglish = "Grade E - Average / Pass" },
            new GradingScale { GradeLetter = "F", MinScore = 0.00m, MaxScore = 49.99m, GradePoint = 0.0m, DescriptionKhmer = "និទ្ទេស F - ធ្លាក់ (Fail)", DescriptionEnglish = "Grade F - Fail" }
        );
        await context.SaveChangesAsync();

        // 14. High School Announcements (សេចក្តីជូនដំណឹងវិទ្យាល័យ)
        context.Announcements.AddRange(
            new Announcement
            {
                TitleKhmer = "ស្វាគមន៍សិស្សានុសិស្សចូលបវេសនកាលឆ្នាំសិក្សាថ្មី ២០២៥-២០២៦",
                TitleEnglish = "Welcome to High School Academic Year 2025-2026",
                ContentKhmer = "គណៈគ្រប់គ្រងវិទ្យាល័យ សូមស្វាគមន៍យ៉ាងកក់ក្តៅចំពោះលោកគ្រូ-អ្នកគ្រូ និងក្មួយៗសិស្សានុសិស្សទាំងអស់ក្នុងឱកាសបើកបវេសនកាលឆ្នាំសិក្សាថ្មី ២០២៥-២០២៦។ សូមជូនពរឱ្យក្មួយៗខិតខំរៀនសូត្រទទួលបាននិទ្ទេសល្អគ្រប់ៗគ្នា!",
                ContentEnglish = "The administration of the High School warmly welcomes all teachers and students to the 2025-2026 academic year. We wish you great success and academic excellence!",
                TargetRole = "All",
                IsPinned = true,
                CreatedByUserId = adminUser.Id
            },
            new Announcement
            {
                TitleKhmer = "កាលវិភាគប្រឡងឆមាសទី១ និងវគ្គបំប៉នត្រៀមប្រឡងបាក់ឌុប (BACII)",
                TitleEnglish = "Semester 1 Exam Schedule & BACII National Exam Prep",
                ContentKhmer = "ការិយាល័យសិក្សាធិការ សូមជូនដំណឹងដល់សិស្សានុសិស្សថ្នាក់ទី១២ ទាំងផ្នែកវិទ្យាសាស្ត្រ និងសង្គម អំពីកាលវិភាគប្រឡងឆមាសទី១ និងកម្មវិធីបំប៉នវិញ្ញាសាត្រៀមប្រឡងសញ្ញាបត្រមធ្យមសិក្សាទុតិយភូមិ (បាក់ឌុប)។",
                ContentEnglish = "The Academic Office announces the Semester 1 examination schedule and supplementary intensive exam preparation classes for Grade 12 students preparing for the National BACII Examination.",
                TargetRole = "All",
                IsPinned = false,
                CreatedByUserId = adminUser.Id
            }
        );

        // 15. High School Profile Setting (ព័ត៌មានវិទ្យាល័យ)
        context.SchoolSettings.Add(new SchoolSetting
        {
            SchoolNameKhmer = "វិទ្យាល័យ (High School)",
            SchoolNameEnglish = "High School",
            Address = "រាជធានីភ្នំពេញ (Phnom Penh)",
            Phone = "+855 23 217 654",
            Email = "info@school.gov.kh",
            Website = "https://moeys.gov.kh",
            Currency = "USD",
            CurrentAcademicYearId = academicYear.Id
        });

        await context.SaveChangesAsync();

        await EnsureSupplementalSecondaryDataAsync(context);
    }

    public static async Task EnsureSupplementalSecondaryDataAsync(ApplicationDbContext context)
    {
        var academicYear = await context.AcademicYears.FirstOrDefaultAsync(y => y.IsActive)
            ?? await context.AcademicYears.FirstOrDefaultAsync();
        if (academicYear == null) return;

        // 0. Migrate any legacy combined Lower Secondary subjects into individual subjects in-place
        var existingSubjects = await context.Subjects.ToListAsync();
        bool migratedLegacy = false;

        Subject? FindByCode(string code) => existingSubjects.FirstOrDefault(s => s.Code == code);
        void NormalizeSubject(Subject s, string newCode, string khmer, string english, int credits)
        {
            if (s.Code != newCode || s.KhmerName != khmer || s.EnglishName != english || s.CreditHours != credits)
            {
                s.Code = newCode;
                s.KhmerName = khmer;
                s.EnglishName = english;
                s.CreditHours = credits;
                migratedLegacy = true;
            }
        }

        if (FindByCode("SCI09") is { } sci09 && FindByCode("PHYS09") == null)
            NormalizeSubject(sci09, "PHYS09", "រូបវិទ្យា (អនុវិទ្យាល័យ ៧-៩)", "Physics (Grades 7-9)", 2);
        if (FindByCode("BIO09") is { } bio09)
            NormalizeSubject(bio09, "BIO09", "ជីវវិទ្យា (អនុវិទ្យាល័យ ៧-៩)", "Biology (Grades 7-9)", 2);
        if (FindByCode("SOC09") is { } soc09 && FindByCode("HIST09") == null)
            NormalizeSubject(soc09, "HIST09", "ប្រវត្តិវិទ្យា (អនុវិទ្យាល័យ ៧-៩)", "History (Grades 7-9)", 2);
        if (FindByCode("MATH09") is { } math09)
            NormalizeSubject(math09, "MATH09", "គណិតវិទ្យា (អនុវិទ្យាល័យ ៧-៩)", "Mathematics (Grades 7-9)", 5);
        if (FindByCode("ENG09") is { } eng09)
            NormalizeSubject(eng09, "ENG09", "ភាសាអង់គ្លេស (អនុវិទ្យាល័យ ៧-៩)", "English (Grades 7-9)", 3);

        if (migratedLegacy)
        {
            await context.SaveChangesAsync();

            var examsToSync = await context.Exams
                .Include(e => e.Class)
                .Include(e => e.Subject)
                .Where(e =>
                    e.Name.Contains("ជីវវិទ្យា & ផែនដី") ||
                    e.Name.Contains("វិទ្យាសាស្ត្រទូទៅ រូប-គីមី") ||
                    e.Name.Contains("ប្រវត្តិ-ភូមិ-ពលរដ្ឋ") ||
                    e.Subject.Code == "BIO09" || e.Subject.Code == "PHYS09" || e.Subject.Code == "HIST09")
                .ToListAsync();
            foreach (var ex in examsToSync)
            {
                ex.Name = ex.Name
                    .Replace("ជីវវិទ្យា & ផែនដី", "ជីវវិទ្យា")
                    .Replace("វិទ្យាសាស្ត្រទូទៅ រូប-គីមី", "រូបវិទ្យា")
                    .Replace("ប្រវត្តិ-ភូមិ-ពលរដ្ឋ", "ប្រវត្តិវិទ្យា");
                if (ex.Class != null && ex.Subject != null)
                {
                    ex.MaximumScore = School.Application.Services.MoeysGradingRules.GetMaxScore(ex.Class, ex.Subject.Code);
                }
            }
            if (examsToSync.Count > 0) await context.SaveChangesAsync();
        }

        // 1. Ensure complete Grades 7-12 Individual Curriculum Subjects exist
        var desiredSubjects = new List<(string Code, string Khmer, string English, int Credits)>
        {
            ("MATH12", "គណិតវិទ្យា (ថ្នាក់ទី១២ វិទ្យាសាស្ត្រ)", "Advanced Mathematics Grade 12 (Science)", 6),
            ("PHYS12", "រូបវិទ្យា (ថ្នាក់ទី១២ វិទ្យាសាស្ត្រ)", "Physics Grade 12 (Science)", 4),
            ("CHEM12", "គីមីវិទ្យា (ថ្នាក់ទី១២ វិទ្យាសាស្ត្រ)", "Chemistry Grade 12 (Science)", 4),
            ("BIO12", "ជីវវិទ្យា (ថ្នាក់ទី១២ វិទ្យាសាស្ត្រ)", "Biology Grade 12 (Science)", 4),
            ("KHM12", "អក្សរសាស្ត្រខ្មែរ (ថ្នាក់ទី១២)", "Khmer Literature Grade 12", 5),
            ("HIST12", "ប្រវត្តិវិទ្យា (ថ្នាក់ទី១២ សង្គម)", "History Grade 12 (Social Science)", 3),
            ("GEO12", "ភូមិវិទ្យា (ថ្នាក់ទី១២ សង្គម)", "Geography Grade 12 (Social Science)", 3),
            ("CIV12", "សីលធម៌-ពលរដ្ឋ (ថ្នាក់ទី១២ សង្គម)", "Civics & Moral Grade 12 (Social Science)", 3),
            ("ES12", "ផែនដីវិទ្យា (ថ្នាក់ទី១២ សង្គម)", "Earth Science Grade 12 (Social Science)", 2),
            ("ENG12", "ភាសាអង់គ្លេស (ថ្នាក់ទី១០-១២)", "English Grades 10-12", 3),
            ("ICT12", "ពត៌មានវិទ្យា និង STEM", "ICT & STEM Education", 2),
            ("KHM09", "ភាសាខ្មែរ (អនុវិទ្យាល័យ ៧-៩)", "Khmer Language (Grades 7-9)", 5),
            ("MATH09", "គណិតវិទ្យា (អនុវិទ្យាល័យ ៧-៩)", "Mathematics (Grades 7-9)", 5),
            ("PHYS09", "រូបវិទ្យា (អនុវិទ្យាល័យ ៧-៩)", "Physics (Grades 7-9)", 2),
            ("CHEM09", "គីមីវិទ្យា (អនុវិទ្យាល័យ ៧-៩)", "Chemistry (Grades 7-9)", 2),
            ("BIO09", "ជីវវិទ្យា (អនុវិទ្យាល័យ ៧-៩)", "Biology (Grades 7-9)", 2),
            ("ES09", "ផែនដីវិទ្យា (អនុវិទ្យាល័យ ៧-៩)", "Earth Science (Grades 7-9)", 2),
            ("HIST09", "ប្រវត្តិវិទ្យា (អនុវិទ្យាល័យ ៧-៩)", "History (Grades 7-9)", 2),
            ("GEO09", "ភូមិវិទ្យា (អនុវិទ្យាល័យ ៧-៩)", "Geography (Grades 7-9)", 2),
            ("CIV09", "សីលធម៌-ពលរដ្ឋ (អនុវិទ្យាល័យ ៧-៩)", "Civics & Moral (Grades 7-9)", 2),
            ("ENG09", "ភាសាអង់គ្លេស (អនុវិទ្យាល័យ ៧-៩)", "English (Grades 7-9)", 3)
        };

        var existingCodes = await context.Subjects.Select(s => s.Code).ToListAsync();
        var addedSubj = false;
        foreach (var item in desiredSubjects)
        {
            if (!existingCodes.Contains(item.Code))
            {
                context.Subjects.Add(new Subject
                {
                    Code = item.Code,
                    KhmerName = item.Khmer,
                    EnglishName = item.English,
                    CreditHours = item.Credits,
                    IsActive = true
                });
                addedSubj = true;
            }
        }
        if (addedSubj) await context.SaveChangesAsync();

        await School.Application.Services.MoeysTimetableBuilder.EnsureMoeysBaselineDataAsync(context);

        var subjects = await context.Subjects.ToDictionaryAsync(s => s.Code, s => s);
        var teachers = await context.Teachers.ToListAsync();
        var classes = await context.SchoolClasses.ToListAsync();
        var students = await context.Students
            .Include(s => s.Enrollments)
                .ThenInclude(e => e.Class)
            .ToListAsync();
        var adminUser = await context.Users.FirstOrDefaultAsync();
        var term1 = await context.Terms.FirstOrDefaultAsync();

        // 2. Ensure TeacherAssignments cover subjects
        if (teachers.Any() && classes.Any() && await context.TeacherAssignments.CountAsync() < 10)
        {
            var class12Sc = classes.FirstOrDefault(c => c.Name == "12Sc-A") ?? classes[0];
            var class12Soc = classes.FirstOrDefault(c => c.Name == "12Soc-A") ?? classes[0];
            var class9 = classes.FirstOrDefault(c => c.Name == "9A") ?? classes[0];
            var t1 = teachers[0];
            var t2 = teachers.Count > 1 ? teachers[1] : teachers[0];
            var t3 = teachers.Count > 2 ? teachers[2] : teachers[0];
            var t4 = teachers.Count > 3 ? teachers[3] : teachers[0];

            var assignPairs = new List<(Teacher T, SchoolClass C, string Code)>
            {
                (t1, class12Sc, "CHEM12"), (t2, class12Sc, "BIO12"), (t4, class12Soc, "HIST12"),
                (t4, class12Soc, "GEO12"), (t4, class12Soc, "CIV12"), (t3, class12Soc, "ES12"),
                (t3, class12Sc, "ICT12"), (t4, class9, "KHM09"), (t1, class9, "MATH09"),
                (t3, class9, "PHYS09"), (t3, class9, "CHEM09"), (t2, class9, "BIO09"), (t3, class9, "ES09"),
                (t4, class9, "HIST09"), (t4, class9, "GEO09"), (t4, class9, "CIV09"), (t4, class9, "ENG09")
            };

            foreach (var p in assignPairs)
            {
                if (subjects.TryGetValue(p.Code, out var subj))
                {
                    var exists = await context.TeacherAssignments.AnyAsync(ta => ta.SubjectId == subj.Id && ta.ClassId == p.C.Id);
                    if (!exists)
                    {
                        context.TeacherAssignments.Add(new TeacherAssignment
                        {
                            TeacherId = p.T.Id,
                            ClassId = p.C.Id,
                            SubjectId = subj.Id,
                            AcademicYearId = academicYear.Id
                        });
                    }
                }
            }
            await context.SaveChangesAsync();
        }

        // 3. Seed StudentSubjectEnrollments once if empty
        if (!await context.StudentSubjectEnrollments.AnyAsync() && students.Any())
        {
            foreach (var st in students)
            {
                var cName = st.Enrollments.FirstOrDefault(e => e.Status == EnrollmentStatus.Active)?.Class?.Name ?? "12Sc-A";
                string[] codes = cName.StartsWith("7") || cName.StartsWith("8") || cName.StartsWith("9")
                    ? new[] { "KHM09", "MATH09", "PHYS09", "CHEM09", "BIO09", "ES09", "HIST09", "GEO09", "CIV09", "ENG09" }
                    : cName.Contains("Soc")
                        ? new[] { "KHM12", "HIST12", "GEO12", "CIV12", "ES12", "ENG12" }
                        : new[] { "MATH12", "PHYS12", "CHEM12", "BIO12", "KHM12", "ENG12", "ICT12" };

                foreach (var code in codes)
                {
                    if (subjects.TryGetValue(code, out var subj))
                    {
                        context.StudentSubjectEnrollments.Add(new StudentSubjectEnrollment
                        {
                            StudentId = st.Id,
                            SubjectId = subj.Id,
                            AcademicYearId = academicYear.Id,
                            EnrolledAtUtc = DateTime.UtcNow,
                            IsActive = true
                        });
                    }
                }
            }
            await context.SaveChangesAsync();
        }

        // 4. Ensure initial multi-subject Semester 1 exams & grade records exist if less than 3 exams exist
        if (await context.Exams.CountAsync() <= 1 && students.Any() && adminUser != null)
        {
            var class12Sc = classes.FirstOrDefault(c => c.Name == "12Sc-A");
            var class12Soc = classes.FirstOrDefault(c => c.Name == "12Soc-A");
            var class9 = classes.FirstOrDefault(c => c.Name == "9A");
            var class7 = classes.FirstOrDefault(c => c.Name == "7A");

            async Task SeedClassScoresAsync(SchoolClass? cls, string[] codes, decimal baseScore)
            {
                if (cls == null) return;
                var enrolledStudents = students.Where(s => s.Enrollments.Any(e => e.ClassId == cls.Id && e.Status == EnrollmentStatus.Active)).ToList();
                if (!enrolledStudents.Any()) return;

                foreach (var code in codes)
                {
                    if (!subjects.TryGetValue(code, out var subj)) continue;
                    var exam = await context.Exams.FirstOrDefaultAsync(e => e.ClassId == cls.Id && e.SubjectId == subj.Id);
                    if (exam == null)
                    {
                        exam = new Exam
                        {
                            Name = $"ប្រឡងឆមាសទី១: {subj.KhmerName} ({cls.Name})",
                            ClassId = cls.Id,
                            SubjectId = subj.Id,
                            AcademicYearId = academicYear.Id,
                            TermId = term1?.Id,
                            ExamDate = DateTime.UtcNow.AddDays(-5),
                            MaximumScore = School.Application.Services.MoeysGradingRules.GetMaxScore(cls, subj.Code),
                            WeightPercentage = 100m,
                            IsPublished = true
                        };
                        context.Exams.Add(exam);
                        await context.SaveChangesAsync();
                    }

                    int idx = 0;
                    foreach (var st in enrolledStudents)
                    {
                        var exists = await context.GradeRecords.AnyAsync(g => g.ExamId == exam.Id && g.StudentId == st.Id);
                        if (!exists)
                        {
                            var score = Math.Max(65m, Math.Min(98m, baseScore - idx * 4m));
                            context.GradeRecords.Add(new GradeRecord
                            {
                                ExamId = exam.Id,
                                StudentId = st.Id,
                                Score = score,
                                Remarks = score >= 90 ? "និទ្ទេស A" : score >= 80 ? "និទ្ទេស B" : "និទ្ទេស C",
                                GradedByUserId = adminUser.Id
                            });
                        }
                        idx++;
                    }
                    await context.SaveChangesAsync();
                }
            }

            await SeedClassScoresAsync(class12Sc, new[] { "PHYS12", "CHEM12", "BIO12", "KHM12", "ENG12" }, 93m);
            await SeedClassScoresAsync(class12Soc, new[] { "KHM12", "HIST12", "GEO12", "CIV12", "ES12", "ENG12" }, 87m);
            await SeedClassScoresAsync(class9, new[] { "KHM09", "MATH09", "PHYS09", "CHEM09", "BIO09", "ES09", "HIST09", "GEO09", "CIV09", "ENG09" }, 90m);
            await SeedClassScoresAsync(class7, new[] { "KHM09", "MATH09", "PHYS09", "CHEM09", "BIO09", "ES09", "HIST09", "GEO09", "CIV09", "ENG09" }, 94m);
        }

        // 5. Seed official MoEYS Grades 7-12 50-minute Timetables (Mon-Sat, 30h Lower Sec / 32h Upper Sec)
        var existingTimetables = await context.Timetables.ToListAsync();
        var isLegacyStarterSeed = existingTimetables.Count > 0 && existingTimetables.All(t =>
            (t.StartTime == "07:00" && t.EndTime == "08:40") ||
            (t.StartTime == "08:55" && t.EndTime == "10:35"));

        if ((existingTimetables.Count == 0 || isLegacyStarterSeed) && teachers.Any() && classes.Any())
        {
            if (isLegacyStarterSeed)
            {
                context.Timetables.RemoveRange(existingTimetables);
                await context.SaveChangesAsync();
            }

            var moeysSlots = School.Application.Services.MoeysTimetableBuilder.BuildTimetables(classes, subjects, teachers);
            context.Timetables.AddRange(moeysSlots);
            await context.SaveChangesAsync();
        }
    }
}
