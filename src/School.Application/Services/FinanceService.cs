using Microsoft.EntityFrameworkCore;
using School.Application.Common;
using School.Application.Common.Interfaces;
using School.Application.DTOs;
using School.Domain.Entities;
using School.Domain.Enums;

namespace School.Application.Services;

public class FinanceService
{
    private readonly IApplicationDbContext _context;
    private readonly ICurrentUserService _currentUserService;
    private readonly IAuditService _auditService;

    public FinanceService(
        IApplicationDbContext context,
        ICurrentUserService currentUserService,
        IAuditService auditService)
    {
        _context = context;
        _currentUserService = currentUserService;
        _auditService = auditService;
    }

    // --- Fee Categories ---
    public async Task<ApiResponse<List<FeeCategoryDto>>> GetFeeCategoriesAsync(CancellationToken cancellationToken = default)
    {
        var categories = await _context.FeeCategories
            .Where(f => f.IsActive)
            .OrderBy(f => f.Name)
            .ToListAsync(cancellationToken);

        var dtos = categories.Select(c => new FeeCategoryDto
        {
            Id = c.Id,
            Name = c.Name,
            Description = c.Description,
            DefaultAmount = c.DefaultAmount,
            IsActive = c.IsActive
        }).ToList();

        return ApiResponse<List<FeeCategoryDto>>.Ok(dtos);
    }

    public async Task<ApiResponse<FeeCategoryDto>> CreateFeeCategoryAsync(CreateFeeCategoryDto request, CancellationToken cancellationToken = default)
    {
        var category = new FeeCategory
        {
            Name = request.Name.Trim(),
            Description = request.Description?.Trim(),
            DefaultAmount = request.DefaultAmount,
            IsActive = true
        };

        _context.FeeCategories.Add(category);
        await _context.SaveChangesAsync(cancellationToken);

        await _auditService.LogAsync("Create", "FeeCategory", category.Id.ToString(), $"Created fee category {category.Name}.", cancellationToken);

        return ApiResponse<FeeCategoryDto>.Ok(new FeeCategoryDto
        {
            Id = category.Id,
            Name = category.Name,
            Description = category.Description,
            DefaultAmount = category.DefaultAmount,
            IsActive = category.IsActive
        });
    }

    // --- Invoices ---
    public async Task<ApiResponse<List<StudentInvoiceDto>>> GetInvoicesAsync(long? studentId = null, InvoiceStatus? status = null, CancellationToken cancellationToken = default)
    {
        var query = _context.StudentInvoices
            .Include(i => i.Student)
            .Include(i => i.FeeCategory)
            .Include(i => i.Items)
            .Include(i => i.Payments)
            .AsNoTracking();

        if (studentId.HasValue) query = query.Where(i => i.StudentId == studentId.Value);
        if (status.HasValue) query = query.Where(i => i.Status == status.Value);

        var invoices = await query.OrderByDescending(i => i.CreatedAtUtc).ToListAsync(cancellationToken);
        var dtos = invoices.Select(MapToInvoiceDto).ToList();

        return ApiResponse<List<StudentInvoiceDto>>.Ok(dtos);
    }

    public async Task<ApiResponse<StudentInvoiceDto>> GetInvoiceByIdAsync(long id, CancellationToken cancellationToken = default)
    {
        var invoice = await _context.StudentInvoices
            .Include(i => i.Student)
            .Include(i => i.FeeCategory)
            .Include(i => i.Items)
            .Include(i => i.Payments)
                .ThenInclude(p => p.RecordedByUser)
            .AsNoTracking()
            .FirstOrDefaultAsync(i => i.Id == id, cancellationToken);

        if (invoice == null)
        {
            return ApiResponse<StudentInvoiceDto>.Fail("NOT_FOUND", "Invoice not found.");
        }

        return ApiResponse<StudentInvoiceDto>.Ok(MapToInvoiceDto(invoice));
    }

    public async Task<ApiResponse<StudentInvoiceDto>> CreateInvoiceAsync(CreateInvoiceDto request, CancellationToken cancellationToken = default)
    {
        var student = await _context.Students.FindAsync(new object[] { request.StudentId }, cancellationToken);
        if (student == null)
        {
            return ApiResponse<StudentInvoiceDto>.Fail("NOT_FOUND", "Student not found.");
        }

        var feeCategory = await _context.FeeCategories.FindAsync(new object[] { request.FeeCategoryId }, cancellationToken);
        if (feeCategory == null)
        {
            return ApiResponse<StudentInvoiceDto>.Fail("NOT_FOUND", "Fee category not found.");
        }

        if (request.Amount <= 0)
        {
            return ApiResponse<StudentInvoiceDto>.Fail("VALIDATION_ERROR", "Invoice amount must be greater than zero.");
        }

        if (request.DiscountAmount < 0 || request.DiscountAmount > request.Amount)
        {
            return ApiResponse<StudentInvoiceDto>.Fail("VALIDATION_ERROR", "Discount amount cannot exceed the invoice amount or be negative.");
        }

        var invoiceNumber = await GenerateInvoiceNumberAsync(cancellationToken);
        var totalAmount = request.Amount - request.DiscountAmount;

        var invoice = new StudentInvoice
        {
            InvoiceNumber = invoiceNumber,
            StudentId = request.StudentId,
            FeeCategoryId = request.FeeCategoryId,
            AcademicYearId = request.AcademicYearId,
            Amount = request.Amount,
            DiscountAmount = request.DiscountAmount,
            TotalAmount = totalAmount,
            PaidAmount = 0m,
            DueDate = request.DueDate,
            Status = InvoiceStatus.Unpaid,
            Remarks = request.Remarks?.Trim()
        };

        if (request.Items != null && request.Items.Any())
        {
            foreach (var item in request.Items)
            {
                invoice.Items.Add(new InvoiceItem
                {
                    Description = item.Description.Trim(),
                    UnitPrice = item.UnitPrice,
                    Quantity = item.Quantity,
                    TotalPrice = item.UnitPrice * item.Quantity
                });
            }
        }
        else
        {
            invoice.Items.Add(new InvoiceItem
            {
                Description = feeCategory.Name,
                UnitPrice = request.Amount,
                Quantity = 1,
                TotalPrice = request.Amount
            });
        }

        _context.StudentInvoices.Add(invoice);
        await _context.SaveChangesAsync(cancellationToken);

        await _auditService.LogAsync("Create", "StudentInvoice", invoice.Id.ToString(), $"Created invoice {invoice.InvoiceNumber} for student {student.KhmerName} amount ${invoice.TotalAmount:F2}.", cancellationToken);

        return await GetInvoiceByIdAsync(invoice.Id, cancellationToken);
    }

    // --- Payments ---
    public async Task<ApiResponse<PaymentDto>> RecordPaymentAsync(RecordPaymentDto request, CancellationToken cancellationToken = default)
    {
        if (request.Amount <= 0)
        {
            return ApiResponse<PaymentDto>.Fail("VALIDATION_ERROR", "Payment amount must be greater than zero.");
        }

        var invoice = await _context.StudentInvoices
            .Include(i => i.Student)
            .Include(i => i.Payments)
            .FirstOrDefaultAsync(i => i.Id == request.InvoiceId, cancellationToken);

        if (invoice == null)
        {
            return ApiResponse<PaymentDto>.Fail("NOT_FOUND", "Invoice not found.");
        }

        if (invoice.Status == InvoiceStatus.Paid)
        {
            return ApiResponse<PaymentDto>.Fail("ALREADY_PAID", "This invoice is already fully paid.");
        }

        if (invoice.Status == InvoiceStatus.Cancelled)
        {
            return ApiResponse<PaymentDto>.Fail("INVOICE_CANCELLED", "Cannot record payment on a cancelled invoice.");
        }

        var currentRemaining = invoice.TotalAmount - invoice.PaidAmount;
        if (request.Amount > currentRemaining)
        {
            return ApiResponse<PaymentDto>.Fail("OVERPAYMENT_NOT_ALLOWED", $"Payment amount ${request.Amount:F2} exceeds remaining invoice balance ${currentRemaining:F2}.");
        }

        var receiptNumber = await GenerateReceiptNumberAsync(cancellationToken);
        var recordedByUserId = _currentUserService.UserId ?? 1;

        var payment = new Payment
        {
            ReceiptNumber = receiptNumber,
            InvoiceId = invoice.Id,
            StudentId = invoice.StudentId,
            Amount = request.Amount,
            PaymentMethod = request.PaymentMethod,
            ReferenceCode = request.ReferenceCode?.Trim(),
            PaidAtUtc = DateTime.UtcNow,
            RecordedByUserId = recordedByUserId,
            Remarks = request.Remarks?.Trim(),
            IsReversed = false
        };

        _context.Payments.Add(payment);

        // Transactionally update invoice paid amount and status
        invoice.PaidAmount += request.Amount;
        if (invoice.PaidAmount >= invoice.TotalAmount)
        {
            invoice.Status = InvoiceStatus.Paid;
        }
        else
        {
            invoice.Status = InvoiceStatus.PartiallyPaid;
        }
        invoice.UpdatedAtUtc = DateTime.UtcNow;

        await _context.SaveChangesAsync(cancellationToken);

        await _auditService.LogAsync("Payment", "Payment", payment.Id.ToString(), $"Recorded payment {payment.ReceiptNumber} of ${payment.Amount:F2} for invoice {invoice.InvoiceNumber}.", cancellationToken);

        return ApiResponse<PaymentDto>.Ok(new PaymentDto
        {
            Id = payment.Id,
            ReceiptNumber = payment.ReceiptNumber,
            InvoiceId = invoice.Id,
            InvoiceNumber = invoice.InvoiceNumber,
            StudentId = invoice.StudentId,
            StudentNameKhmer = invoice.Student.KhmerName,
            StudentNameEnglish = invoice.Student.EnglishName,
            AdmissionNumber = invoice.Student.AdmissionNumber,
            Amount = payment.Amount,
            PaymentMethod = payment.PaymentMethod,
            ReferenceCode = payment.ReferenceCode,
            PaidAtUtc = payment.PaidAtUtc,
            RecordedByName = _currentUserService.Username ?? "Staff",
            Remarks = payment.Remarks,
            IsReversed = false
        }, "Payment recorded successfully.");
    }

    public async Task<ApiResponse<bool>> ReversePaymentAsync(ReversePaymentDto request, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(request.Reason))
        {
            return ApiResponse<bool>.Fail("VALIDATION_ERROR", "A reason is required to reverse a payment.");
        }

        var payment = await _context.Payments
            .Include(p => p.Invoice)
            .FirstOrDefaultAsync(p => p.Id == request.PaymentId, cancellationToken);

        if (payment == null)
        {
            return ApiResponse<bool>.Fail("NOT_FOUND", "Payment not found.");
        }

        if (payment.IsReversed)
        {
            return ApiResponse<bool>.Fail("ALREADY_REVERSED", "This payment has already been reversed.");
        }

        payment.IsReversed = true;
        payment.ReversalReason = request.Reason.Trim();
        payment.ReversedAtUtc = DateTime.UtcNow;
        payment.ReversedByUserId = _currentUserService.UserId;

        // Roll back the paid amount on the invoice
        var invoice = payment.Invoice;
        invoice.PaidAmount = Math.Max(0m, invoice.PaidAmount - payment.Amount);
        if (invoice.PaidAmount == 0)
        {
            invoice.Status = InvoiceStatus.Unpaid;
        }
        else if (invoice.PaidAmount < invoice.TotalAmount)
        {
            invoice.Status = InvoiceStatus.PartiallyPaid;
        }
        invoice.UpdatedAtUtc = DateTime.UtcNow;

        await _context.SaveChangesAsync(cancellationToken);

        await _auditService.LogAsync("ReversePayment", "Payment", payment.Id.ToString(), $"Reversed payment {payment.ReceiptNumber} (${payment.Amount:F2}). Reason: {request.Reason}.", cancellationToken);

        return ApiResponse<bool>.Ok(true, "Payment reversed successfully.");
    }

    public async Task<ApiResponse<FinancialSummaryDto>> GetFinancialSummaryAsync(CancellationToken cancellationToken = default)
    {
        var invoices = await _context.StudentInvoices.AsNoTracking().ToListAsync(cancellationToken);

        var summary = new FinancialSummaryDto
        {
            TotalInvoiced = invoices.Sum(i => i.TotalAmount),
            TotalCollected = invoices.Sum(i => i.PaidAmount),
            TotalOutstanding = invoices.Sum(i => i.RemainingAmount),
            TotalInvoices = invoices.Count,
            UnpaidInvoicesCount = invoices.Count(i => i.Status == InvoiceStatus.Unpaid),
            PartiallyPaidInvoicesCount = invoices.Count(i => i.Status == InvoiceStatus.PartiallyPaid),
            PaidInvoicesCount = invoices.Count(i => i.Status == InvoiceStatus.Paid)
        };

        return ApiResponse<FinancialSummaryDto>.Ok(summary);
    }

    private async Task<string> GenerateInvoiceNumberAsync(CancellationToken cancellationToken)
    {
        var year = DateTime.UtcNow.Year;
        var count = await _context.StudentInvoices.CountAsync(cancellationToken) + 1;
        return $"INV-{year}-{count:D4}";
    }

    private async Task<string> GenerateReceiptNumberAsync(CancellationToken cancellationToken)
    {
        var year = DateTime.UtcNow.Year;
        var count = await _context.Payments.CountAsync(cancellationToken) + 1;
        return $"REC-{year}-{count:D4}";
    }

    private static StudentInvoiceDto MapToInvoiceDto(StudentInvoice invoice)
    {
        return new StudentInvoiceDto
        {
            Id = invoice.Id,
            InvoiceNumber = invoice.InvoiceNumber,
            StudentId = invoice.StudentId,
            StudentNameKhmer = invoice.Student?.KhmerName ?? "",
            StudentNameEnglish = invoice.Student?.EnglishName,
            AdmissionNumber = invoice.Student?.AdmissionNumber ?? "",
            FeeCategoryId = invoice.FeeCategoryId,
            FeeCategoryName = invoice.FeeCategory?.Name ?? "",
            Amount = invoice.Amount,
            DiscountAmount = invoice.DiscountAmount,
            TotalAmount = invoice.TotalAmount,
            PaidAmount = invoice.PaidAmount,
            DueDate = invoice.DueDate,
            Status = invoice.Status,
            Remarks = invoice.Remarks,
            CreatedAtUtc = invoice.CreatedAtUtc,
            Items = invoice.Items.Select(item => new InvoiceItemDto
            {
                Id = item.Id,
                Description = item.Description,
                UnitPrice = item.UnitPrice,
                Quantity = item.Quantity,
                TotalPrice = item.TotalPrice
            }).ToList(),
            Payments = invoice.Payments.Where(p => !p.IsReversed).Select(p => new PaymentDto
            {
                Id = p.Id,
                ReceiptNumber = p.ReceiptNumber,
                InvoiceId = p.InvoiceId,
                InvoiceNumber = invoice.InvoiceNumber,
                StudentId = p.StudentId,
                StudentNameKhmer = invoice.Student?.KhmerName ?? "",
                StudentNameEnglish = invoice.Student?.EnglishName,
                AdmissionNumber = invoice.Student?.AdmissionNumber ?? "",
                Amount = p.Amount,
                PaymentMethod = p.PaymentMethod,
                ReferenceCode = p.ReferenceCode,
                PaidAtUtc = p.PaidAtUtc,
                RecordedByName = p.RecordedByUser?.Username ?? "Staff",
                Remarks = p.Remarks,
                IsReversed = p.IsReversed
            }).ToList()
        };
    }
}
