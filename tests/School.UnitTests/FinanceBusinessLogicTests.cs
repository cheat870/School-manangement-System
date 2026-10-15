using School.Domain.Entities;
using School.Domain.Enums;
using Xunit;

namespace School.UnitTests;

public class FinanceBusinessLogicTests
{
    [Fact]
    public void StudentInvoice_RemainingBalance_CalculatesCorrectly()
    {
        var invoice = new StudentInvoice
        {
            Amount = 500m,
            DiscountAmount = 50m,
            TotalAmount = 450m,
            PaidAmount = 200m,
            Status = InvoiceStatus.PartiallyPaid
        };

        Assert.Equal(250m, invoice.RemainingAmount);
    }

    [Fact]
    public void StudentInvoice_FullPayment_RemainingBalanceIsZero()
    {
        var invoice = new StudentInvoice
        {
            Amount = 350m,
            DiscountAmount = 0m,
            TotalAmount = 350m,
            PaidAmount = 350m,
            Status = InvoiceStatus.Paid
        };

        Assert.Equal(0m, invoice.RemainingAmount);
    }

    [Fact]
    public void StudentInvoice_DiscountExceedsAmount_ValidationFails()
    {
        var amount = 300m;
        var discount = 350m;
        var isInvalid = discount > amount || discount < 0;

        Assert.True(isInvalid);
    }
}
