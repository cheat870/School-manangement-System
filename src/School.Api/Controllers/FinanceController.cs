using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using School.Application.Common;
using School.Application.DTOs;
using School.Application.Services;
using School.Domain.Enums;

namespace School.Api.Controllers;

[ApiController]
[Route("api/v1/finance")]
[Authorize]
public class FinanceController : ControllerBase
{
    private readonly FinanceService _financeService;

    public FinanceController(FinanceService financeService)
    {
        _financeService = financeService;
    }

    [HttpGet("categories")]
    public async Task<ActionResult<ApiResponse<List<FeeCategoryDto>>>> GetFeeCategories(CancellationToken cancellationToken)
    {
        var result = await _financeService.GetFeeCategoriesAsync(cancellationToken);
        return Ok(result);
    }

    [HttpPost("categories")]
    [Authorize(Roles = "SuperAdmin,SchoolAdmin,Accountant")]
    public async Task<ActionResult<ApiResponse<FeeCategoryDto>>> CreateFeeCategory([FromBody] CreateFeeCategoryDto request, CancellationToken cancellationToken)
    {
        var result = await _financeService.CreateFeeCategoryAsync(request, cancellationToken);
        return Ok(result);
    }

    [HttpGet("invoices")]
    public async Task<ActionResult<ApiResponse<List<StudentInvoiceDto>>>> GetInvoices([FromQuery] long? studentId, [FromQuery] InvoiceStatus? status, CancellationToken cancellationToken)
    {
        var result = await _financeService.GetInvoicesAsync(studentId, status, cancellationToken);
        return Ok(result);
    }

    [HttpGet("invoices/{id:long}")]
    public async Task<ActionResult<ApiResponse<StudentInvoiceDto>>> GetInvoiceById(long id, CancellationToken cancellationToken)
    {
        var result = await _financeService.GetInvoiceByIdAsync(id, cancellationToken);
        if (!result.Success)
        {
            return NotFound(result);
        }
        return Ok(result);
    }

    [HttpPost("invoices")]
    [Authorize(Roles = "SuperAdmin,SchoolAdmin,Accountant")]
    public async Task<ActionResult<ApiResponse<StudentInvoiceDto>>> CreateInvoice([FromBody] CreateInvoiceDto request, CancellationToken cancellationToken)
    {
        var result = await _financeService.CreateInvoiceAsync(request, cancellationToken);
        if (!result.Success)
        {
            return BadRequest(result);
        }
        return CreatedAtAction(nameof(GetInvoiceById), new { id = result.Data!.Id }, result);
    }

    [HttpPost("payments")]
    [Authorize(Roles = "SuperAdmin,SchoolAdmin,Accountant")]
    public async Task<ActionResult<ApiResponse<PaymentDto>>> RecordPayment([FromBody] RecordPaymentDto request, CancellationToken cancellationToken)
    {
        var result = await _financeService.RecordPaymentAsync(request, cancellationToken);
        if (!result.Success)
        {
            return BadRequest(result);
        }
        return Ok(result);
    }

    [HttpPost("payments/reverse")]
    [Authorize(Roles = "SuperAdmin,SchoolAdmin")]
    public async Task<ActionResult<ApiResponse<bool>>> ReversePayment([FromBody] ReversePaymentDto request, CancellationToken cancellationToken)
    {
        var result = await _financeService.ReversePaymentAsync(request, cancellationToken);
        if (!result.Success)
        {
            return BadRequest(result);
        }
        return Ok(result);
    }

    [HttpGet("summary")]
    public async Task<ActionResult<ApiResponse<FinancialSummaryDto>>> GetFinancialSummary(CancellationToken cancellationToken)
    {
        var result = await _financeService.GetFinancialSummaryAsync(cancellationToken);
        return Ok(result);
    }
}
