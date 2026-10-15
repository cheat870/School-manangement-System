-- SchoolManagementSystem: MySQL 8 Initial & Demo Seed Data (University Edition - RUPP)
USE SchoolManagementSystem;

-- 1. Roles
INSERT INTO Roles (Id, Name, Description, CreatedAtUtc) VALUES
(1, 'SuperAdmin', 'Global system administrator', UTC_TIMESTAMP(6)),
(2, 'SchoolAdmin', 'University President and Rectorate staff', UTC_TIMESTAMP(6)),
(3, 'Principal', 'Dean / Academic Vice-Rector', UTC_TIMESTAMP(6)),
(4, 'Teacher', 'Professors and Lecturers', UTC_TIMESTAMP(6)),
(5, 'Accountant', 'University Finance and Bursar Office', UTC_TIMESTAMP(6)),
(6, 'Registrar', 'Student Admissions and Academic Records', UTC_TIMESTAMP(6)),
(7, 'Student', 'University Student Portal Access', UTC_TIMESTAMP(6)),
(8, 'Parent', 'Guardian and Sponsor Portal Access', UTC_TIMESTAMP(6))
ON DUPLICATE KEY UPDATE Name=VALUES(Name);

-- 2. SuperAdmin User (Password: Admin@123)
INSERT INTO Users (Id, Username, Email, PasswordHash, FullNameKhmer, FullNameEnglish, Phone, Role, IsActive, CreatedAtUtc) VALUES
(1, 'admin', 'admin@rupp.edu.kh', '100000.p0Z5V3q6r9M=.nB8p3K7mQ2w1X4vY6zL9rT8s=', 'អ្នកគ្រប់គ្រង សាកលវិទ្យាល័យ', 'University Administrator', '012345678', 'SuperAdmin', 1, UTC_TIMESTAMP(6)),
(2, 'accountant', 'bursar@rupp.edu.kh', '100000.p0Z5V3q6r9M=.nB8p3K7mQ2w1X4vY6zL9rT8s=', 'កែវ សុវណ្ណារ៉ា', 'Keo Sovannara (Bursar)', '012888999', 'Accountant', 1, UTC_TIMESTAMP(6)),
(3, 'registrar', 'registrar@rupp.edu.kh', '100000.p0Z5V3q6r9M=.nB8p3K7mQ2w1X4vY6zL9rT8s=', 'លឹម ចរិយា', 'Lim Chariya (Registrar)', '098765432', 'Registrar', 1, UTC_TIMESTAMP(6))
ON DUPLICATE KEY UPDATE Username=VALUES(Username);

-- 3. Academic Year 2025-2026
INSERT INTO AcademicYears (Id, Name, StartDate, EndDate, IsActive, CreatedAtUtc) VALUES
(1, '2025-2026', '2025-10-01', '2026-08-31', 1, UTC_TIMESTAMP(6))
ON DUPLICATE KEY UPDATE Name=VALUES(Name);

-- 4. Semesters
INSERT INTO Terms (Id, AcademicYearId, Name, StartDate, EndDate, IsCurrent, CreatedAtUtc) VALUES
(1, 1, 'ឆមាសទី១ (Semester 1)', '2025-10-01', '2026-02-28', 1, UTC_TIMESTAMP(6)),
(2, 1, 'ឆមាសទី២ (Semester 2)', '2026-03-01', '2026-08-31', 0, UTC_TIMESTAMP(6))
ON DUPLICATE KEY UPDATE Name=VALUES(Name);

-- 5. Professors & Lecturers
INSERT INTO Teachers (Id, EmployeeNumber, KhmerName, EnglishName, Email, Phone, Department, Specialization, Status, CreatedAtUtc) VALUES
(1, 'PROF-2025-001', 'បណ្ឌិត ឡាយ សុវណ្ណ', 'Dr. Sovann Lay (Ph.D.)', 'lay.sovann@rupp.edu.kh', '012111222', 'មហាវិទ្យាល័យវិទ្យាសាស្ត្រ (Computer Science)', 'AI & Distributed Systems', 'Active', UTC_TIMESTAMP(6)),
(2, 'PROF-2025-002', 'សាស្ត្រាចារ្យរង កែវ ចរិយា', 'Assoc. Prof. Chariya Keo', 'keo.chariya@rupp.edu.kh', '012333444', 'មហាវិទ្យាល័យពាណិជ្ជកម្ម និងសេដ្ឋកិច្ច (Finance)', 'Corporate Finance & Auditing', 'Active', UTC_TIMESTAMP(6)),
(3, 'PROF-2025-003', 'បណ្ឌិត ហេង វុទ្ធី', 'Dr. Vuthy Heng (Ph.D.)', 'heng.vuthy@rupp.edu.kh', '012555666', 'មហាវិទ្យាល័យវិស្វកម្ម (Telecom & Network)', 'Cloud & Cybersecurity', 'Active', UTC_TIMESTAMP(6)),
(4, 'PROF-2025-004', 'សាស្ត្រាចារ្យ ម៉ម សុភ័ក្ត្រ', 'Lecturer Sopheak Mom (M.Ed.)', 'mom.sopheak@rupp.edu.kh', '012777888', 'វិទ្យាស្ថានភាសាបរទេស (IFL)', 'Academic English & Linguistics', 'Active', UTC_TIMESTAMP(6))
ON DUPLICATE KEY UPDATE EmployeeNumber=VALUES(EmployeeNumber);

-- 6. Degree Cohorts / Course Sections
INSERT INTO SchoolClasses (Id, Name, GradeLevel, AcademicYearId, HomeroomTeacherId, RoomNumber, Capacity, CreatedAtUtc) VALUES
(1, 'CS-Y3-M1', 'បរិញ្ញាបត្រ វិទ្យាសាស្ត្រកុំព្យូទ័រ ឆ្នាំទី៣ (B.Sc. CS Year 3)', 1, 1, 'Hall-302', 45, UTC_TIMESTAMP(6)),
(2, 'CS-Y3-M2', 'បរិញ្ញាបត្រ វិទ្យាសាស្ត្រកុំព្យូទ័រ ឆ្នាំទី៣ (B.Sc. CS Year 3)', 1, 1, 'Lab-104', 35, UTC_TIMESTAMP(6)),
(3, 'IT-Y2-A', 'បរិញ្ញាបត្រ បច្ចេកវិទ្យាព័ត៌មាន ឆ្នាំទី២ (B.Sc. IT Year 2)', 1, 3, 'STEM-201', 40, UTC_TIMESTAMP(6)),
(4, 'BA-Y4-Grad', 'បរិញ្ញាបត្រ គ្រប់គ្រងពាណិជ្ជកម្ម ឆ្នាំទី៤ (B.B.A. Year 4)', 1, 2, 'Biz-405', 50, UTC_TIMESTAMP(6))
ON DUPLICATE KEY UPDATE Name=VALUES(Name);

-- 7. University Courses with Credits
INSERT INTO Subjects (Id, Code, KhmerName, EnglishName, CreditHours, IsActive, CreatedAtUtc) VALUES
(1, 'CS101', 'មូលដ្ឋានគ្រឹះសរសេរកម្មវិធី', 'Intro to Programming (C++/C#)', 3, 1, UTC_TIMESTAMP(6)),
(2, 'CS201', 'រចនាសម្ព័ន្ធទិន្នន័យ និងក្បួនដោះស្រាយ', 'Data Structures & Algorithms', 4, 1, UTC_TIMESTAMP(6)),
(3, 'CS301', 'ប្រព័ន្ធគ្រប់គ្រងមូលដ្ឋានទិន្នន័យ', 'Database Management Systems & SQL', 3, 1, UTC_TIMESTAMP(6)),
(4, 'MATH101', 'គណិតវិទ្យាវិស្វកម្ម', 'Engineering Mathematics & Calculus', 3, 1, UTC_TIMESTAMP(6)),
(5, 'ENG201', 'ភាសាអង់គ្លេសវិជ្ជាជីវៈ', 'Academic & Technical English', 3, 1, UTC_TIMESTAMP(6)),
(6, 'BUS102', 'គោលការណ៍គណនេយ្យ', 'Principles of Financial Accounting', 3, 1, UTC_TIMESTAMP(6)),
(7, 'SE401', 'វិស្វកម្មសូហ្វវែរ និងគម្រោងបញ្ចប់', 'Software Engineering & Capstone', 4, 1, UTC_TIMESTAMP(6))
ON DUPLICATE KEY UPDATE Code=VALUES(Code);

-- 8. University Students
INSERT INTO Students (Id, AdmissionNumber, KhmerName, EnglishName, DateOfBirth, Gender, Phone, Email, Address, GuardianName, GuardianPhone, GuardianRelationship, Status, CreatedAtUtc) VALUES
(1, 'U-2022-0045', 'សេង តារា', 'Seng Dara', '2003-05-12', 'Male', '011223344', 'dara.seng@rupp.edu.kh', 'ខណ្ឌដូនពេញ រាជធានីភ្នំពេញ', 'សេង សុខុម', '012998877', 'ឪពុក', 'Active', UTC_TIMESTAMP(6)),
(2, 'U-2022-0078', 'រ័ត្ន ធីតា', 'Roth Thida', '2003-08-20', 'Female', '011556677', 'thida.roth@rupp.edu.kh', 'ខណ្ឌទួលគោក រាជធានីភ្នំពេញ', 'រ័ត្ន វិសាល', '012445566', 'ឪពុក', 'Active', UTC_TIMESTAMP(6)),
(3, 'U-2022-0102', 'ម៉ៅ វីរៈ', 'Mao Virak', '2003-03-15', 'Male', '011889900', 'virak.mao@rupp.edu.kh', 'ខណ្ឌចំការមន រាជធានីភ្នំពេញ', 'ម៉ៅ សុផល', '012223311', 'ឪពុក', 'Active', UTC_TIMESTAMP(6)),
(4, 'U-2023-0019', 'ហេង ចិន្តា', 'Heng Chenda', '2004-11-02', 'Female', '011334455', 'chenda.heng@rupp.edu.kh', 'ខណ្ឌបឹងកេងកង រាជធានីភ្នំពេញ', 'ហេង សំបូរ', '012332211', 'ម្តាយ', 'Active', UTC_TIMESTAMP(6)),
(5, 'U-2021-0067', 'ស៊ុន សុភា', 'Sun Sophear', '2002-04-18', 'Female', '011778899', 'sophear.sun@rupp.edu.kh', 'ខណ្ឌសែនសុខ រាជធានីភ្នំពេញ', 'ស៊ុន សុភាព', '012776655', 'ឪពុក', 'Active', UTC_TIMESTAMP(6)),
(6, 'U-2022-0215', 'ជា សុភ័ក្ត្រ', 'Chea Sopheak', '2003-01-25', 'Male', '011990011', 'sopheak.chea@rupp.edu.kh', 'ខណ្ឌជ្រោយចង្វារ រាជធានីភ្នំពេញ', 'ជា វ៉ាន់នី', '012990088', 'ម្តាយ', 'Active', UTC_TIMESTAMP(6))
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
(1, 'ថ្លៃសិក្សាឆមាសទី១ (Semester 1 Tuition - 15 Credits)', '15 Credits @ $30/credit', 450.00, 1, UTC_TIMESTAMP(6)),
(2, 'ថ្លៃមន្ទីរពិសោធន៍ STEM Lab (Computer & AI Lab)', 'Access to high-speed research facilities', 50.00, 1, UTC_TIMESTAMP(6)),
(3, 'ថ្លៃការពារសារណា និងបញ្ចប់ការសិក្សា (Thesis Defense)', 'Senior defense and certification', 150.00, 1, UTC_TIMESTAMP(6))
ON DUPLICATE KEY UPDATE Name=VALUES(Name);

INSERT INTO StudentInvoices (Id, InvoiceNumber, StudentId, FeeCategoryId, AcademicYearId, Amount, DiscountAmount, TotalAmount, PaidAmount, DueDate, Status, CreatedAtUtc) VALUES
(1, 'INV-2025-0001', 1, 1, 1, 450.00, 0.00, 450.00, 450.00, '2025-11-15', 'Paid', UTC_TIMESTAMP(6)),
(2, 'INV-2025-0002', 2, 1, 1, 450.00, 0.00, 450.00, 250.00, '2025-11-15', 'PartiallyPaid', UTC_TIMESTAMP(6)),
(3, 'INV-2025-0003', 3, 1, 1, 450.00, 0.00, 450.00, 0.00, '2025-11-15', 'Unpaid', UTC_TIMESTAMP(6))
ON DUPLICATE KEY UPDATE InvoiceNumber=VALUES(InvoiceNumber);

-- 11. Payments
INSERT INTO Payments (Id, ReceiptNumber, InvoiceId, StudentId, Amount, PaymentMethod, ReferenceCode, PaidAtUtc, RecordedByUserId, CreatedAtUtc) VALUES
(1, 'REC-2025-0001', 1, 1, 450.00, 'ABA', 'ABA-TXN-998822', UTC_TIMESTAMP(6), 1, UTC_TIMESTAMP(6)),
(2, 'REC-2025-0002', 2, 2, 250.00, 'Cash', 'CASH-002', UTC_TIMESTAMP(6), 1, UTC_TIMESTAMP(6))
ON DUPLICATE KEY UPDATE ReceiptNumber=VALUES(ReceiptNumber);

-- 12. University Announcements
INSERT INTO Announcements (Id, TitleKhmer, TitleEnglish, ContentKhmer, ContentEnglish, TargetRole, IsPinned, PublishedAtUtc, CreatedByUserId, CreatedAtUtc) VALUES
(1, 'ស្វាគមន៍និស្សិតថ្មីចូលសិក្សាឆ្នាំសិក្សា ២០២៥-២០២៦', 'Welcome to RUPP Academic Year 2025-2026', 'សាកលវិទ្យាល័យភូមិន្ទភ្នំពេញ សូមស្វាគមន៍យ៉ាងកក់ក្តៅចំពោះសាស្ត្រាចារ្យ និងនិស្សិតទាំងអស់ក្នុងការចាប់ផ្តើមឆ្នាំសិក្សាថ្មី។', 'The Royal University of Phnom Penh warmly welcomes all professors, researchers, and university students to the 2025-2026 academic year.', 'All', 1, UTC_TIMESTAMP(6), 1, UTC_TIMESTAMP(6)),
(2, 'កាលវិភាគចុះឈ្មោះមុខវិជ្ជា និងក្រេឌីតឆមាសទី១', 'Course Registration & Add/Drop Period - Semester 1', 'ការិយាល័យសិក្សា សូមជូនដំណឹងដល់និស្សិតគ្រប់ដេប៉ាតឺម៉ង់ ឱ្យមកបំពេញការចុះឈ្មោះក្រេឌីតមុខវិជ្ជាឆមាសទី១ តាមប្រព័ន្ធអនឡាញ។', 'The Academic Affairs Office announces that course and credit registration for Semester 1 is open via the student portal.', 'All', 0, UTC_TIMESTAMP(6), 1, UTC_TIMESTAMP(6))
ON DUPLICATE KEY UPDATE Id=VALUES(Id);
