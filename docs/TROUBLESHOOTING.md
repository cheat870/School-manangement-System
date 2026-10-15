# School Management System - Troubleshooting & Operations Guide
# ការដោះស្រាយបញ្ហានិងការប្រតិបត្តិការប្រព័ន្ធ

This document covers common operational issues, diagnostics, and step-by-step solutions for the **SchoolManagementSystem** across the ASP.NET Core Backend, Next.js Web Frontend, WPF Desktop Client, and MySQL 8 Database.

---

## 1. Database & Persistence Troubleshooting (ការដោះស្រាយបញ្ហា Database)

### Issue 1.1: MySQL Connection Refused or Access Denied (Error 1045 / 2003)
**Symptom:**
```
Pomelo.EntityFrameworkCore.MySql: Unable to connect to any of the specified MySQL hosts.
OR: Access denied for user 'root'@'localhost' (using password: YES)
```
**Diagnostic Steps:**
1. Check if the MySQL 8 service is running:
   ```powershell
   Get-Service -Name MySQL80
   ```
   If stopped:
   ```powershell
   Start-Service -Name MySQL80
   ```
2. Verify MySQL port listener:
   ```powershell
   netstat -ano | findstr 3306
   ```
3. Test your connection string credentials using PowerShell:
   ```powershell
   # Test TCP handshake
   Test-NetConnection -ComputerName 127.0.0.1 -Port 3306
   ```

**Solution & Safe Fallback:**
- Update `ConnectionStrings:DefaultConnection` in `src/School.Api/appsettings.json` with the exact credentials:
  ```json
  "Server=localhost;Port=3306;Database=SchoolManagementSystem;User=root;Password=YourSecurePassword;CharSet=utf8mb4;"
  ```
- **Built-in Resilience**: The API has an automatic connectivity probe in `src/School.Api/Program.cs`. If MySQL credentials fail or MySQL is offline, the API automatically falls back to an embedded SQLite database (`school_dev.db`) in the root directory and seeds default users and records automatically.

---

### Issue 1.2: Khmer Unicode Rendering as `???` or Mojibake in MySQL
**Symptom:**
Khmer names like `សុខ វិបុល` appear as `???` or `ááá»á`.

**Solution:**
Ensure MySQL database and tables use `utf8mb4` and collation `utf8mb4_unicode_ci`:
```sql
ALTER DATABASE SchoolManagementSystem
  CHARACTER SET = utf8mb4
  COLLATE = utf8mb4_unicode_ci;
```
Ensure connection string contains `CharSet=utf8mb4;`.

---

### Issue 1.3: Resetting Database to Clean State
**Solution:**
You can re-execute the idempotent schema and seed scripts:
```powershell
# In PowerShell:
Get-Content database/schema.sql | mysql -u root -p
Get-Content database/seed.sql | mysql -u root -p
```
Or delete `school_dev.db` when operating in SQLite fallback mode; the API will automatically re-create and re-seed the full dataset on next startup.

---

## 2. Backend ASP.NET Core API Issues (ការដោះស្រាយបញ្ហា Backend API)

### Issue 2.1: Port Already in Use (Address already in use: 5000 / 5001)
**Symptom:**
```
System.IO.IOException: Failed to bind to address http://localhost:5000: address already in use.
```

**Solution:**
Find the occupying PID and terminate it:
```powershell
netstat -ano | findstr :5000
# Terminate process by PID (e.g., PID 12344)
Stop-Process -Id <PID> -Force
```
Or specify an alternative port in `src/School.Api/Properties/launchSettings.json` or command line:
```powershell
dotnet run --project src/School.Api --urls "http://localhost:5050"
```

---

### Issue 2.2: CORS Rejection in Browser
**Symptom:**
Console shows: `Access to fetch at 'http://localhost:5000/api/v1/auth/login' from origin 'http://localhost:3000' has been blocked by CORS policy`.

**Solution:**
Verify that `src/School.Api/Program.cs` CORS policy includes `http://localhost:3000`:
```csharp
builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowWebClient", policy =>
    {
        policy.WithOrigins("http://localhost:3000", "https://localhost:3000")
              .AllowAnyHeader()
              .AllowAnyMethod()
              .AllowCredentials();
    });
});
```

---

### Issue 2.3: 401 Unauthorized / Expired JWT Token
**Symptom:**
Endpoints return:
```json
{
  "success": false,
  "error": {
    "code": "UNAUTHORIZED",
    "message": "Token expired or invalid"
  }
}
```

**Solution:**
- The default access token lifetime is 60 minutes.
- When expired, call `POST /api/v1/auth/refresh-token` with the refresh token to obtain a new access token without requiring re-login.
- If clock skew occurs across development containers, ensure the host machine's clock is synchronized.

---

## 3. Next.js Web Frontend Issues (ការដោះស្រាយបញ្ហា Web Frontend)

### Issue 3.1: Module Not Found or Tailwind CSS Compilation Errors
**Symptom:**
`Module not found: Can't resolve '@/components/...'` or Tailwind style glitches.

**Solution:**
1. Check `tsconfig.json` path mappings:
   ```json
   "paths": {
     "@/*": ["./src/*"]
   }
   ```
2. Clear Next.js build cache:
   ```powershell
   Remove-Item -Recurse -Force src/School.Web/.next
   cd src/School.Web
   npm run build
   ```

---

### Issue 3.2: API Connection Offline Fallback Mode
**Symptom:**
Yellow warning banner: *"API Connection Offline - Working in Demo / Mock Data Mode"*.

**Explanation & Fix:**
The web frontend in `src/School.Web/lib/api.ts` includes an intelligent resilient proxy:
- If `http://localhost:5000` is unreachable, the web client seamlessly loads local seed state so that the user interface, tables, navigation, and language switcher remain fully interactive.
- To connect to the live backend, ensure `src/School.Api` is running:
  ```powershell
  dotnet run --project src/School.Api
  ```
- Verify environment variable in `src/School.Web/.env.local`:
  ```
  NEXT_PUBLIC_API_URL=http://localhost:5000
  ```

---

### Issue 3.3: Khmer Fonts Not Rendering Smoothly
**Symptom:**
Khmer characters look uneven or overlap on older Windows / Linux browsers.

**Solution:**
`src/School.Web/app/layout.tsx` imports Google Fonts:
- **Kantumruy Pro**: Designed specifically for modern Khmer UI readability.
- **Inter**: For clean, crisp English typography.
Ensure internet connectivity on first load so Google Fonts can cache, or verify fallback font family stack in `layout.tsx`:
```css
font-family: 'Kantumruy Pro', 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
```

---

## 4. WPF Windows Desktop Application Issues (ការដោះស្រាយបញ្ហា Windows App)

### Issue 4.1: Desktop App Crashes on Startup
**Diagnostic Steps:**
1. Ensure .NET 9 Desktop Runtime is installed:
   ```powershell
   dotnet --list-runtimes
   # Should include: Microsoft.WindowsDesktop.App 9.0.x
   ```
2. Run from terminal to view console stack trace:
   ```powershell
   dotnet run --project src/School.Desktop
   ```

---

### Issue 4.2: Login Fails with "Network Error / មិនអាចភ្ជាប់ទៅកាន់ Server"
**Solution:**
- The WPF application targets `http://localhost:5000/api/v1/` by default in `src/School.Desktop/Services/ApiClient.cs`.
- If your API is running on a different port (e.g., `5050`), update the base address in `ApiClient.cs` or set the system environment variable `SCHOOL_API_URL`.

---

## 5. Security & Business Logic FAQs (សំណួរទូទៅអំពីសុវត្ថិភាពនិងច្បាប់អាជីវកម្ម)

### Q: Why can't a Teacher edit fee records or change user roles?
**A:** Role-based permission checks are enforced strictly on the ASP.NET Core API server via `[Authorize(Roles = "SuperAdmin,SchoolAdmin,Accountant")]`. Calling the endpoint directly with a Teacher JWT will return HTTP 403 Forbidden.

### Q: How does duplicate attendance prevention work?
**A:** `AttendanceRecords` has a composite database unique index on `(StudentId, ClassId, AttendanceDate)`. An attempt to submit attendance twice for the same student on the same date triggers a database constraint check and is converted to a clean validation error: `"Attendance has already been recorded for this student today."`

### Q: Can finalized payments or invoices be deleted?
**A:** No. Deleting finalized financial records is prohibited by business rules. Instead, transactions are cancelled or reversed with an audit trail logged to the `AuditLogs` table.

---

## 6. Emergency Recovery Checklist (បញ្ជីត្រួតពិនិត្យពេលមានអាសន្ន)

| Step | Action | Command / Procedure |
| :--- | :--- | :--- |
| **1** | Database Backup | `powershell -File database/backup_restore.ps1 -Action backup` |
| **2** | Check API Health | Inspect `http://localhost:5000/swagger` or `http://localhost:5000/api/v1/settings` |
| **3** | Restore from Backup | `powershell -File database/backup_restore.ps1 -Action restore -BackupFile database/backups/<filename>.sql` |
| **4** | Reset Admin Password | Re-seed admin user with `database/seed.sql` or use `AuthService.HashPassword("NewPassword")` |
