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
                Description = $"{rName} role of University Management System"
            };
            context.Roles.Add(role);
            roles[rName] = role;
        }
        await context.SaveChangesAsync();

        // 2. Seed Permissions
        var permissionCodes = new[]
        {
            ("users.manage", "Manage Users", "Users"),
            ("students.view", "View University Students", "Students"),
            ("students.create", "Enroll Student", "Students"),
            ("students.edit", "Edit Student Record", "Students"),
            ("students.delete", "Delete Student", "Students"),
            ("teachers.view", "View Professors & Lecturers", "Professors"),
            ("teachers.manage", "Manage Faculty Members", "Professors"),
            ("academics.view", "View Courses & Programs", "Academics"),
            ("academics.manage", "Manage Degrees & Cohorts", "Academics"),
            ("attendance.view", "View Attendance", "Attendance"),
            ("attendance.mark", "Mark Lecture Attendance", "Attendance"),
            ("grades.view", "View GPA & Transcripts", "Grades"),
            ("grades.entry", "Enter Course Grades", "Grades"),
            ("grades.approve", "Approve Transcripts", "Grades"),
            ("finance.view", "View University Finance", "Finance"),
            ("finance.invoices", "Manage Tuition Invoices", "Finance"),
            ("finance.payments", "Record Tuition Payments", "Finance"),
            ("reports.view", "View Academic & Financial Reports", "Reports"),
            ("announcements.manage", "Manage University Bulletins", "Announcements")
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
            Email = "admin@rupp.edu.kh",
            PasswordHash = passwordHasher.HashPassword("Admin@123"),
            FullNameKhmer = "អ្នកគ្រប់គ្រង សាកលវិទ្យាល័យ",
            FullNameEnglish = "University Administrator",
            Phone = "012345678",
            Role = UserRoleType.SuperAdmin,
            IsActive = true
        };

        var accountantUser = new User
        {
            Username = "accountant",
            Email = "bursar@rupp.edu.kh",
            PasswordHash = passwordHasher.HashPassword("Accountant@123"),
            FullNameKhmer = "កែវ សុវណ្ណារ៉ា (Keo Sovannara)",
            FullNameEnglish = "Keo Sovannara (University Bursar)",
            Phone = "012888999",
            Role = UserRoleType.Accountant,
            IsActive = true
        };

        var registrarUser = new User
        {
            Username = "registrar",
            Email = "registrar@rupp.edu.kh",
            PasswordHash = passwordHasher.HashPassword("Registrar@123"),
            FullNameKhmer = "លឹម ចរិយា (Lim Chariya)",
            FullNameEnglish = "Lim Chariya (Academic Registrar)",
            Phone = "098765432",
            Role = UserRoleType.Registrar,
            IsActive = true
        };

        context.Users.AddRange(adminUser, accountantUser, registrarUser);
        await context.SaveChangesAsync();

        // 4. Seed Academic Year & Semesters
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

        // Seed Degree Levels
        var degFoundation = new GradeLevel { Name = "ឆ្នាំសិក្សាមូលដ្ឋាន (Foundation Year - Year 1)", OrderIndex = 1 };
        var degYear2 = new GradeLevel { Name = "ឆ្នាំទី២ - បរិញ្ញាបត្រ (Sophomore - Year 2)", OrderIndex = 2 };
        var degYear3 = new GradeLevel { Name = "ឆ្នាំទី៣ - បរិញ្ញាបត្រ (Junior - Year 3)", OrderIndex = 3 };
        var degYear4 = new GradeLevel { Name = "ឆ្នាំទី៤ - បរិញ្ញាបត្រ (Senior - Year 4)", OrderIndex = 4 };
        var degMaster = new GradeLevel { Name = "ថ្នាក់អនុបណ្ឌិត (Master's Degree)", OrderIndex = 5 };
        context.GradeLevels.AddRange(degFoundation, degYear2, degYear3, degYear4, degMaster);
        await context.SaveChangesAsync();

        // 5. Seed Professors & Lecturers
        var teacher1 = new Teacher
        {
            EmployeeNumber = "PROF-2025-001",
            KhmerName = "បណ្ឌិត ឡាយ សុវណ្ណ",
            EnglishName = "Dr. Sovann Lay (Ph.D.)",
            Email = "lay.sovann@rupp.edu.kh",
            Phone = "012111222",
            Department = "មហាវិទ្យាល័យវិទ្យាសាស្ត្រ (Faculty of Science - Computer Science)",
            Specialization = "Artificial Intelligence & Distributed Systems",
            Status = TeacherStatus.Active,
            HireDate = new DateTime(2018, 9, 1, 0, 0, 0, DateTimeKind.Utc)
        };

        var teacher2 = new Teacher
        {
            EmployeeNumber = "PROF-2025-002",
            KhmerName = "សាស្ត្រាចារ្យរង កែវ ចរិយា",
            EnglishName = "Assoc. Prof. Chariya Keo",
            Email = "keo.chariya@rupp.edu.kh",
            Phone = "012333444",
            Department = "មហាវិទ្យាល័យពាណិជ្ជកម្ម និងសេដ្ឋកិច្ច (Faculty of Business & Economics)",
            Specialization = "Corporate Finance & Auditing",
            Status = TeacherStatus.Active,
            HireDate = new DateTime(2016, 10, 1, 0, 0, 0, DateTimeKind.Utc)
        };

        var teacher3 = new Teacher
        {
            EmployeeNumber = "PROF-2025-003",
            KhmerName = "បណ្ឌិត ហេង វុទ្ធី",
            EnglishName = "Dr. Vuthy Heng (Ph.D.)",
            Email = "heng.vuthy@rupp.edu.kh",
            Phone = "012555666",
            Department = "មហាវិទ្យាល័យវិស្វកម្ម (Faculty of Engineering - Telecom & Network)",
            Specialization = "Cloud Infrastructure & Cybersecurity",
            Status = TeacherStatus.Active,
            HireDate = new DateTime(2019, 11, 1, 0, 0, 0, DateTimeKind.Utc)
        };

        var teacher4 = new Teacher
        {
            EmployeeNumber = "PROF-2025-004",
            KhmerName = "សាស្ត្រាចារ្យ ម៉ម សុភ័ក្ត្រ",
            EnglishName = "Lecturer Sopheak Mom (M.Ed.)",
            Email = "mom.sopheak@rupp.edu.kh",
            Phone = "012777888",
            Department = "វិទ្យាស្ថានភាសាបរទេស (Institute of Foreign Languages - IFL)",
            Specialization = "Academic English & Linguistics",
            Status = TeacherStatus.Active,
            HireDate = new DateTime(2021, 1, 15, 0, 0, 0, DateTimeKind.Utc)
        };

        context.Teachers.AddRange(teacher1, teacher2, teacher3, teacher4);
        await context.SaveChangesAsync();

        // Create Professor user
        var teacherUser = new User
        {
            Username = "teacher.sok",
            Email = "lay.sovann@rupp.edu.kh",
            PasswordHash = passwordHasher.HashPassword("Teacher@123"),
            FullNameKhmer = "បណ្ឌិត ឡាយ សុវណ្ណ",
            FullNameEnglish = "Dr. Sovann Lay",
            Phone = "012111222",
            Role = UserRoleType.Teacher,
            IsActive = true,
            TeacherId = teacher1.Id
        };
        context.Users.Add(teacherUser);
        await context.SaveChangesAsync();
        teacher1.UserId = teacherUser.Id;
        await context.SaveChangesAsync();

        // 6. Seed Cohorts / Lecture Classes
        var class10A = new SchoolClass
        {
            Name = "CS-Y3-M1",
            GradeLevel = "បរិញ្ញាបត្រ វិទ្យាសាស្ត្រកុំព្យូទ័រ ឆ្នាំទី៣ (B.Sc. Computer Science - Year 3)",
            AcademicYearId = academicYear.Id,
            HomeroomTeacherId = teacher1.Id,
            RoomNumber = "Hall-302",
            Capacity = 45
        };

        var class10B = new SchoolClass
        {
            Name = "CS-Y3-M2",
            GradeLevel = "បរិញ្ញាបត្រ វិទ្យាសាស្ត្រកុំព្យូទ័រ ឆ្នាំទី៣ (B.Sc. Computer Science - Year 3)",
            AcademicYearId = academicYear.Id,
            HomeroomTeacherId = teacher1.Id,
            RoomNumber = "Lab-104",
            Capacity = 35
        };

        var class11A = new SchoolClass
        {
            Name = "IT-Y2-A",
            GradeLevel = "បរិញ្ញាបត្រ បច្ចេកវិទ្យាព័ត៌មាន ឆ្នាំទី២ (B.Sc. Information Technology - Year 2)",
            AcademicYearId = academicYear.Id,
            HomeroomTeacherId = teacher3.Id,
            RoomNumber = "STEM-201",
            Capacity = 40
        };

        var class12A = new SchoolClass
        {
            Name = "BA-Y4-Grad",
            GradeLevel = "បរិញ្ញាបត្រ គ្រប់គ្រងពាណិជ្ជកម្ម ឆ្នាំទី៤ (B.B.A. Business Administration - Year 4)",
            AcademicYearId = academicYear.Id,
            HomeroomTeacherId = teacher2.Id,
            RoomNumber = "Biz-405",
            Capacity = 50
        };

        context.SchoolClasses.AddRange(class10A, class10B, class11A, class12A);
        await context.SaveChangesAsync();

        // 7. Seed University Courses with Credits
        var subCS101 = new Subject { Code = "CS101", KhmerName = "មូលដ្ឋានគ្រឹះសរសេរកម្មវិធី (Intro to Programming)", EnglishName = "Intro to Programming with C++ / C#", CreditHours = 3, IsActive = true };
        var subCS201 = new Subject { Code = "CS201", KhmerName = "រចនាសម្ព័ន្ធទិន្នន័យ និងក្បួនដោះស្រាយ (Data Structures)", EnglishName = "Data Structures & Algorithms", CreditHours = 4, IsActive = true };
        var subCS301 = new Subject { Code = "CS301", KhmerName = "ប្រព័ន្ធគ្រប់គ្រងមូលដ្ឋានទិន្នន័យ (DBMS)", EnglishName = "Database Management Systems & SQL", CreditHours = 3, IsActive = true };
        var subMath = new Subject { Code = "MATH101", KhmerName = "គណិតវិទ្យាវិស្វកម្ម (Calculus & Linear Algebra)", EnglishName = "Engineering Mathematics", CreditHours = 3, IsActive = true };
        var subEng = new Subject { Code = "ENG201", KhmerName = "ភាសាអង់គ្លេសវិជ្ជាជីវៈ (Academic & Tech English)", EnglishName = "Academic & Technical English", CreditHours = 3, IsActive = true };
        var subBus = new Subject { Code = "BUS102", KhmerName = "គោលការណ៍គណនេយ្យ (Financial Accounting)", EnglishName = "Principles of Financial Accounting", CreditHours = 3, IsActive = true };
        var subSE = new Subject { Code = "SE401", KhmerName = "វិស្វកម្មសូហ្វវែរ និងគម្រោងបញ្ចប់ (Software Capstone)", EnglishName = "Software Engineering & Capstone Project", CreditHours = 4, IsActive = true };

        context.Subjects.AddRange(subCS101, subCS201, subCS301, subMath, subEng, subBus, subSE);
        await context.SaveChangesAsync();

        // Assign Professor courses
        context.TeacherAssignments.AddRange(
            new TeacherAssignment { TeacherId = teacher1.Id, ClassId = class10A.Id, SubjectId = subCS201.Id, AcademicYearId = academicYear.Id },
            new TeacherAssignment { TeacherId = teacher1.Id, ClassId = class10A.Id, SubjectId = subCS301.Id, AcademicYearId = academicYear.Id },
            new TeacherAssignment { TeacherId = teacher3.Id, ClassId = class10A.Id, SubjectId = subMath.Id, AcademicYearId = academicYear.Id },
            new TeacherAssignment { TeacherId = teacher4.Id, ClassId = class10A.Id, SubjectId = subEng.Id, AcademicYearId = academicYear.Id }
        );
        await context.SaveChangesAsync();

        // 8. Seed University Students
        var students = new List<Student>
        {
            new()
            {
                AdmissionNumber = "U-2022-0045",
                KhmerName = "សេង តារា",
                EnglishName = "Seng Dara",
                DateOfBirth = new DateTime(2003, 5, 12, 0, 0, 0, DateTimeKind.Utc),
                Gender = Gender.Male,
                Phone = "011223344",
                Email = "dara.seng@rupp.edu.kh",
                Address = "ខណ្ឌដូនពេញ រាជធានីភ្នំពេញ (Daun Penh, Phnom Penh)",
                GuardianName = "សេង សុខុម (Seng Sokhum)",
                GuardianPhone = "012998877",
                GuardianRelationship = "ឪពុក (Father)",
                Status = StudentStatus.Active
            },
            new()
            {
                AdmissionNumber = "U-2022-0078",
                KhmerName = "រ័ត្ន ធីតា",
                EnglishName = "Roth Thida",
                DateOfBirth = new DateTime(2003, 8, 20, 0, 0, 0, DateTimeKind.Utc),
                Gender = Gender.Female,
                Phone = "011556677",
                Email = "thida.roth@rupp.edu.kh",
                Address = "ខណ្ឌទួលគោក រាជធានីភ្នំពេញ (Toul Kork, Phnom Penh)",
                GuardianName = "រ័ត្ន វិសាល (Roth Visal)",
                GuardianPhone = "012445566",
                GuardianRelationship = "ឪពុក (Father)",
                Status = StudentStatus.Active
            },
            new()
            {
                AdmissionNumber = "U-2022-0102",
                KhmerName = "ម៉ៅ វីរៈ",
                EnglishName = "Mao Virak",
                DateOfBirth = new DateTime(2003, 3, 15, 0, 0, 0, DateTimeKind.Utc),
                Gender = Gender.Male,
                Phone = "011889900",
                Email = "virak.mao@rupp.edu.kh",
                Address = "ខណ្ឌចំការមន រាជធានីភ្នំពេញ (Chamkarmon, Phnom Penh)",
                GuardianName = "ម៉ៅ សុផល (Mao Sophal)",
                GuardianPhone = "012223311",
                GuardianRelationship = "ឪពុក (Father)",
                Status = StudentStatus.Active
            },
            new()
            {
                AdmissionNumber = "U-2023-0019",
                KhmerName = "ហេង ចិន្តា",
                EnglishName = "Heng Chenda",
                DateOfBirth = new DateTime(2004, 11, 2, 0, 0, 0, DateTimeKind.Utc),
                Gender = Gender.Female,
                Phone = "011334455",
                Email = "chenda.heng@rupp.edu.kh",
                Address = "ខណ្ឌបឹងកេងកង រាជធានីភ្នំពេញ (BKK, Phnom Penh)",
                GuardianName = "ហេង សំបូរ (Heng Sambath)",
                GuardianPhone = "012332211",
                GuardianRelationship = "ម្តាយ (Mother)",
                Status = StudentStatus.Active
            },
            new()
            {
                AdmissionNumber = "U-2021-0067",
                KhmerName = "ស៊ុន សុភា",
                EnglishName = "Sun Sophear",
                DateOfBirth = new DateTime(2002, 4, 18, 0, 0, 0, DateTimeKind.Utc),
                Gender = Gender.Female,
                Phone = "011778899",
                Email = "sophear.sun@rupp.edu.kh",
                Address = "ខណ្ឌសែនសុខ រាជធានីភ្នំពេញ (Sen Sok, Phnom Penh)",
                GuardianName = "ស៊ុន សុភាព (Sun Sopheap)",
                GuardianPhone = "012776655",
                GuardianRelationship = "ឪពុក (Father)",
                Status = StudentStatus.Active
            },
            new()
            {
                AdmissionNumber = "U-2022-0215",
                KhmerName = "ជា សុភ័ក្ត្រ",
                EnglishName = "Chea Sopheak",
                DateOfBirth = new DateTime(2003, 1, 25, 0, 0, 0, DateTimeKind.Utc),
                Gender = Gender.Male,
                Phone = "011990011",
                Email = "sopheak.chea@rupp.edu.kh",
                Address = "ខណ្ឌជ្រោយចង្វារ រាជធានីភ្នំពេញ (Chroy Changvar)",
                GuardianName = "ជា វ៉ាន់នី (Chea Vanny)",
                GuardianPhone = "012990088",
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
            Email = "dara.seng@rupp.edu.kh",
            PasswordHash = passwordHasher.HashPassword("Student@123"),
            FullNameKhmer = "សេង តារា",
            FullNameEnglish = "Seng Dara",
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
            Email = "sovann.parent@rupp.edu.kh",
            PasswordHash = passwordHasher.HashPassword("Parent@123"),
            FullNameKhmer = "សេង សុខុម",
            FullNameEnglish = "Seng Sokhum",
            Phone = "012998877",
            Role = UserRoleType.Parent,
            IsActive = true
        };
        context.Users.Add(parentUser);
        await context.SaveChangesAsync();

        // 9. University Enrollments
        context.Enrollments.AddRange(
            new Enrollment { StudentId = students[0].Id, ClassId = class10A.Id, AcademicYearId = academicYear.Id, EnrolledAt = DateTime.UtcNow },
            new Enrollment { StudentId = students[1].Id, ClassId = class10A.Id, AcademicYearId = academicYear.Id, EnrolledAt = DateTime.UtcNow },
            new Enrollment { StudentId = students[2].Id, ClassId = class10A.Id, AcademicYearId = academicYear.Id, EnrolledAt = DateTime.UtcNow },
            new Enrollment { StudentId = students[3].Id, ClassId = class10B.Id, AcademicYearId = academicYear.Id, EnrolledAt = DateTime.UtcNow },
            new Enrollment { StudentId = students[4].Id, ClassId = class11A.Id, AcademicYearId = academicYear.Id, EnrolledAt = DateTime.UtcNow },
            new Enrollment { StudentId = students[5].Id, ClassId = class12A.Id, AcademicYearId = academicYear.Id, EnrolledAt = DateTime.UtcNow }
        );
        await context.SaveChangesAsync();

        // 10. University Fee Categories & Invoices & Payments
        var feeTuition = new FeeCategory { Name = "ថ្លៃសិក្សាឆមាសទី១ (Semester 1 Tuition - 15 Credits)", Description = "Tuition fee for 2025-2026 Semester 1 ($30/credit)", DefaultAmount = 450.00m, IsActive = true };
        var feeLab = new FeeCategory { Name = "ថ្លៃមន្ទីរពិសោធន៍ STEM Lab (Computer & AI Lab Fee)", Description = "Specialized lab and high-speed research facilities access", DefaultAmount = 50.00m, IsActive = true };
        var feeGrad = new FeeCategory { Name = "ថ្លៃការពារសារណា និងបញ្ចប់ការសិក្សា (Thesis Defense Fee)", Description = "Senior graduation, degree certification & defense", DefaultAmount = 150.00m, IsActive = true };

        context.FeeCategories.AddRange(feeTuition, feeLab, feeGrad);
        await context.SaveChangesAsync();

        // Invoice 1: Fully Paid (Seng Dara)
        var inv1 = new StudentInvoice
        {
            InvoiceNumber = "INV-2025-0001",
            StudentId = students[0].Id,
            FeeCategoryId = feeTuition.Id,
            AcademicYearId = academicYear.Id,
            Amount = 450.00m,
            DiscountAmount = 0.00m,
            TotalAmount = 450.00m,
            PaidAmount = 450.00m,
            DueDate = DateTime.UtcNow.AddDays(15),
            Status = InvoiceStatus.Paid
        };
        inv1.Items.Add(new InvoiceItem { Description = feeTuition.Name, UnitPrice = 450.00m, Quantity = 1, TotalPrice = 450.00m });

        // Invoice 2: Partially Paid (Roth Thida)
        var inv2 = new StudentInvoice
        {
            InvoiceNumber = "INV-2025-0002",
            StudentId = students[1].Id,
            FeeCategoryId = feeTuition.Id,
            AcademicYearId = academicYear.Id,
            Amount = 450.00m,
            DiscountAmount = 0.00m,
            TotalAmount = 450.00m,
            PaidAmount = 250.00m,
            DueDate = DateTime.UtcNow.AddDays(15),
            Status = InvoiceStatus.PartiallyPaid
        };
        inv2.Items.Add(new InvoiceItem { Description = feeTuition.Name, UnitPrice = 450.00m, Quantity = 1, TotalPrice = 450.00m });

        // Invoice 3: Unpaid (Mao Virak)
        var inv3 = new StudentInvoice
        {
            InvoiceNumber = "INV-2025-0003",
            StudentId = students[2].Id,
            FeeCategoryId = feeTuition.Id,
            AcademicYearId = academicYear.Id,
            Amount = 450.00m,
            DiscountAmount = 0.00m,
            TotalAmount = 450.00m,
            PaidAmount = 0.00m,
            DueDate = DateTime.UtcNow.AddDays(10),
            Status = InvoiceStatus.Unpaid
        };
        inv3.Items.Add(new InvoiceItem { Description = feeTuition.Name, UnitPrice = 450.00m, Quantity = 1, TotalPrice = 450.00m });

        context.StudentInvoices.AddRange(inv1, inv2, inv3);
        await context.SaveChangesAsync();

        // Payments
        var pay1 = new Payment
        {
            ReceiptNumber = "REC-2025-0001",
            InvoiceId = inv1.Id,
            StudentId = students[0].Id,
            Amount = 450.00m,
            PaymentMethod = PaymentMethod.ABA,
            ReferenceCode = "ABA-TXN-998822",
            RecordedByUserId = adminUser.Id,
            PaidAtUtc = DateTime.UtcNow.AddDays(-2)
        };

        var pay2 = new Payment
        {
            ReceiptNumber = "REC-2025-0002",
            InvoiceId = inv2.Id,
            StudentId = students[1].Id,
            Amount = 250.00m,
            PaymentMethod = PaymentMethod.Cash,
            ReferenceCode = "CASH-002",
            RecordedByUserId = accountantUser.Id,
            PaidAtUtc = DateTime.UtcNow.AddDays(-1)
        };

        context.Payments.AddRange(pay1, pay2);
        await context.SaveChangesAsync();

        // 11. Lecture Attendance Records for CS-Y3-M1
        var today = DateTime.UtcNow.Date;
        context.AttendanceRecords.AddRange(
            new AttendanceRecord { ClassId = class10A.Id, StudentId = students[0].Id, AttendanceDate = today, Status = AttendanceStatus.Present, RecordedByUserId = adminUser.Id },
            new AttendanceRecord { ClassId = class10A.Id, StudentId = students[1].Id, AttendanceDate = today, Status = AttendanceStatus.Present, RecordedByUserId = adminUser.Id },
            new AttendanceRecord { ClassId = class10A.Id, StudentId = students[2].Id, AttendanceDate = today, Status = AttendanceStatus.Late, Remarks = "Lab experiment setup delay", RecordedByUserId = adminUser.Id }
        );
        await context.SaveChangesAsync();

        // 12. University Course Exams and GPA Records
        var examMath = new Exam
        {
            Name = "ការប្រឡងឆមាសទី១: រចនាសម្ព័ន្ធទិន្នន័យ (CS201 Midterm Exam)",
            ClassId = class10A.Id,
            SubjectId = subCS201.Id,
            AcademicYearId = academicYear.Id,
            TermId = term1.Id,
            ExamDate = DateTime.UtcNow.AddDays(-5),
            MaximumScore = 100.00m,
            WeightPercentage = 100.00m
        };
        context.Exams.Add(examMath);
        await context.SaveChangesAsync();

        context.GradeRecords.AddRange(
            new GradeRecord { ExamId = examMath.Id, StudentId = students[0].Id, Score = 95.00m, Remarks = "Grade A (4.0 GPA) - Outstanding algorithmic solution", GradedByUserId = teacherUser.Id },
            new GradeRecord { ExamId = examMath.Id, StudentId = students[1].Id, Score = 88.00m, Remarks = "Grade B+ (3.5 GPA) - Very good implementation", GradedByUserId = teacherUser.Id },
            new GradeRecord { ExamId = examMath.Id, StudentId = students[2].Id, Score = 74.00m, Remarks = "Grade B (3.0 GPA) - Solid conceptual understanding", GradedByUserId = teacherUser.Id }
        );
        await context.SaveChangesAsync();

        // 13. University Grading Scales (4.0 Scale)
        context.GradingScales.AddRange(
            new GradingScale { GradeLetter = "A", MinScore = 85.00m, MaxScore = 100.00m, GradePoint = 4.0m, DescriptionKhmer = "ល្អប្រសើរ (Excellent)", DescriptionEnglish = "Excellent" },
            new GradingScale { GradeLetter = "B+", MinScore = 80.00m, MaxScore = 84.99m, GradePoint = 3.5m, DescriptionKhmer = "ល្អណាស់ (Very Good)", DescriptionEnglish = "Very Good" },
            new GradingScale { GradeLetter = "B", MinScore = 70.00m, MaxScore = 79.99m, GradePoint = 3.0m, DescriptionKhmer = "ល្អ (Good)", DescriptionEnglish = "Good" },
            new GradingScale { GradeLetter = "C+", MinScore = 65.00m, MaxScore = 69.99m, GradePoint = 2.5m, DescriptionKhmer = "ល្អបង្គួរ (Fairly Good)", DescriptionEnglish = "Fairly Good" },
            new GradingScale { GradeLetter = "C", MinScore = 50.00m, MaxScore = 64.99m, GradePoint = 2.0m, DescriptionKhmer = "មធ្យម (Average / Pass)", DescriptionEnglish = "Average" },
            new GradingScale { GradeLetter = "D", MinScore = 45.00m, MaxScore = 49.99m, GradePoint = 1.5m, DescriptionKhmer = "ខ្សោយ (Conditional Pass)", DescriptionEnglish = "Poor" },
            new GradingScale { GradeLetter = "F", MinScore = 0.00m, MaxScore = 44.99m, GradePoint = 0.0m, DescriptionKhmer = "ធ្លាក់ (Fail)", DescriptionEnglish = "Fail" }
        );
        await context.SaveChangesAsync();

        // 14. University Announcements
        context.Announcements.AddRange(
            new Announcement
            {
                TitleKhmer = "ស្វាគមន៍និស្សិតថ្មីចូលសិក្សាឆ្នាំសិក្សា ២០២៥-២០២៦",
                TitleEnglish = "Welcome to RUPP Academic Year 2025-2026",
                ContentKhmer = "សាកលវិទ្យាល័យភូមិន្ទភ្នំពេញ សូមស្វាគមន៍យ៉ាងកក់ក្តៅចំពោះសាស្ត្រាចារ្យ និងនិស្សិតទាំងអស់ក្នុងការចាប់ផ្តើមឆ្នាំសិក្សាថ្មី។ សូមជូនពរឱ្យទទួលបានជោគជ័យក្នុងការស្រាវជ្រាវ និងការសិក្សា!",
                ContentEnglish = "The Royal University of Phnom Penh warmly welcomes all professors, researchers, and university students to the 2025-2026 academic year. Best wishes for academic excellence!",
                TargetRole = "All",
                IsPinned = true,
                CreatedByUserId = adminUser.Id
            },
            new Announcement
            {
                TitleKhmer = "កាលវិភាគចុះឈ្មោះមុខវិជ្ជា និងក្រេឌីតឆមាសទី១",
                TitleEnglish = "Course Registration & Add/Drop Period - Semester 1",
                ContentKhmer = "ការិយាល័យសិក្សា សូមជូនដំណឹងដល់និស្សិតគ្រប់ដេប៉ាតឺម៉ង់ ឱ្យមកបំពេញការចុះឈ្មោះក្រេឌីតមុខវិជ្ជាឆមាសទី១ ចាប់ពីថ្ងៃទី ១ ដល់ ទី ១០ ខែតុលា តាមប្រព័ន្ធអនឡាញ។",
                ContentEnglish = "The Academic Affairs Office announces that course and credit registration for Semester 1 is open from October 1 to October 10 via the student portal.",
                TargetRole = "All",
                IsPinned = false,
                CreatedByUserId = adminUser.Id
            }
        );

        // 15. University Profile Setting
        context.SchoolSettings.Add(new SchoolSetting
        {
            SchoolNameKhmer = "សាកលវិទ្យាល័យភូមិន្ទភ្នំពេញ (RUPP)",
            SchoolNameEnglish = "Royal University of Phnom Penh (RUPP)",
            Address = "មហាវិថីសហព័ន្ធរុស្ស៊ី សង្កាត់ទឹកល្អក់១ ខណ្ឌទួលគោក រាជធានីភ្នំពេញ (Russian Federation Blvd, Phnom Penh)",
            Phone = "+855 23 883 640",
            Email = "info@rupp.edu.kh",
            Website = "https://www.rupp.edu.kh",
            Currency = "USD",
            CurrentAcademicYearId = academicYear.Id
        });

        await context.SaveChangesAsync();
    }
}
