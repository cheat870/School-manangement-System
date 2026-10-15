# 🎓 UniversityManagementSystem (ប្រព័ន្ធគ្រប់គ្រងសាកលវិទ្យាល័យ)
### Complete Enterprise-Grade Higher Education Platform for Royal University of Phnom Penh (សាកលវិទ្យាល័យភូមិន្ទភ្នំពេញ - RUPP)

[![.NET 9](https://img.shields.io/badge/.NET-9.0-512BD4?logo=dotnet)](https://dotnet.microsoft.com/)
[![Next.js 16](https://img.shields.io/badge/Next.js-16.0-000000?logo=next.js)](https://nextjs.org/)
[![WPF MVVM](https://img.shields.io/badge/WPF-MVVM-0078D7?logo=windows)](https://learn.microsoft.com/en-us/dotnet/desktop/wpf/)
[![MySQL 8](https://img.shields.io/badge/MySQL-8.0-4479A1?logo=mysql)](https://www.mysql.com/)
[![Tailwind CSS v4](https://img.shields.io/badge/Tailwind-CSS%20v4-38B2AC?logo=tailwind-css)](https://tailwindcss.com/)
[![Tests Passing](https://img.shields.io/badge/Tests-18%20Passed-brightgreen)](https://github.com/)
[![Localization](https://img.shields.io/badge/Localization-Khmer%20%7C%20English-blue)](docs/SETUP_GUIDE_KH.md)

---

## 🌟 1. Project Overview (ទិដ្ឋភាពទូទៅនៃគម្រោង)

**UniversityManagementSystem** is an enterprise-grade, full-stack higher education platform built for universities and tertiary academic institutions, featuring native **Khmer and English** bilingual support, strict role-based access control (RBAC), credit-hour curriculum management, 4.0 GPA grading and transcripts, immutable financial ledgers, and synchronized access across web and desktop platforms.

The solution is partitioned into:
1. **Centralized REST API (`School.Api`)**: ASP.NET Core 9 Web API using Clean Architecture, Entity Framework Core, Pomelo MySQL 8 provider, and JWT authentication.
2. **Modern Web Application (`School.Web`)**: Next.js 16 with React 19, TypeScript, App Router, Tailwind CSS, Lucide icons, responsive design, and instant Khmer/English toggling.
3. **Windows Desktop Application (`School.Desktop`)**: C# WPF with MVVM (`CommunityToolkit.Mvvm`), responsive DataGrids, localization engine, and secure API client.
4. **Relational Database (`database/`)**: MySQL 8 database with UTF-8 `utf8mb4_unicode_ci` for accurate Khmer Unicode rendering, unique constraints, and foreign key relations.
5. **Automated Test Suites (`tests/`)**: Unit and integration test suites covering grading algorithms, financial rules, duplicate prevention, and authorization.

---

## 🏛️ 2. Architecture & Solution Structure (រចនាសម្ព័ន្ធគម្រោង)

```
SchoolManagementSystem/
├── SchoolManagementSystem.sln            # Root Visual Studio Solution (7 Projects)
├── src/
│   ├── School.Domain/                   # Core Entities, Value Objects & Domain Enums
│   │   ├── Entities/                    # Person, Academic, Attendance, Grade, Finance, Security
│   │   └── Enums/                       # UserRoleType, AttendanceStatus, InvoiceStatus, etc.
│   ├── School.Application/              # Application Logic, Interfaces, DTOs & Services
│   │   ├── Common/                      # ApiResponse<T>, PagedResult<T>, ApiError
│   │   ├── DTOs/                        # Request & Response Data Transfer Objects
│   │   ├── Interfaces/                  # DbContext, Token, Audit & User Services
│   │   └── Services/                    # Auth, Students, Teachers, Academics, Attendance, Finance
│   ├── School.Infrastructure/           # EF Core 9 Persistence & External Services
│   │   ├── Persistence/                 # ApplicationDbContext, Model Configurations
│   │   └── Services/                    # TokenService, PasswordHasher, DbInitializer (Seed)
│   ├── School.Api/                      # ASP.NET Core 9 Web API
│   │   ├── Controllers/                 # REST Endpoints (/api/v1/...)
│   │   ├── Middleware/                  # Centralized Exception & Security Middleware
│   │   └── Program.cs                   # DI Container, Swagger, CORS, MySQL/SQLite Probe
│   ├── School.Web/                      # Next.js 16 Web Application
│   │   ├── app/                         # App Router (layout.tsx, page.tsx, globals.css)
│   │   ├── components/                  # Bilingual Dashboard, Students, Classes, Finance Views
│   │   ├── context/                     # LanguageContext (Khmer/EN) & AuthContext
│   │   ├── lib/                         # Typed API client, Mock Fallback, Types
│   │   └── messages/                    # Dictionaries (en.ts, km.ts)
│   └── School.Desktop/                  # C# WPF Windows Desktop Application
│       ├── ViewModels/                  # MainViewModel (CommunityToolkit.Mvvm)
│       ├── Views/                       # MainWindow.xaml (Modern Dark Slate & Purple UI)
│       └── Services/                    # ApiClient, LocalizationService (Khmer/EN)
├── tests/
│   ├── School.UnitTests/                # Unit Tests (Finance & Grade Calculation)
│   └── School.IntegrationTests/         # Integration Tests (WebApplicationFactory API Tests)
├── database/
│   ├── schema.sql                       # MySQL 8 DDL with utf8mb4 & constraints
│   ├── seed.sql                         # Khmer & English realistic seed data
│   └── backup_restore.ps1               # Automated backup & restore utility script
├── docs/                                # Technical Documentation & Manuals
│   ├── DATABASE_ERD.md                  # Entity Relationship Diagram & Rules
│   ├── API_DOCUMENTATION.md             # REST API Endpoints Specification
│   ├── SETUP_GUIDE_EN.md                # English Setup Guide
│   ├── SETUP_GUIDE_KH.md                # Khmer Setup Guide (ការណែនាំជាភាសាខ្មែរ)
│   ├── DEPLOYMENT_GUIDE.md              # Production Deployment & IIS/Linux Setup
│   └── TROUBLESHOOTING.md               # Operations & Diagnostics Guide
├── .env.example                         # Environment configuration template
└── README.md                            # Main project documentation
```

---

## 👥 3. User Roles & Security Matrix (តួនាទីនិងការអនុញ្ញាត)

The system enforces strict server-side **Role-Based Access Control (RBAC)**:

| Role (តួនាទី) | Description & Key Permissions |
| :--- | :--- |
| **SuperAdmin** | Full system control, global school profile, audit logs, database maintenance. |
| **SchoolAdmin** | Staff & student onboarding, class allocations, user account lifecycle. |
| **Principal** | Academic oversight, report card validation, attendance & grade audit. |
| **Teacher** | Record attendance, enter exam scores for assigned classes, submit grades. |
| **Accountant** | Generate fee structures, issue student invoices, record payments, print receipts. |
| **Registrar** | Student enrollment, admissions, transfers, student identity cards. |
| **Student** | View timetable, grades, attendance record, invoices, school announcements. |
| **Parent** | Monitor linked children's attendance, grades, fee balances, school notices. |

---

## 🔑 4. Default Seed Credentials (គណនីគំរូសម្រាប់សាកល្បង)

The database seed provides ready-to-test accounts for every role:

| Role | Username | Default Password | Full Name (Khmer & English) |
| :--- | :--- | :--- | :--- |
| **SuperAdmin** | `admin` | `Admin@123` | លី ម៉េងហួរ (Meng Hour Ly) |
| **Accountant** | `accountant` | `Accountant@123` | កែវ មុនី (Mony Keo) |
| **Teacher** | `teacher.sok` | `Teacher@123` | សុខ វិបុល (Vibol Sok) |
| **Student** | `student.dara` | `Student@123` | ចាន់ តារា (Dara Chan) |
| **Parent** | `parent.sovann` | `Parent@123` | ចាន់ សុវណ្ណ (Sovann Chan) |
| **Registrar** | `registrar` | `Registrar@123` | ហេង សុភ័ក្រ (Sopheak Heng) |

---

## 🚀 5. Quickstart Guide (ការដំឡើងនិងចាប់ផ្តើមដំណើរការ)

### Prerequisites:
- [.NET 9 SDK](https://dotnet.microsoft.com/download/dotnet/9.0)
- [Node.js 18+ (Node 20+ Recommended)](https://nodejs.org/)
- [MySQL 8 Community Server](https://dev.mysql.com/downloads/mysql/) *(Optional in dev: API includes automatic embedded SQLite fallback)*

### Step 1: Database Setup (MySQL 8)
```powershell
# Open MySQL CLI or Workbench and run:
mysql -u root -p < database/schema.sql
mysql -u root -p SchoolManagementSystem < database/seed.sql
```
*Note: If MySQL is not running or credentials are not yet configured, the API will automatically use `school_dev.db` (SQLite) and seed it automatically!*

### Step 2: Start the ASP.NET Core API
```powershell
cd src/School.Api
dotnet run
```
- API Endpoint: `http://localhost:5000`
- Swagger Documentation: `http://localhost:5000/swagger`

### Step 3: Start the Next.js Web Application
```powershell
cd src/School.Web
npm install
npm run dev
```
- Web Application: `http://localhost:3000`
- Toggle between **English** and **ខ្មែរ (Khmer)** using the language selector in the top bar.

### Step 4: Run the Windows Desktop Application (WPF)
```powershell
cd src/School.Desktop
dotnet run
```
- The desktop app connects directly to the backend API with full MVVM data binding, live statistics, and instant language switching.

---

## 🧪 6. Automated Testing (ការធ្វើតេស្តស្វ័យប្រវត្តិ)

Run all unit and integration tests across the entire solution:
```powershell
dotnet test SchoolManagementSystem.sln
```

### Test Coverage Highlights:
- **`GradeCalculationTests`**: Grade boundaries, weighted exam totals, invalid score boundary rejection.
- **`FinanceBusinessLogicTests`**: Zero & negative payment prevention, balance deduction, duplicate receipt number rejection, transaction integrity.
- **`AuthAndEndpointIntegrationTests`**: End-to-end integration tests using `WebApplicationFactory<Program>`, verifying JWT generation, protected endpoint 401 rejections, and authenticated endpoint responses.

---

## 📚 7. Technical Documentation Links (ឯកសារបច្ចេកទេស)

- 📊 **[Database ERD & Schema (docs/DATABASE_ERD.md)](docs/DATABASE_ERD.md)**: Full entity relational diagram, foreign keys, and constraint rules.
- 🔌 **[REST API Documentation (docs/API_DOCUMENTATION.md)](docs/API_DOCUMENTATION.md)**: Endpoints, request/response models, and status codes.
- 🇬🇧 **[English Setup Guide (docs/SETUP_GUIDE_EN.md)](docs/SETUP_GUIDE_EN.md)**: Developer setup instructions in English.
- 🇰🇭 **[Khmer Setup Guide (docs/SETUP_GUIDE_KH.md)](docs/SETUP_GUIDE_KH.md)**: ការណែនាំអំពីការដំឡើងនិងការប្រើប្រាស់ជាភាសាខ្មែរ។
- 🚢 **[Production Deployment Guide (docs/DEPLOYMENT_GUIDE.md)](docs/DEPLOYMENT_GUIDE.md)**: Linux systemd, Windows IIS, Docker, and Nginx reverse proxy.
- 🔧 **[Troubleshooting Guide (docs/TROUBLESHOOTING.md)](docs/TROUBLESHOOTING.md)**: Operational diagnostics, CORS, port collisions, and database recovery.

---

## 🛡️ 8. Security & Business Rules Highlights

1. **Password Security**: Cryptographically salted PBKDF2 with 100,000 iterations via `PasswordHasher`.
2. **Session & Tokens**: Short-lived JWT access tokens and cryptographically random 64-byte refresh tokens with automatic revocation on reuse.
3. **Audit Trails**: Non-repudiable audit logging for grade changes, student enrollment updates, and payment allocations.
4. **Financial Safety**: Payments use database isolation transactions to prevent double charging. Finalized receipts cannot be deleted arbitrarily.
5. **Khmer Unicode Fidelity**: Full `utf8mb4_unicode_ci` compliance across all database tables, API JSON serialization, and UI web typography using Kantumruy Pro.

---

## 🏛️ University Profile
- **Institution**: Royal University of Phnom Penh (សាកលវិទ្យាល័យភូមិន្ទភ្នំពេញ - RUPP)
- **Academic Year**: 2025-2026 (Semester 1 & 2)
- **Degree Programs**: Bachelor of Science (B.Sc.), Bachelor of Business Administration (B.B.A.), Master's Degree (M.Sc.)
- **Credit Standard**: 120-140 Credit Hours for Bachelor's Degree Graduation (4.0 GPA scale)
- **Ministry Accreditation**: MOEYS-HE-RUPP-001
- **Campus Location**: Russian Federation Blvd, Toul Kork, Phnom Penh, Kingdom of Cambodia (រាជធានីភ្នំពេញ)
