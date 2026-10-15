# Database Entity-Relationship Diagram (ERD)

This document visualizes the MySQL 8 relational schema for **SchoolManagementSystem** with UTF-8 (`utf8mb4_unicode_ci`) support for Khmer and English characters.

```mermaid
erDiagram
    USERS ||--o{ REFRESH_TOKENS : "has"
    USERS ||--o{ AUDIT_LOGS : "acts_in"
    ROLES ||--|{ ROLE_PERMISSIONS : "contains"
    PERMISSIONS ||--|{ ROLE_PERMISSIONS : "grants"
    
    ACADEMIC_YEARS ||--|{ TERMS : "contains"
    ACADEMIC_YEARS ||--|{ SCHOOL_CLASSES : "has"
    ACADEMIC_YEARS ||--|{ ENROLLMENTS : "records"
    
    TEACHERS ||--o{ SCHOOL_CLASSES : "homeroom_for"
    TEACHERS ||--|{ TEACHER_ASSIGNMENTS : "assigned_to"
    TEACHERS ||--|{ TIMETABLES : "scheduled"
    
    SUBJECTS ||--|{ TEACHER_ASSIGNMENTS : "teaches"
    SUBJECTS ||--|{ EXAMS : "tested_in"
    SUBJECTS ||--|{ TIMETABLES : "slot"
    
    STUDENTS ||--|{ ENROLLMENTS : "participates"
    SCHOOL_CLASSES ||--|{ ENROLLMENTS : "enrolled_in"
    
    STUDENTS ||--|{ ATTENDANCE_RECORDS : "records"
    SCHOOL_CLASSES ||--|{ ATTENDANCE_RECORDS : "class_date"
    
    SCHOOL_CLASSES ||--|{ EXAMS : "administers"
    EXAMS ||--|{ GRADE_RECORDS : "graded"
    STUDENTS ||--|{ GRADE_RECORDS : "received"
    
    FEE_CATEGORIES ||--|{ STUDENT_INVOICES : "categorizes"
    STUDENTS ||--|{ STUDENT_INVOICES : "billed_to"
    STUDENT_INVOICES ||--|{ INVOICE_ITEMS : "details"
    STUDENT_INVOICES ||--|{ PAYMENTS : "paid_by"
    STUDENTS ||--|{ PAYMENTS : "credited"

    USERS {
        bigint id PK
        string username UK
        string email UK
        string password_hash
        string full_name_khmer
        string full_name_english
        string role
        boolean is_active
        datetime lockout_end_utc
        int access_failed_count
    }

    STUDENTS {
        bigint id PK
        string admission_number UK
        string khmer_name
        string english_name
        date date_of_birth
        string gender
        string phone
        string address
        string guardian_name
        string status
    }

    TEACHERS {
        bigint id PK
        string employee_number UK
        string khmer_name
        string english_name
        string department
        string specialization
        string status
        date hire_date
    }

    SCHOOL_CLASSES {
        bigint id PK
        string name
        string grade_level
        int academic_year_id FK
        bigint homeroom_teacher_id FK
        string room_number
        int capacity
    }

    ATTENDANCE_RECORDS {
        bigint id PK
        bigint student_id FK
        bigint class_id FK
        date attendance_date
        string status
        string remarks
    }

    EXAMS {
        bigint id PK
        string name
        bigint class_id FK
        bigint subject_id FK
        date exam_date
        decimal maximum_score
        decimal weight_percentage
    }

    GRADE_RECORDS {
        bigint id PK
        bigint exam_id FK
        bigint student_id FK
        decimal score
        string remarks
    }

    STUDENT_INVOICES {
        bigint id PK
        string invoice_number UK
        bigint student_id FK
        bigint fee_category_id FK
        decimal amount
        decimal discount_amount
        decimal total_amount
        decimal paid_amount
        date due_date
        string status
    }

    PAYMENTS {
        bigint id PK
        string receipt_number UK
        bigint invoice_id FK
        bigint student_id FK
        decimal amount
        string payment_method
        string reference_code
        datetime paid_at_utc
        boolean is_reversed
        string reversal_reason
    }
```

## Key Relational Integrity Rules
1. **Financial Immutability**: Payments cannot be hard-deleted once finalized. Corrections require authorized reversals with audit trails recorded in `AuditLogs`.
2. **Attendance Uniqueness**: `(StudentId, ClassId, AttendanceDate)` has a strict database unique constraint preventing duplicate daily marks.
3. **Enrollment Protection**: `(StudentId, ClassId)` has a unique index preventing duplicate active enrollments in the same class.
4. **UTF-8 Character Set**: All text columns use `utf8mb4_unicode_ci` to support Khmer Unicode (`គោត្តនាម និងនាម`, `អត្តលេខ`, `អាសយដ្ឋាន`) and international names seamlessly.
