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
                Description = $"{rName} role of School Management System"
            };
            context.Roles.Add(role);
            roles[rName] = role;
        }
        await context.SaveChangesAsync();

        // 2. Seed Permissions
        var permissionCodes = new[]
        {
            ("users.manage", "Manage Users", "Users"),
            ("students.view", "View Students", "Students"),
            ("students.create", "Create Student", "Students"),
            ("students.edit", "Edit Student", "Students"),
            ("students.delete", "Delete Student", "Students"),
            ("teachers.view", "View Teachers", "Teachers"),
            ("teachers.manage", "Manage Teachers", "Teachers"),
            ("academics.view", "View Academics", "Academics"),
            ("academics.manage", "Manage Academics", "Academics"),
            ("attendance.view", "View Attendance", "Attendance"),
            ("attendance.mark", "Mark Attendance", "Attendance"),
            ("grades.view", "View Grades", "Grades"),
            ("grades.entry", "Enter Grades", "Grades"),
            ("grades.approve", "Approve Grades", "Grades"),
            ("finance.view", "View Finance", "Finance"),
            ("finance.invoices", "Manage Invoices", "Finance"),
            ("finance.payments", "Record Payments", "Finance"),
            ("reports.view", "View Reports", "Reports"),
            ("announcements.manage", "Manage Announcements", "Announcements")
        };

        var permissions = new List<Permission>();
        foreach (var (code, name, mod) in permissionCodes)
        {
            var p = new Permission { Code = code, Name = name, Module = mod };
            context.Permissions.Add(p);
            permissions.Add(p);
        }
        await context.SaveChangesAsync();

        // Map all permissions to SuperAdmin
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
            Email = "admin@school.edu.kh",
            PasswordHash = passwordHasher.HashPassword("Admin@123"),
            FullNameKhmer = "អ្នកគ្រប់គ្រង ប្រព័ន្ធ",
            FullNameEnglish = "System Administrator",
            Phone = "012345678",
            Role = UserRoleType.SuperAdmin,
            IsActive = true
        };

        var accountantUser = new User
        {
            Username = "accountant",
            Email = "accountant@school.edu.kh",
            PasswordHash = passwordHasher.HashPassword("Accountant@123"),
            FullNameKhmer = "កែវ សុវណ្ណារ៉ា",
            FullNameEnglish = "Keo Sovannara",
            Phone = "012888999",
            Role = UserRoleType.Accountant,
            IsActive = true
        };

        var registrarUser = new User
        {
            Username = "registrar",
            Email = "registrar@school.edu.kh",
            PasswordHash = passwordHasher.HashPassword("Registrar@123"),
            FullNameKhmer = "លឹម ចរិយា",
            FullNameEnglish = "Lim Chariya",
            Phone = "098765432",
            Role = UserRoleType.Registrar,
            IsActive = true
        };

        context.Users.AddRange(adminUser, accountantUser, registrarUser);
        await context.SaveChangesAsync();

        // 4. Seed Academic Year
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
            AcademicYearId = (int)academicYear.Id,
            Name = "ឆមាសទី១ (Semester 1)",
            StartDate = new DateTime(2025, 10, 1, 0, 0, 0, DateTimeKind.Utc),
            EndDate = new DateTime(2026, 2, 28, 0, 0, 0, DateTimeKind.Utc),
            IsCurrent = true
        };
        var term2 = new Term
        {
            AcademicYearId = (int)academicYear.Id,
            Name = "ឆមាសទី២ (Semester 2)",
            StartDate = new DateTime(2026, 3, 1, 0, 0, 0, DateTimeKind.Utc),
            EndDate = new DateTime(2026, 8, 31, 0, 0, 0, DateTimeKind.Utc),
            IsCurrent = false
        };
        context.Terms.AddRange(term1, term2);
        await context.SaveChangesAsync();

        // 5. Seed Teachers
        var teacher1 = new Teacher
        {
            EmployeeNumber = "TEA-2025-0001",
            KhmerName = "សុខ សំណាង",
            EnglishName = "Sok Samnang",
            Email = "sok.samnang@school.edu.kh",
            Phone = "012111222",
            Department = "គណិតវិទ្យា (Mathematics)",
            Specialization = "Pure Mathematics",
            Status = TeacherStatus.Active,
            HireDate = new DateTime(2020, 9, 1, 0, 0, 0, DateTimeKind.Utc)
        };

        var teacher2 = new Teacher
        {
            EmployeeNumber = "TEA-2025-0002",
            KhmerName = "ចាន់ ពិសិដ្ឋ",
            EnglishName = "Chan Piseth",
            Email = "chan.piseth@school.edu.kh",
            Phone = "012333444",
            Department = "អក្សរសាស្ត្រខ្មែរ (Khmer Literature)",
            Specialization = "Khmer Culture & Literature",
            Status = TeacherStatus.Active,
            HireDate = new DateTime(2019, 10, 1, 0, 0, 0, DateTimeKind.Utc)
        };

        var teacher3 = new Teacher
        {
            EmployeeNumber = "TEA-2025-0003",
            KhmerName = "កែវ មុន្នី",
            EnglishName = "Keo Mony",
            Email = "keo.mony@school.edu.kh",
            Phone = "012555666",
            Department = "រូបវិទ្យា (Physics)",
            Specialization = "Applied Physics",
            Status = TeacherStatus.Active,
            HireDate = new DateTime(2021, 11, 1, 0, 0, 0, DateTimeKind.Utc)
        };

        var teacher4 = new Teacher
        {
            EmployeeNumber = "TEA-2025-0004",
            KhmerName = "លី ស្រីមុំ",
            EnglishName = "Ly Sreymom",
            Email = "ly.sreymom@school.edu.kh",
            Phone = "012777888",
            Department = "ភាសាបរទេស (English)",
            Specialization = "TESOL",
            Status = TeacherStatus.Active,
            HireDate = new DateTime(2022, 1, 15, 0, 0, 0, DateTimeKind.Utc)
        };

        context.Teachers.AddRange(teacher1, teacher2, teacher3, teacher4);
        await context.SaveChangesAsync();

        // Create teacher login user
        var teacherUser = new User
        {
            Username = "teacher.sok",
            Email = "sok.samnang@school.edu.kh",
            PasswordHash = passwordHasher.HashPassword("Teacher@123"),
            FullNameKhmer = "សុខ សំណាង",
            FullNameEnglish = "Sok Samnang",
            Phone = "012111222",
            Role = UserRoleType.Teacher,
            IsActive = true,
            TeacherId = teacher1.Id
        };
        context.Users.Add(teacherUser);
        await context.SaveChangesAsync();
        teacher1.UserId = teacherUser.Id;
        await context.SaveChangesAsync();

        // 6. Seed Classes
        var class10A = new SchoolClass
        {
            Name = "10A",
            GradeLevel = "ថ្នាក់ទី១០ (Grade 10)",
            AcademicYearId = (int)academicYear.Id,
            HomeroomTeacherId = teacher1.Id,
            RoomNumber = "A-201",
            Capacity = 40
        };

        var class10B = new SchoolClass
        {
            Name = "10B",
            GradeLevel = "ថ្នាក់ទី១០ (Grade 10)",
            AcademicYearId = (int)academicYear.Id,
            HomeroomTeacherId = teacher2.Id,
            RoomNumber = "A-202",
            Capacity = 40
        };

        var class11A = new SchoolClass
        {
            Name = "11A",
            GradeLevel = "ថ្នាក់ទី១១ (Grade 11)",
            AcademicYearId = (int)academicYear.Id,
            HomeroomTeacherId = teacher3.Id,
            RoomNumber = "B-101",
            Capacity = 40
        };

        var class12A = new SchoolClass
        {
            Name = "12A",
            GradeLevel = "ថ្នាក់ទី១២ (Grade 12)",
            AcademicYearId = (int)academicYear.Id,
            HomeroomTeacherId = teacher4.Id,
            RoomNumber = "C-301",
            Capacity = 40
        };

        context.SchoolClasses.AddRange(class10A, class10B, class11A, class12A);
        await context.SaveChangesAsync();

        // 7. Seed Subjects
        var subKhmer = new Subject { Code = "KHM10", KhmerName = "អក្សរសាស្ត្រខ្មែរ", EnglishName = "Khmer Literature", CreditHours = 4, IsActive = true };
        var subMath = new Subject { Code = "MATH10", KhmerName = "គណិតវិទ្យា", EnglishName = "Mathematics", CreditHours = 5, IsActive = true };
        var subPhysics = new Subject { Code = "PHY10", KhmerName = "រូបវិទ្យា", EnglishName = "Physics", CreditHours = 3, IsActive = true };
        var subChemistry = new Subject { Code = "CHEM10", KhmerName = "គីមីវិទ្យា", EnglishName = "Chemistry", CreditHours = 3, IsActive = true };
        var subBiology = new Subject { Code = "BIO10", KhmerName = "ជីវវិទ្យា", EnglishName = "Biology", CreditHours = 3, IsActive = true };
        var subEnglish = new Subject { Code = "ENG10", KhmerName = "ភាសាអង់គ្លេស", EnglishName = "English", CreditHours = 4, IsActive = true };
        var subHistory = new Subject { Code = "HIST10", KhmerName = "ប្រវត្តិវិទ្យា", EnglishName = "History", CreditHours = 2, IsActive = true };

        context.Subjects.AddRange(subKhmer, subMath, subPhysics, subChemistry, subBiology, subEnglish, subHistory);
        await context.SaveChangesAsync();

        // Assign teacher subjects
        context.TeacherAssignments.AddRange(
            new TeacherAssignment { TeacherId = teacher1.Id, ClassId = class10A.Id, SubjectId = subMath.Id, AcademicYearId = (int)academicYear.Id },
            new TeacherAssignment { TeacherId = teacher2.Id, ClassId = class10A.Id, SubjectId = subKhmer.Id, AcademicYearId = (int)academicYear.Id },
            new TeacherAssignment { TeacherId = teacher3.Id, ClassId = class10A.Id, SubjectId = subPhysics.Id, AcademicYearId = (int)academicYear.Id },
            new TeacherAssignment { TeacherId = teacher4.Id, ClassId = class10A.Id, SubjectId = subEnglish.Id, AcademicYearId = (int)academicYear.Id }
        );
        await context.SaveChangesAsync();

        // 8. Seed Students
        var students = new List<Student>
        {
            new()
            {
                AdmissionNumber = "STU-2025-0001",
                KhmerName = "សេង តារា",
                EnglishName = "Seng Dara",
                DateOfBirth = new DateTime(2009, 5, 12, 0, 0, 0, DateTimeKind.Utc),
                Gender = Gender.Male,
                Phone = "011223344",
                Address = "ខណ្ឌដូនពេញ រាជធានីភ្នំពេញ (Daun Penh, Phnom Penh)",
                GuardianName = "សេង សុខុម (Seng Sokhum)",
                GuardianPhone = "012998877",
                GuardianRelationship = "ឪពុក (Father)",
                Status = StudentStatus.Active
            },
            new()
            {
                AdmissionNumber = "STU-2025-0002",
                KhmerName = "រ័ត្ន ធីតា",
                EnglishName = "Roth Thida",
                DateOfBirth = new DateTime(2009, 8, 20, 0, 0, 0, DateTimeKind.Utc),
                Gender = Gender.Female,
                Phone = "011556677",
                Address = "ខណ្ឌទួលគោក រាជធានីភ្នំពេញ (Toul Kork, Phnom Penh)",
                GuardianName = "រ័ត្ន វិសាល (Roth Visal)",
                GuardianPhone = "012445566",
                GuardianRelationship = "ឪពុក (Father)",
                Status = StudentStatus.Active
            },
            new()
            {
                AdmissionNumber = "STU-2025-0003",
                KhmerName = "ម៉ៅ វីរៈ",
                EnglishName = "Mao Virak",
                DateOfBirth = new DateTime(2009, 3, 15, 0, 0, 0, DateTimeKind.Utc),
                Gender = Gender.Male,
                Phone = "011889900",
                Address = "ខណ្ឌចំការមន រាជធានីភ្នំពេញ (Chamkarmon, Phnom Penh)",
                GuardianName = "ម៉ៅ សុផល (Mao Sophal)",
                GuardianPhone = "012223311",
                GuardianRelationship = "ឪពុក (Father)",
                Status = StudentStatus.Active
            },
            new()
            {
                AdmissionNumber = "STU-2025-0004",
                KhmerName = "ហេង ចិន្តា",
                EnglishName = "Heng Chenda",
                DateOfBirth = new DateTime(2009, 11, 2, 0, 0, 0, DateTimeKind.Utc),
                Gender = Gender.Female,
                Phone = "011334455",
                Address = "ខណ្ឌបឹងកេងកង រាជធានីភ្នំពេញ (BKK, Phnom Penh)",
                GuardianName = "ហេង សំបូរ (Heng Sambath)",
                GuardianPhone = "012332211",
                GuardianRelationship = "ម្តាយ (Mother)",
                Status = StudentStatus.Active
            },
            new()
            {
                AdmissionNumber = "STU-2025-0005",
                KhmerName = "ស៊ុន សុភា",
                EnglishName = "Sun Sophear",
                DateOfBirth = new DateTime(2008, 4, 18, 0, 0, 0, DateTimeKind.Utc),
                Gender = Gender.Female,
                Phone = "011778899",
                Address = "ខណ្ឌសែនសុខ រាជធានីភ្នំពេញ (Sen Sok, Phnom Penh)",
                GuardianName = "ស៊ុន សុភាព (Sun Sopheap)",
                GuardianPhone = "012776655",
                GuardianRelationship = "ឪពុក (Father)",
                Status = StudentStatus.Active
            },
            new()
            {
                AdmissionNumber = "STU-2025-0006",
                KhmerName = "ជា សុភ័ក្ត្រ",
                EnglishName = "Chea Sopheak",
                DateOfBirth = new DateTime(2007, 1, 25, 0, 0, 0, DateTimeKind.Utc),
                Gender = Gender.Male,
                Phone = "011990011",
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
            Email = "dara@school.edu.kh",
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

        // 9. Enrollments
        context.Enrollments.AddRange(
            new Enrollment { StudentId = students[0].Id, ClassId = class10A.Id, AcademicYearId = (int)academicYear.Id, EnrolledAt = DateTime.UtcNow },
            new Enrollment { StudentId = students[1].Id, ClassId = class10A.Id, AcademicYearId = (int)academicYear.Id, EnrolledAt = DateTime.UtcNow },
            new Enrollment { StudentId = students[2].Id, ClassId = class10A.Id, AcademicYearId = (int)academicYear.Id, EnrolledAt = DateTime.UtcNow },
            new Enrollment { StudentId = students[3].Id, ClassId = class10B.Id, AcademicYearId = (int)academicYear.Id, EnrolledAt = DateTime.UtcNow },
            new Enrollment { StudentId = students[4].Id, ClassId = class11A.Id, AcademicYearId = (int)academicYear.Id, EnrolledAt = DateTime.UtcNow },
            new Enrollment { StudentId = students[5].Id, ClassId = class12A.Id, AcademicYearId = (int)academicYear.Id, EnrolledAt = DateTime.UtcNow }
        );
        await context.SaveChangesAsync();

        // 10. Fee Categories & Invoices & Payments
        var feeTuition = new FeeCategory { Name = "ថ្លៃសិក្សាឆមាសទី១ (Semester 1 Tuition)", Description = "Tuition fee for 2025-2026 Semester 1", DefaultAmount = 350.00m, IsActive = true };
        var feeReg = new FeeCategory { Name = "ថ្លៃចុះឈ្មោះចូលរៀន (Registration Fee)", Description = "One-time registration fee", DefaultAmount = 30.00m, IsActive = true };
        var feeBook = new FeeCategory { Name = "ថ្លៃឯកសណ្ឋាន និងសៀវភៅ (Uniform & Books)", Description = "Standard school uniform and textbooks", DefaultAmount = 50.00m, IsActive = true };

        context.FeeCategories.AddRange(feeTuition, feeReg, feeBook);
        await context.SaveChangesAsync();

        // Invoice 1: Fully Paid (Seng Dara)
        var inv1 = new StudentInvoice
        {
            InvoiceNumber = "INV-2025-0001",
            StudentId = students[0].Id,
            FeeCategoryId = feeTuition.Id,
            AcademicYearId = (int)academicYear.Id,
            Amount = 350.00m,
            DiscountAmount = 0.00m,
            TotalAmount = 350.00m,
            PaidAmount = 350.00m,
            DueDate = DateTime.UtcNow.AddDays(15),
            Status = InvoiceStatus.Paid
        };
        inv1.Items.Add(new InvoiceItem { Description = feeTuition.Name, UnitPrice = 350.00m, Quantity = 1, TotalPrice = 350.00m });

        // Invoice 2: Partially Paid (Roth Thida)
        var inv2 = new StudentInvoice
        {
            InvoiceNumber = "INV-2025-0002",
            StudentId = students[1].Id,
            FeeCategoryId = feeTuition.Id,
            AcademicYearId = (int)academicYear.Id,
            Amount = 350.00m,
            DiscountAmount = 0.00m,
            TotalAmount = 350.00m,
            PaidAmount = 200.00m,
            DueDate = DateTime.UtcNow.AddDays(15),
            Status = InvoiceStatus.PartiallyPaid
        };
        inv2.Items.Add(new InvoiceItem { Description = feeTuition.Name, UnitPrice = 350.00m, Quantity = 1, TotalPrice = 350.00m });

        // Invoice 3: Unpaid (Mao Virak)
        var inv3 = new StudentInvoice
        {
            InvoiceNumber = "INV-2025-0003",
            StudentId = students[2].Id,
            FeeCategoryId = feeTuition.Id,
            AcademicYearId = (int)academicYear.Id,
            Amount = 350.00m,
            DiscountAmount = 0.00m,
            TotalAmount = 350.00m,
            PaidAmount = 0.00m,
            DueDate = DateTime.UtcNow.AddDays(10),
            Status = InvoiceStatus.Unpaid
        };
        inv3.Items.Add(new InvoiceItem { Description = feeTuition.Name, UnitPrice = 350.00m, Quantity = 1, TotalPrice = 350.00m });

        context.StudentInvoices.AddRange(inv1, inv2, inv3);
        await context.SaveChangesAsync();

        // Payments
        var pay1 = new Payment
        {
            ReceiptNumber = "REC-2025-0001",
            InvoiceId = inv1.Id,
            StudentId = students[0].Id,
            Amount = 350.00m,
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
            Amount = 200.00m,
            PaymentMethod = PaymentMethod.Cash,
            ReferenceCode = "CASH-002",
            RecordedByUserId = accountantUser.Id,
            PaidAtUtc = DateTime.UtcNow.AddDays(-1)
        };

        context.Payments.AddRange(pay1, pay2);
        await context.SaveChangesAsync();

        // 11. Attendance Records for 10A
        var today = DateTime.UtcNow.Date;
        context.AttendanceRecords.AddRange(
            new AttendanceRecord { ClassId = class10A.Id, StudentId = students[0].Id, AttendanceDate = today, Status = AttendanceStatus.Present, RecordedByUserId = adminUser.Id },
            new AttendanceRecord { ClassId = class10A.Id, StudentId = students[1].Id, AttendanceDate = today, Status = AttendanceStatus.Present, RecordedByUserId = adminUser.Id },
            new AttendanceRecord { ClassId = class10A.Id, StudentId = students[2].Id, AttendanceDate = today, Status = AttendanceStatus.Late, Remarks = "Traffic delay", RecordedByUserId = adminUser.Id }
        );
        await context.SaveChangesAsync();

        // 12. Exams and Grades
        var examMath = new Exam
        {
            Name = "ប្រឡងប្រចាំខែ គណិតវិទ្យា (Monthly Math Test)",
            ClassId = class10A.Id,
            SubjectId = subMath.Id,
            AcademicYearId = (int)academicYear.Id,
            TermId = term1.Id,
            ExamDate = DateTime.UtcNow.AddDays(-5),
            MaximumScore = 100.00m,
            WeightPercentage = 100.00m
        };
        context.Exams.Add(examMath);
        await context.SaveChangesAsync();

        context.GradeRecords.AddRange(
            new GradeRecord { ExamId = examMath.Id, StudentId = students[0].Id, Score = 95.00m, Remarks = "Excellent work", GradedByUserId = teacherUser.Id },
            new GradeRecord { ExamId = examMath.Id, StudentId = students[1].Id, Score = 88.00m, Remarks = "Very good", GradedByUserId = teacherUser.Id },
            new GradeRecord { ExamId = examMath.Id, StudentId = students[2].Id, Score = 74.00m, Remarks = "Good effort", GradedByUserId = teacherUser.Id }
        );
        await context.SaveChangesAsync();

        // 13. Announcements
        context.Announcements.AddRange(
            new Announcement
            {
                TitleKhmer = "ស្វាគមន៍ការបើកបវេសនកាលឆ្នាំសិក្សា ២០២៥-២០២៦",
                TitleEnglish = "Welcome to Academic Year 2025-2026",
                ContentKhmer = "គណៈគ្រប់គ្រងសាលា សូមថ្លែងអំណរគុណដល់លោកគ្រូ អ្នកគ្រូ មាតាបិតា និងសិស្សានុសិស្សទាំងអស់សម្រាប់ការចូលរួមក្នុងឆ្នាំសិក្សាថ្មី។",
                ContentEnglish = "The school management welcomes all teachers, parents, and students to the new academic year. Let's make it a great year!",
                TargetRole = "All",
                IsPinned = true,
                CreatedByUserId = adminUser.Id
            },
            new Announcement
            {
                TitleKhmer = "កាលវិភាគប្រឡងឆមាសទី១",
                TitleEnglish = "Semester 1 Exam Schedule Announcement",
                ContentKhmer = "ការប្រឡងឆមាសទី១ នឹងចាប់ផ្តើមពីថ្ងៃទី ១៥ ខែកុម្ភៈ។ សូមសិស្សានុសិស្សទាំងអស់រៀបចំខ្លួនឱ្យបានរួចរាល់។",
                ContentEnglish = "First semester examinations will commence from February 15. All students are advised to prepare accordingly.",
                TargetRole = "All",
                IsPinned = false,
                CreatedByUserId = adminUser.Id
            }
        );

        // 14. School Setting
        context.SchoolSettings.Add(new SchoolSetting
        {
            SchoolNameKhmer = "វិទ្យាល័យ ព្រះស៊ីសុវត្ថិ",
            SchoolNameEnglish = "Preah Sisowath High School",
            Address = "មហាវិថីព្រះនរោត្តម រាជធានីភ្នំពេញ (Norodom Blvd, Phnom Penh)",
            Phone = "+855 23 723 115",
            Email = "contact@sisowath.edu.kh",
            Website = "https://sisowath.edu.kh",
            Currency = "USD",
            CurrentAcademicYearId = (int)academicYear.Id
        });

        await context.SaveChangesAsync();
    }
}
