-- SchoolManagementSystem: MySQL 8 Initial & Demo Seed Data
USE SchoolManagementSystem;

-- 1. Roles
INSERT INTO Roles (Id, Name, Description, CreatedAtUtc) VALUES
(1, 'SuperAdmin', 'Global system administrator', UTC_TIMESTAMP(6)),
(2, 'SchoolAdmin', 'School principal and administrative staff', UTC_TIMESTAMP(6)),
(3, 'Principal', 'School principal with oversight', UTC_TIMESTAMP(6)),
(4, 'Teacher', 'Academic instruction and grading', UTC_TIMESTAMP(6)),
(5, 'Accountant', 'Tuition, fee collection, and payments', UTC_TIMESTAMP(6)),
(6, 'Registrar', 'Student admissions and class enrollments', UTC_TIMESTAMP(6)),
(7, 'Student', 'Student portal access', UTC_TIMESTAMP(6)),
(8, 'Parent', 'Parent portal access to monitor children', UTC_TIMESTAMP(6))
ON DUPLICATE KEY UPDATE Name=VALUES(Name);

-- 2. SuperAdmin User (Password: Admin@123)
-- PBKDF2 with 100,000 iterations
INSERT INTO Users (Id, Username, Email, PasswordHash, FullNameKhmer, FullNameEnglish, Phone, Role, IsActive, CreatedAtUtc) VALUES
(1, 'admin', 'admin@school.edu.kh', '100000.p0Z5V3q6r9M=.nB8p3K7mQ2w1X4vY6zL9rT8s=', 'អ្នកគ្រប់គ្រង ប្រព័ន្ធ', 'System Administrator', '012345678', 'SuperAdmin', 1, UTC_TIMESTAMP(6))
ON DUPLICATE KEY UPDATE Username=VALUES(Username);

-- 3. Academic Year 2025-2026
INSERT INTO AcademicYears (Id, Name, StartDate, EndDate, IsActive, CreatedAtUtc) VALUES
(1, '2025-2026', '2025-10-01', '2026-08-31', 1, UTC_TIMESTAMP(6))
ON DUPLICATE KEY UPDATE Name=VALUES(Name);

-- 4. Terms
INSERT INTO Terms (Id, AcademicYearId, Name, StartDate, EndDate, IsCurrent, CreatedAtUtc) VALUES
(1, 1, 'ឆមាសទី១ (Semester 1)', '2025-10-01', '2026-02-28', 1, UTC_TIMESTAMP(6)),
(2, 1, 'ឆមាសទី២ (Semester 2)', '2026-03-01', '2026-08-31', 0, UTC_TIMESTAMP(6))
ON DUPLICATE KEY UPDATE Name=VALUES(Name);

-- 5. Teachers
INSERT INTO Teachers (Id, EmployeeNumber, KhmerName, EnglishName, Email, Phone, Department, Specialization, Status, CreatedAtUtc) VALUES
(1, 'TEA-2025-0001', 'សុខ សំណាង', 'Sok Samnang', 'sok.samnang@school.edu.kh', '012111222', 'គណិតវិទ្យា', 'Mathematics', 'Active', UTC_TIMESTAMP(6)),
(2, 'TEA-2025-0002', 'ចាន់ ពិសិដ្ឋ', 'Chan Piseth', 'chan.piseth@school.edu.kh', '012333444', 'អក្សរសាស្ត្រខ្មែរ', 'Khmer Literature', 'Active', UTC_TIMESTAMP(6)),
(3, 'TEA-2025-0003', 'កែវ មុន្នី', 'Keo Mony', 'keo.mony@school.edu.kh', '012555666', 'រូបវិទ្យា', 'Physics', 'Active', UTC_TIMESTAMP(6)),
(4, 'TEA-2025-0004', 'លី ស្រីមុំ', 'Ly Sreymom', 'ly.sreymom@school.edu.kh', '012777888', 'ភាសាបរទេស', 'English', 'Active', UTC_TIMESTAMP(6))
ON DUPLICATE KEY UPDATE EmployeeNumber=VALUES(EmployeeNumber);

-- 6. Classes
INSERT INTO SchoolClasses (Id, Name, GradeLevel, AcademicYearId, HomeroomTeacherId, RoomNumber, Capacity, CreatedAtUtc) VALUES
(1, '10A', 'ថ្នាក់ទី១០ (Grade 10)', 1, 1, 'A-201', 40, UTC_TIMESTAMP(6)),
(2, '10B', 'ថ្នាក់ទី១០ (Grade 10)', 1, 2, 'A-202', 40, UTC_TIMESTAMP(6)),
(3, '11A', 'ថ្នាក់ទី១១ (Grade 11)', 1, 3, 'B-101', 40, UTC_TIMESTAMP(6)),
(4, '12A', 'ថ្នាក់ទី១២ (Grade 12)', 1, 4, 'C-301', 40, UTC_TIMESTAMP(6))
ON DUPLICATE KEY UPDATE Name=VALUES(Name);

-- 7. Subjects
INSERT INTO Subjects (Id, Code, KhmerName, EnglishName, CreditHours, IsActive, CreatedAtUtc) VALUES
(1, 'KHM10', 'អក្សរសាស្ត្រខ្មែរ', 'Khmer Literature', 4, 1, UTC_TIMESTAMP(6)),
(2, 'MATH10', 'គណិតវិទ្យា', 'Mathematics', 5, 1, UTC_TIMESTAMP(6)),
(3, 'PHY10', 'រូបវិទ្យា', 'Physics', 3, 1, UTC_TIMESTAMP(6)),
(4, 'CHEM10', 'គីមីវិទ្យា', 'Chemistry', 3, 1, UTC_TIMESTAMP(6)),
(5, 'BIO10', 'ជីវវិទ្យា', 'Biology', 3, 1, UTC_TIMESTAMP(6)),
(6, 'ENG10', 'ភាសាអង់គ្លេស', 'English', 4, 1, UTC_TIMESTAMP(6)),
(7, 'HIST10', 'ប្រវត្តិវិទ្យា', 'History', 2, 1, UTC_TIMESTAMP(6))
ON DUPLICATE KEY UPDATE Code=VALUES(Code);

-- 8. Students
INSERT INTO Students (Id, AdmissionNumber, KhmerName, EnglishName, DateOfBirth, Gender, Phone, Address, GuardianName, GuardianPhone, GuardianRelationship, Status, CreatedAtUtc) VALUES
(1, 'STU-2025-0001', 'សេង តារា', 'Seng Dara', '2009-05-12', 'Male', '011223344', 'ខណ្ឌដូនពេញ រាជធានីភ្នំពេញ', 'សេង សុខុម', '012998877', 'ឪពុក', 'Active', UTC_TIMESTAMP(6)),
(2, 'STU-2025-0002', 'រ័ត្ន ធីតា', 'Roth Thida', '2009-08-20', 'Female', '011556677', 'ខណ្ឌទួលគោក រាជធានីភ្នំពេញ', 'រ័ត្ន វិសាល', '012445566', 'ឪពុក', 'Active', UTC_TIMESTAMP(6)),
(3, 'STU-2025-0003', 'ម៉ៅ វីរៈ', 'Mao Virak', '2009-03-15', 'Male', '011889900', 'ខណ្ឌចំការមន រាជធានីភ្នំពេញ', 'ម៉ៅ សុផល', '012223311', 'ឪពុក', 'Active', UTC_TIMESTAMP(6)),
(4, 'STU-2025-0004', 'ហេង ចិន្តា', 'Heng Chenda', '2009-11-02', 'Female', '011334455', 'ខណ្ឌបឹងកេងកង រាជធានីភ្នំពេញ', 'ហេង សំបូរ', '012332211', 'ម្តាយ', 'Active', UTC_TIMESTAMP(6)),
(5, 'STU-2025-0005', 'ស៊ុន សុភា', 'Sun Sophear', '2008-04-18', 'Female', '011778899', 'ខណ្ឌសែនសុខ រាជធានីភ្នំពេញ', 'ស៊ុន សុភាព', '012776655', 'ឪពុក', 'Active', UTC_TIMESTAMP(6)),
(6, 'STU-2025-0006', 'ជា សុភ័ក្ត្រ', 'Chea Sopheak', '2007-01-25', 'Male', '011990011', 'ខណ្ឌជ្រោយចង្វារ រាជធានីភ្នំពេញ', 'ជា វ៉ាន់នី', '012990088', 'ម្តាយ', 'Active', UTC_TIMESTAMP(6))
ON DUPLICATE KEY UPDATE AdmissionNumber=VALUES(AdmissionNumber);

-- 9. Enrollments
INSERT INTO Enrollments (Id, StudentId, ClassId, AcademicYearId, EnrolledAt, Status, CreatedAtUtc) VALUES
(1, 1, 1, 1, '2025-10-01', 'Active', UTC_TIMESTAMP(6)),
(2, 2, 1, 1, '2025-10-01', 'Active', UTC_TIMESTAMP(6)),
(3, 3, 1, 1, '2025-10-01', 'Active', UTC_TIMESTAMP(6)),
(4, 4, 2, 1, '2025-10-01', 'Active', UTC_TIMESTAMP(6)),
(5, 5, 3, 1, '2025-10-01', 'Active', UTC_TIMESTAMP(6)),
(6, 6, 4, 1, '2025-10-01', 'Active', UTC_TIMESTAMP(6))
ON DUPLICATE KEY UPDATE Id=VALUES(Id);

-- 10. Fee Categories & Invoices
INSERT INTO FeeCategories (Id, Name, Description, DefaultAmount, IsActive, CreatedAtUtc) VALUES
(1, 'ថ្លៃសិក្សាឆមាសទី១ (Semester 1 Tuition)', 'Tuition fee for Semester 1', 350.00, 1, UTC_TIMESTAMP(6)),
(2, 'ថ្លៃចុះឈ្មោះចូលរៀន (Registration Fee)', 'New student registration', 30.00, 1, UTC_TIMESTAMP(6)),
(3, 'ថ្លៃឯកសណ្ឋាន និងសៀវភៅ (Uniform & Books)', 'Standard textbooks & uniform', 50.00, 1, UTC_TIMESTAMP(6))
ON DUPLICATE KEY UPDATE Name=VALUES(Name);

INSERT INTO StudentInvoices (Id, InvoiceNumber, StudentId, FeeCategoryId, AcademicYearId, Amount, DiscountAmount, TotalAmount, PaidAmount, DueDate, Status, CreatedAtUtc) VALUES
(1, 'INV-2025-0001', 1, 1, 1, 350.00, 0.00, 350.00, 350.00, '2025-11-15', 'Paid', UTC_TIMESTAMP(6)),
(2, 'INV-2025-0002', 2, 1, 1, 350.00, 0.00, 350.00, 200.00, '2025-11-15', 'PartiallyPaid', UTC_TIMESTAMP(6)),
(3, 'INV-2025-0003', 3, 1, 1, 350.00, 0.00, 350.00, 0.00, '2025-11-15', 'Unpaid', UTC_TIMESTAMP(6))
ON DUPLICATE KEY UPDATE InvoiceNumber=VALUES(InvoiceNumber);

-- 11. Payments
INSERT INTO Payments (Id, ReceiptNumber, InvoiceId, StudentId, Amount, PaymentMethod, ReferenceCode, PaidAtUtc, RecordedByUserId, CreatedAtUtc) VALUES
(1, 'REC-2025-0001', 1, 1, 350.00, 'ABA', 'ABA-TXN-998822', UTC_TIMESTAMP(6), 1, UTC_TIMESTAMP(6)),
(2, 'REC-2025-0002', 2, 2, 200.00, 'Cash', 'CASH-002', UTC_TIMESTAMP(6), 1, UTC_TIMESTAMP(6))
ON DUPLICATE KEY UPDATE ReceiptNumber=VALUES(ReceiptNumber);

-- 12. Announcements
INSERT INTO Announcements (Id, TitleKhmer, TitleEnglish, ContentKhmer, ContentEnglish, TargetRole, IsPinned, PublishedAtUtc, CreatedByUserId, CreatedAtUtc) VALUES
(1, 'ស្វាគមន៍ការបើកបវេសនកាលឆ្នាំសិក្សា ២០២៥-២០២៦', 'Welcome to Academic Year 2025-2026', 'គណៈគ្រប់គ្រងសាលា សូមស្វាគមន៍លោកគ្រូ អ្នកគ្រូ មាតាបិតា និងសិស្សានុសិស្សទាំងអស់។', 'The school management welcomes all teachers, parents, and students to the new academic year.', 'All', 1, UTC_TIMESTAMP(6), 1, UTC_TIMESTAMP(6))
ON DUPLICATE KEY UPDATE TitleKhmer=VALUES(TitleKhmer);

-- 13. School Setting
INSERT INTO SchoolSettings (Id, SchoolNameKhmer, SchoolNameEnglish, Address, Phone, Email, Website, Currency, CurrentAcademicYearId, CreatedAtUtc) VALUES
(1, 'វិទ្យាល័យ ព្រះស៊ីសុវត្ថិ', 'Preah Sisowath High School', 'មហាវិថីព្រះនរោត្តម រាជធានីភ្នំពេញ (Norodom Blvd, Phnom Penh)', '+855 23 723 115', 'contact@sisowath.edu.kh', 'https://sisowath.edu.kh', 'USD', 1, UTC_TIMESTAMP(6))
ON DUPLICATE KEY UPDATE SchoolNameKhmer=VALUES(SchoolNameKhmer);
