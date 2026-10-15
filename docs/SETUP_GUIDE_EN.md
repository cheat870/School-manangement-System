# Setup and Run Guide (English)

## 1. System Requirements

- **Operating System**: Windows 10/11, Windows Server 2019+, or Linux/macOS for API/Web.
- **.NET SDK**: .NET 9.0 (compatible with 9.0.300+).
- **Node.js**: Node.js 18+ (tested on Node v25.9.0, npm 11.7.0).
- **Database**: MySQL Server 8.0 (UTF-8 `utf8mb4`). Fallback SQLite provider included for dev.

---

## 2. Database Setup

### Option A: Official MySQL 8 Server (Recommended)
1. Ensure your MySQL service (e.g. `MySQL80`) is running on port 3306.
2. Log into MySQL client and create the database and seed data:
```bash
mysql -u root -p < database/schema.sql
mysql -u root -p < database/seed.sql
```
3. Set your MySQL password in `src/School.Api/appsettings.json` or `.env`:
```json
"ConnectionStrings": {
  "DefaultConnection": "Server=localhost;Port=3306;Database=SchoolManagementSystem;User=root;Password=YOUR_PASSWORD;CharSet=utf8mb4;"
}
```

### Option B: Automatic Dev Mode
The application automatically checks MySQL availability. If MySQL credentials are not yet configured, it automatically initializes a local SQLite database (`school_dev.db`) with full Khmer seed data so development is never blocked!

---

## 3. Running the ASP.NET Core API

```bash
# Restore and Build
dotnet build SchoolManagementSystem.sln

# Run API Server (Runs on http://localhost:5000)
dotnet run --project src/School.Api
```

- Swagger UI: `http://localhost:5000/swagger`
- Health check: `http://localhost:5000/api/v1/settings/health`

---

## 4. Running the Next.js Web Frontend

```bash
cd src/School.Web
npm install
npm run dev
```

- Web Portal: `http://localhost:3000`
- Language switching: Toggle between English and ភាសាខ្មែរ via the header button.

---

## 5. Running the Windows WPF Desktop App

```bash
dotnet run --project src/School.Desktop
```

---

## 6. Running Automated Tests

```bash
dotnet test SchoolManagementSystem.sln
```
All unit tests and integration tests will execute and report passing status.
