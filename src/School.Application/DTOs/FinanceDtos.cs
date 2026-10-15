using School.Domain.Enums;

namespace School.Application.DTOs;

public class FeeCategoryDto
{
    public long Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public decimal DefaultAmount { get; set; }
    public bool IsActive { get; set; }
}

public class CreateFeeCategoryDto
{
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public decimal DefaultAmount { get; set; }
}

public class InvoiceItemDto
{
    public long Id { get; set; }
    public string Description { get; set; } = string.Empty;
    public decimal UnitPrice { get; set; }
    public int Quantity { get; set; }
    public decimal TotalPrice { get; set; }
}

public class CreateInvoiceItemDto
{
    public string Description { get; set; } = string.Empty;
    public decimal UnitPrice { get; set; }
    public int Quantity { get; set; } = 1;
}

public class StudentInvoiceDto
{
    public long Id { get; set; }
    public string InvoiceNumber { get; set; } = string.Empty;
    public long StudentId { get; set; }
    public string StudentNameKhmer { get; set; } = string.Empty;
    public string? StudentNameEnglish { get; set; }
    public string AdmissionNumber { get; set; } = string.Empty;
    public long FeeCategoryId { get; set; }
    public string FeeCategoryName { get; set; } = string.Empty;
    public decimal Amount { get; set; }
    public decimal DiscountAmount { get; set; }
    public decimal TotalAmount { get; set; }
    public decimal PaidAmount { get; set; }
    public decimal RemainingAmount => TotalAmount - PaidAmount;
    public DateTime DueDate { get; set; }
    public InvoiceStatus Status { get; set; }
    public string StatusName => Status.ToString();
    public string? Remarks { get; set; }
    public DateTime CreatedAtUtc { get; set; }
    public List<InvoiceItemDto> Items { get; set; } = new();
    public List<PaymentDto> Payments { get; set; } = new();
}

public class CreateInvoiceDto
{
    public long StudentId { get; set; }
    public long FeeCategoryId { get; set; }
    public int? AcademicYearId { get; set; }
    public decimal Amount { get; set; }
    public decimal DiscountAmount { get; set; } = 0.00m;
    public DateTime DueDate { get; set; }
    public string? Remarks { get; set; }
    public List<CreateInvoiceItemDto>? Items { get; set; }
}

public class PaymentDto
{
    public long Id { get; set; }
    public string ReceiptNumber { get; set; } = string.Empty;
    public long InvoiceId { get; set; }
    public string InvoiceNumber { get; set; } = string.Empty;
    public long StudentId { get; set; }
    public string StudentNameKhmer { get; set; } = string.Empty;
    public string? StudentNameEnglish { get; set; }
    public string AdmissionNumber { get; set; } = string.Empty;
    public decimal Amount { get; set; }
    public PaymentMethod PaymentMethod { get; set; }
    public string PaymentMethodName => PaymentMethod.ToString();
    public string? ReferenceCode { get; set; }
    public DateTime PaidAtUtc { get; set; }
    public string RecordedByName { get; set; } = string.Empty;
    public string? Remarks { get; set; }
    public bool IsReversed { get; set; }
    public string? ReversalReason { get; set; }
}

public class RecordPaymentDto
{
    public long InvoiceId { get; set; }
    public decimal Amount { get; set; }
    public PaymentMethod PaymentMethod { get; set; } = PaymentMethod.Cash;
    public string? ReferenceCode { get; set; }
    public string? Remarks { get; set; }
}

public class ReversePaymentDto
{
    public long PaymentId { get; set; }
    public string Reason { get; set; } = string.Empty;
}

public class FinancialSummaryDto
{
    public decimal TotalInvoiced { get; set; }
    public decimal TotalCollected { get; set; }
    public decimal TotalOutstanding { get; set; }
    public int TotalInvoices { get; set; }
    public int UnpaidInvoicesCount { get; set; }
    public int PartiallyPaidInvoicesCount { get; set; }
    public int PaidInvoicesCount { get; set; }
}
