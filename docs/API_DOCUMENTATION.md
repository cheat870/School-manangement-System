# SchoolManagementSystem: REST API Documentation

Centralized REST API version: **v1**  
Base URL: `http://localhost:5000/api/v1`  
Swagger URL: `http://localhost:5000/swagger`

---

## 1. Standard API Envelope

Every API response follows the consistent envelope:

### Success Response
```json
{
  "success": true,
  "data": { ... },
  "message": "Operation successful."
}
```

### Error Response
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "The submitted data is invalid.",
    "requestId": "0HN123456789",
    "errors": {
      "Score": ["Score cannot exceed MaximumScore."]
    }
  }
}
```

---

## 2. Authentication Endpoints

### `POST /api/v1/auth/login`
- **Access**: Public
- **Request Body**:
```json
{
  "username": "admin",
  "password": "Admin@123"
}
```
- **Response**: Returns JWT `accessToken`, rotating `refreshToken`, and user details with roles and permissions.

### `POST /api/v1/auth/refresh-token`
- **Access**: Public
- **Request Body**:
```json
{
  "accessToken": "expired_jwt",
  "refreshToken": "stored_refresh_token"
}
```

### `GET /api/v1/auth/me`
- **Access**: Bearer Token required
- **Response**: Current user profile with permissions.

---

## 3. Student Management Endpoints

### `GET /api/v1/students`
- **Access**: Authorized roles (SuperAdmin, SchoolAdmin, Principal, Teacher, Registrar)
- **Query Params**:
  - `search`: Filter by name (Khmer or English), admission number, or guardian.
  - `classId`: Filter by class ID.
  - `status`: Active, Inactive, Graduated, Suspended, Transferred.
  - `pageNumber`: Default `1`.
  - `pageSize`: Default `10`.

### `POST /api/v1/students`
- **Access**: SuperAdmin, SchoolAdmin, Registrar
- **Request Body**:
```json
{
  "khmerName": "សេង តារា",
  "englishName": "Seng Dara",
  "gender": "Male",
  "dateOfBirth": "2009-05-12",
  "phone": "011223344",
  "address": "ខណ្ឌដូនពេញ រាជធានីភ្នំពេញ",
  "guardianName": "សេង សុខុម",
  "guardianPhone": "012998877",
  "guardianRelationship": "ឪពុក (Father)",
  "classId": 1
}
```

---

## 4. Academic & Attendance Endpoints

### `GET /api/v1/academics/classes`
- Returns active classes, homeroom teacher, enrolled student count, and capacity.

### `POST /api/v1/attendance/bulk`
- **Access**: SuperAdmin, SchoolAdmin, Principal, Teacher
- **Request Body**:
```json
{
  "classId": 1,
  "attendanceDate": "2025-10-15",
  "records": [
    { "studentId": 1, "status": "Present", "remarks": "" },
    { "studentId": 2, "status": "Late", "remarks": "Traffic delay" },
    { "studentId": 3, "status": "Absent", "remarks": "Unexcused" }
  ]
}
```

---

## 5. Grades and Examination Endpoints

### `POST /api/v1/grades/exams`
- Creates an examination record with maximum score and weight.

### `POST /api/v1/grades/bulk`
- Saves or updates scores with range validation (`0 <= Score <= MaximumScore`).

### `GET /api/v1/grades/students/{studentId}/report-card`
- Returns calculated GPA, ranking, letter grades (A, B, C, D, E, F), and attendance record.

---

## 6. Financial Management Endpoints

### `GET /api/v1/finance/invoices`
- Lists invoices with status (Unpaid, PartiallyPaid, Paid).

### `POST /api/v1/finance/payments`
- Records payment with transactional balance deduction and prevents overpayment.
- Generates official receipt code (`REC-2025-XXXX`).

### `POST /api/v1/finance/payments/reverse`
- Reverses an existing payment with mandatory reason and audit trail.
