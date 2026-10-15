# ការណែនាំអំពីការដំឡើង និងដំណើរការប្រព័ន្ធ (ភាសាខ្មែរ)

## ១. តម្រូវការប្រព័ន្ធ (System Requirements)

- **ប្រព័ន្ធប្រតិបត្តិការ (OS)**: Windows 10/11, Windows Server 2019+ ឬ Linux/macOS។
- **.NET SDK**: .NET 9.0 (កំណែ 9.0.300 ឡើងទៅ)។
- **Node.js**: កំណែ 18 ឡើងទៅ (បានធ្វើតេស្តលើ Node v25.9.0 និង npm 11.7.0)។
- **មូលដ្ឋានទិន្នន័យ (Database)**: MySQL Server 8.0 ប្រើប្រាស់ Character Set `utf8mb4` ដើម្បីគាំទ្រអក្សរខ្មែរពេញលេញ។

---

## ២. ការរៀបចំមូលដ្ឋានទិន្នន័យ (MySQL Setup)

### វិធីសាស្ត្រទី ១៖ ប្រើប្រាស់ MySQL 8 Server ផ្ទាល់
១. ពិនិត្យមើលសេវាកម្ម MySQL នៅលើកុំព្យូទ័ររបស់អ្នក (Port: 3306)។
២. ដំណើរការ SQL scripts ដើម្បីបង្កើតតារាង និងទិន្នន័យគំរូជាភាសាខ្មែរ៖
```bash
mysql -u root -p < database/schema.sql
mysql -u root -p < database/seed.sql
```
៣. កំណត់ពាក្យសម្ងាត់ MySQL ក្នុងឯកសារ `src/School.Api/appsettings.json` ឬ `.env`៖
```json
"ConnectionStrings": {
  "DefaultConnection": "Server=localhost;Port=3306;Database=SchoolManagementSystem;User=root;Password=YOUR_PASSWORD;CharSet=utf8mb4;"
}
```

### វិធីសាស្ត្រទី ២៖ ដំណើរការដោយស្វ័យប្រវត្តិ (Auto-fallback)
ប្រព័ន្ធមានសមត្ថភាពត្រួតពិនិត្យការតភ្ជាប់ MySQL ដោយស្វ័យប្រវត្តិ។ ប្រសិនបើពុំទាន់បានកំណត់ពាក្យសម្ងាត់ MySQL ទេនោះ ប្រព័ន្ធនឹងប្តូរទៅប្រើ SQLite (`school_dev.db`) ដោយស្វ័យប្រវត្តិ ព្រមទាំងបញ្ចូលទិន្នន័យគំរូជាភាសាខ្មែរភ្លាមៗ ដើម្បីធានាថាការអភិវឌ្ឍមិនរអាក់រអួល។

---

## ៣. ដំណើរការ ASP.NET Core API Backend

```bash
# សាងសង់គម្រោង
dotnet build SchoolManagementSystem.sln

# ដំណើរការ Server API (Port 5000)
dotnet run --project src/School.Api
```

- ផ្ទាំងឯកសារ API (Swagger UI): `http://localhost:5000/swagger`
- ពិនិត្យសុខភាពប្រព័ន្ធ (Health Check): `http://localhost:5000/api/v1/settings/health`

---

## ៤. ដំណើរការ Next.js Web Frontend

```bash
cd src/School.Web
npm install
npm run dev
```

- ផ្ទាំងគ្រប់គ្រងលើ Web: `http://localhost:3000`
- អាចប្តូរភាសារវាង **ភាសាខ្មែរ** និង **English** បានយ៉ាងងាយស្រួលនៅលើ Menu ខាងលើ។

---

## ៥. ដំណើរការកម្មវិធីកុំព្យូទ័រ Windows WPF Desktop

```bash
dotnet run --project src/School.Desktop
```

---

## ៦. គណនីគំរូសម្រាប់ចូលប្រើប្រាស់ (Default Demo Accounts)

| តួនាទី (Role) | ឈ្មោះគណនី (Username) | ពាក្យសម្ងាត់ (Password) | សិទ្ធិប្រើប្រាស់ |
| :--- | :--- | :--- | :--- |
| **SuperAdmin** | `admin` | `Admin@123` | គ្រប់គ្រងប្រព័ន្ធទាំងមូលពេញលេញ |
| **Accountant** | `accountant` | `Accountant@123` | គ្រប់គ្រងថ្លៃសិក្សា វិក្កយបត្រ បង្កាន់ដៃ |
| **Teacher** | `teacher.sok` | `Teacher@123` | ស្រង់វត្តមាន បញ្ចូលពិន្ទុ មើលកាលវិភាគ |
| **Student** | `student.dara` | `Student@123` | មើលពិន្ទុ វត្តមាន វិក្កយបត្រផ្ទាល់ខ្លួន |

---

## ៧. ដំណើរការតេស្តស្វ័យប្រវត្តិ (Automated Testing)

```bash
dotnet test SchoolManagementSystem.sln
```
ប្រព័ន្ធនឹងដំណើរការ Unit Tests និង Integration Tests ទាំងអស់ដោយស្វ័យប្រវត្តិ។
