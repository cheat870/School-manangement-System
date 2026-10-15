using School.Domain.Enums;

namespace School.Domain.Entities;

public class FeeCategory : BaseEntity
{
    public string Name { get; set; } = string.Empty; // e.g. "Tuition Fee - Grade 10", "Registration Fee"
    public string? Description { get; set; }
    public decimal DefaultAmount { get; set; } = 0.00m;
    public bool IsActive { get; set; } = true;

    public ICollection<StudentInvoice> Invoices { get; set; } = new List<StudentInvoice>();
}

public class StudentInvoice : BaseEntity
{
    public string InvoiceNumber { get; set; } = string.Empty; // e.g. "INV-2025-0001"
    public long StudentId { get; set; }
    public Student Student { get; set; } = null!;
    public long FeeCategoryId { get; set; }
    public FeeCategory FeeCategory { get; set; } = null!;
    public long? AcademicYearId { get; set; }
    public AcademicYear? AcademicYear { get; set; }
    public decimal Amount { get; set; }
    public decimal DiscountAmount { get; set; } = 0.00m;
    public decimal TotalAmount { get; set; } // Amount - DiscountAmount
    public decimal PaidAmount { get; set; } = 0.00m;
    public decimal RemainingAmount => TotalAmount - PaidAmount;
    public DateTime DueDate { get; set; }
    public InvoiceStatus Status { get; set; } = InvoiceStatus.Unpaid;
    public string? Remarks { get; set; }

    public ICollection<InvoiceItem> Items { get; set; } = new List<InvoiceItem>();
    public ICollection<Payment> Payments { get; set; } = new List<Payment>();
}

public class InvoiceItem : BaseEntity
{
    public long InvoiceId { get; set; }
    public StudentInvoice Invoice { get; set; } = null!;
    public string Description { get; set; } = string.Empty;
    public decimal UnitPrice { get; set; }
    public int Quantity { get; set; } = 1;
    public decimal TotalPrice { get; set; }
}

public class Payment : BaseEntity
{
    public string ReceiptNumber { get; set; } = string.Empty; // e.g. "REC-2025-0001"
    public long InvoiceId { get; set; }
    public StudentInvoice Invoice { get; set; } = null!;
    public long StudentId { get; set; }
    public Student Student { get; set; } = null!;
    public decimal Amount { get; set; }
    public PaymentMethod PaymentMethod { get; set; } = PaymentMethod.Cash;
    public string? ReferenceCode { get; set; } // e.g. ABA Transaction ID or Cheque No.
    public DateTime PaidAtUtc { get; set; } = DateTime.UtcNow;
    public long RecordedByUserId { get; set; }
    public User RecordedByUser { get; set; } = null!;
    public string? Remarks { get; set; }

    // Concurrency and audit
    public bool IsReversed { get; set; } = false;
    public string? ReversalReason { get; set; }
    public DateTime? ReversedAtUtc { get; set; }
    public long? ReversedByUserId { get; set; }
    public User? ReversedByUser { get; set; }
}
