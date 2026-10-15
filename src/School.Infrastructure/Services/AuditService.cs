using Microsoft.AspNetCore.Http;
using School.Application.Common.Interfaces;
using School.Domain.Entities;

namespace School.Infrastructure.Services;

public class AuditService : IAuditService
{
    private readonly IApplicationDbContext _context;
    private readonly ICurrentUserService _currentUserService;
    private readonly IHttpContextAccessor _httpContextAccessor;

    public AuditService(
        IApplicationDbContext context,
        ICurrentUserService currentUserService,
        IHttpContextAccessor httpContextAccessor)
    {
        _context = context;
        _currentUserService = currentUserService;
        _httpContextAccessor = httpContextAccessor;
    }

    public async Task LogAsync(string action, string entityType, string? entityId, string? details, CancellationToken cancellationToken = default)
    {
        var requestId = _httpContextAccessor.HttpContext?.TraceIdentifier;
        var ip = _currentUserService.IpAddress;

        var log = new AuditLog
        {
            ActorUserId = _currentUserService.UserId,
            ActorUsername = _currentUserService.Username ?? "System",
            Action = action,
            EntityType = entityType,
            EntityId = entityId,
            RequestId = requestId,
            Details = details,
            IpAddress = ip,
            CreatedAtUtc = DateTime.UtcNow
        };

        _context.AuditLogs.Add(log);
        await _context.SaveChangesAsync(cancellationToken);
    }
}
