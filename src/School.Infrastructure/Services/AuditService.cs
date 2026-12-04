using Microsoft.AspNetCore.Http;
using School.Application.Common.Interfaces;
using School.Domain.Entities;

namespace School.Infrastructure.Services;

public class AuditService : IAuditService
{
    private readonly IApplicationDbContext _context;
    private readonly ICurrentUserService _currentUserService;
    private readonly IHttpContextAccessor _httpContextAccessor;
    private readonly ITelegramNotificationService? _telegramNotificationService;

    public AuditService(
        IApplicationDbContext context,
        ICurrentUserService currentUserService,
        IHttpContextAccessor httpContextAccessor,
        ITelegramNotificationService? telegramNotificationService = null)
    {
        _context = context;
        _currentUserService = currentUserService;
        _httpContextAccessor = httpContextAccessor;
        _telegramNotificationService = telegramNotificationService;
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

        if (_telegramNotificationService != null)
        {
            try
            {
                await _telegramNotificationService.EnqueueAuditEventAsync(
                    log.Action,
                    log.EntityType,
                    log.EntityId,
                    log.Details,
                    log.ActorUsername,
                    log.CreatedAtUtc,
                    cancellationToken);
            }
            catch
            {
                // Telegram queueing failures must not break core business actions
            }
        }
    }
}
