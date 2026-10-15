namespace School.Domain.Enums;

public enum UserRoleType
{
    SuperAdmin,
    SchoolAdmin,
    Principal,
    Teacher,
    Accountant,
    Registrar,
    Student,
    Parent
}

public enum Gender
{
    Male,
    Female,
    Other
}

public enum StudentStatus
{
    Active,
    Inactive,
    Graduated,
    Suspended,
    Transferred
}

public enum TeacherStatus
{
    Active,
    OnLeave,
    Terminated,
    Retired
}

public enum AttendanceStatus
{
    Present,
    Absent,
    Late,
    Excused
}

public enum InvoiceStatus
{
    Unpaid,
    PartiallyPaid,
    Paid,
    Cancelled,
    Refunded
}

public enum PaymentMethod
{
    Cash,
    BankTransfer,
    ABA,
    Wing,
    CreditCard,
    Cheque
}

public enum EnrollmentStatus
{
    Active,
    Completed,
    Dropped,
    Transferred
}
