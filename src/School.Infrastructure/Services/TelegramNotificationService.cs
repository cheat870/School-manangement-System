using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Threading.Channels;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using School.Application.Common;
using School.Application.Common.Interfaces;
using School.Application.DTOs;
using School.Domain.Entities;

namespace School.Infrastructure.Services;

/// <summary>
/// Manages Telegram Bot settings, chat discovery, test messages, and asynchronous delivery
/// of school audit/notification events via a bounded background queue.
/// </summary>
public sealed class TelegramNotificationService : ITelegramNotificationService
{
    private static readonly HttpClient SharedHttpClient = new(new SocketsHttpHandler
    {
        PooledConnectionLifetime = TimeSpan.FromMinutes(10)
    })
    {
        Timeout = TimeSpan.FromSeconds(12)
    };

    private static readonly HashSet<string> AuthActions = new(StringComparer.OrdinalIgnoreCase)
    {
        "Login",
        "Logout",
        "ForgotPasswordRequest",
        "ChangePassword",
        "ResetTeacherPassword",
        "CreateUser"
    };

    private static readonly HashSet<string> SubmissionActions = new(StringComparer.OrdinalIgnoreCase)
    {
        "SubmitAttendance",
        "BulkAttendance",
        "SubmitGrades",
        "SaveGrades",
        "UpsertScores",
        "SaveClassScoreSheet"
    };

    private readonly IServiceScopeFactory _scopeFactory;
    private readonly IConfiguration _configuration;
    private readonly IHostEnvironment _hostEnvironment;
    private readonly ILogger<TelegramNotificationService> _logger;
    private readonly Channel<TelegramQueuedEvent> _queue;

    private string? _lastError;
    private DateTime? _lastSentAtUtc;

    public TelegramNotificationService(
        IServiceScopeFactory scopeFactory,
        IConfiguration configuration,
        IHostEnvironment hostEnvironment,
        ILogger<TelegramNotificationService> logger)
    {
        _scopeFactory = scopeFactory;
        _configuration = configuration;
        _hostEnvironment = hostEnvironment;
        _logger = logger;
        _queue = Channel.CreateBounded<TelegramQueuedEvent>(new BoundedChannelOptions(200)
        {
            FullMode = BoundedChannelFullMode.DropOldest,
            SingleReader = true
        });
    }

    public ValueTask EnqueueAuditEventAsync(
        string action,
        string entityType,
        string? entityId,
        string? details,
        string actorUsername,
        DateTime createdAtUtc,
        CancellationToken cancellationToken = default)
    {
        if (_hostEnvironment.IsEnvironment("Testing"))
        {
            return ValueTask.CompletedTask;
        }

        _queue.Writer.TryWrite(new TelegramQueuedEvent(
            action,
            entityType,
            entityId,
            details,
            actorUsername,
            createdAtUtc));

        return ValueTask.CompletedTask;
    }

    public ValueTask EnqueueSecurityAlertAsync(
        string titleKh,
        string attemptedIdentifier,
        string reason,
        string? ipAddress,
        string? userAgent,
        DateTime createdAtUtc,
        CancellationToken cancellationToken = default)
    {
        if (_hostEnvironment.IsEnvironment("Testing"))
        {
            return ValueTask.CompletedTask;
        }

        _queue.Writer.TryWrite(new TelegramQueuedEvent(
            Action: "AdminSecurityAlert",
            EntityType: "Security",
            EntityId: attemptedIdentifier,
            Details: reason,
            ActorUsername: attemptedIdentifier,
            CreatedAtUtc: createdAtUtc,
            IsUrgentSecurityAlert: true,
            CustomTitleKh: titleKh,
            IpAddress: ipAddress,
            UserAgent: userAgent));

        return ValueTask.CompletedTask;
    }

    public async Task<ApiResponse<bool>> SendSecurityCaptureAsync(
        byte[]? photoBytes,
        string? photoFileName,
        double? latitude,
        double? longitude,
        double? accuracyMeters,
        string attemptedIdentifier,
        string reason,
        string? ipAddress,
        string? userAgent,
        CancellationToken cancellationToken = default)
    {
        if (_hostEnvironment.IsEnvironment("Testing"))
        {
            return ApiResponse<bool>.Ok(true);
        }

        using var scope = _scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<IApplicationDbContext>();
        var resolved = await ResolveEffectiveSettingsAsync(db, cancellationToken);

        if (!resolved.Enabled ||
            string.IsNullOrWhiteSpace(resolved.BotToken) ||
            string.IsNullOrWhiteSpace(resolved.ChatId))
        {
            return ApiResponse<bool>.Ok(false, "Telegram notifications are not configured.");
        }

        var hasPhoto = photoBytes != null && photoBytes.Length > 0;
        var hasLocation = latitude.HasValue && longitude.HasValue;
        if (!hasPhoto && !hasLocation)
        {
            return ApiResponse<bool>.Ok(true);
        }

        var nowKh = DateTime.UtcNow.AddHours(7);
        var safeId = WebUtility.HtmlEncode(string.IsNullOrWhiteSpace(attemptedIdentifier) ? "Unknown" : attemptedIdentifier);
        var safeReason = WebUtility.HtmlEncode(string.IsNullOrWhiteSpace(reason) ? "Failed Admin Login" : reason);
        var safeIp = WebUtility.HtmlEncode(string.IsNullOrWhiteSpace(ipAddress) ? "Unknown" : ipAddress);
        var safeAgent = WebUtility.HtmlEncode(Truncate(userAgent, 120));
        var locationText = hasLocation
            ? $"https://maps.google.com/?q={latitude!.Value:F6},{longitude!.Value:F6}" +
              (accuracyMeters.HasValue ? $" (±{Math.Round(accuracyMeters.Value)}m)" : "")
            : "មិនបានអនុញ្ញាត GPS";

        var caption =
            $"📸 <b>ភស្តុតាងសុវត្ថិភាព Admin (ចូលខុស)</b>\n" +
            $"━━━━━━━━━━━━━━━━━━\n" +
            $"👤 <b>Gmail/គណនី៖</b> <code>{safeId}</code>\n" +
            $"⚠️ <b>មូលហេតុ៖</b> {safeReason}\n" +
            $"🌐 <b>IP៖</b> <code>{safeIp}</code>\n" +
            $"📍 <b>ទីតាំង៖</b> {WebUtility.HtmlEncode(locationText)}\n" +
            $"💻 <b>ឧបករណ៍៖</b> <code>{safeAgent}</code>\n" +
            $"🕒 <b>ម៉ោង៖</b> <code>{nowKh:dd/MM/yyyy HH:mm:ss}</code>";

        var sentAny = false;

        if (hasPhoto)
        {
            var (photoOk, photoErr) = await SendPhotoMessageAsync(
                resolved.BotToken,
                resolved.ChatId,
                photoBytes!,
                string.IsNullOrWhiteSpace(photoFileName) ? "security_capture.jpg" : photoFileName,
                caption,
                cancellationToken);
            sentAny |= photoOk;
            if (!photoOk) _lastError = photoErr;
        }
        else if (hasLocation)
        {
            var (msgOk, msgErr) = await SendHtmlMessageAsync(resolved.BotToken, resolved.ChatId, caption, cancellationToken);
            sentAny |= msgOk;
            if (!msgOk) _lastError = msgErr;
        }

        if (hasLocation)
        {
            var (locOk, locErr) = await SendLocationMessageAsync(resolved.BotToken, resolved.ChatId, latitude!.Value, longitude!.Value, cancellationToken);
            sentAny |= locOk;
            if (!locOk) _lastError = locErr;
        }

        if (sentAny)
        {
            _lastError = null;
            _lastSentAtUtc = DateTime.UtcNow;
        }

        return ApiResponse<bool>.Ok(sentAny);
    }

    internal async Task RunWorkerAsync(CancellationToken stoppingToken)
    {
        await foreach (var item in _queue.Reader.ReadAllAsync(stoppingToken))
        {
            try
            {
                await ProcessQueuedEventAsync(item, stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Unexpected error processing Telegram notification event.");
            }
        }
    }

    public async Task<TelegramSettingsDto> GetSettingsAsync(CancellationToken cancellationToken = default)
    {
        using var scope = _scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<IApplicationDbContext>();
        var resolved = await ResolveEffectiveSettingsAsync(db, cancellationToken);

        return new TelegramSettingsDto
        {
            Enabled = resolved.Enabled,
            HasBotToken = !string.IsNullOrWhiteSpace(resolved.BotToken),
            MaskedBotToken = MaskToken(resolved.BotToken),
            ChatId = resolved.ChatId,
            UsingEnvironmentToken = resolved.UsingEnvironmentToken,
            UsingEnvironmentChatId = resolved.UsingEnvironmentChatId,
            NotifyAuth = resolved.NotifyAuth,
            NotifySubmissions = resolved.NotifySubmissions,
            NotifyRecords = resolved.NotifyRecords,
            LastError = _lastError,
            LastSentAtUtc = _lastSentAtUtc
        };
    }

    public async Task<ApiResponse<TelegramSettingsDto>> UpdateSettingsAsync(
        UpdateTelegramSettingsDto request,
        CancellationToken cancellationToken = default)
    {
        using var scope = _scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<IApplicationDbContext>();
        var setting = await GetOrCreateSchoolSettingAsync(db, cancellationToken);

        setting.TelegramEnabled = request.Enabled;
        setting.TelegramNotifyAuth = request.NotifyAuth;
        setting.TelegramNotifySubmissions = request.NotifySubmissions;
        setting.TelegramNotifyRecords = request.NotifyRecords;
        setting.TelegramChatId = string.IsNullOrWhiteSpace(request.ChatId) ? null : request.ChatId.Trim();

        if (request.ClearBotToken)
        {
            setting.TelegramBotToken = null;
        }
        else if (!string.IsNullOrWhiteSpace(request.BotToken))
        {
            setting.TelegramBotToken = request.BotToken.Trim();
        }

        // If Admin enabled Telegram with a token and left ChatId blank, auto-pick the newest chat from getUpdates
        if (setting.TelegramEnabled &&
            string.IsNullOrWhiteSpace(setting.TelegramChatId) &&
            !_hostEnvironment.IsEnvironment("Testing"))
        {
            var effectiveAfterSave = FirstNonEmpty(
                setting.TelegramBotToken,
                _configuration["Telegram:BotToken"],
                _configuration["Telegram__BotToken"],
                _configuration["TELEGRAM_BOT_TOKEN"]);

            if (!string.IsNullOrWhiteSpace(effectiveAfterSave))
            {
                var detected = await DetectChatsAsync(effectiveAfterSave, cancellationToken);
                if (detected.Success && detected.Data?.Chats.Count > 0)
                {
                    setting.TelegramChatId = detected.Data.Chats[0].ChatId;
                }
            }
        }

        setting.UpdatedAtUtc = DateTime.UtcNow;
        await db.SaveChangesAsync(cancellationToken);

        _lastError = null;
        var dto = await GetSettingsAsync(cancellationToken);
        return ApiResponse<TelegramSettingsDto>.Ok(dto, "Telegram settings updated successfully.");
    }

    public async Task<ApiResponse<TelegramDetectResultDto>> DetectChatsAsync(
        string? providedBotToken,
        CancellationToken cancellationToken = default)
    {
        using var scope = _scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<IApplicationDbContext>();
        var resolved = await ResolveEffectiveSettingsAsync(db, cancellationToken);
        var token = !string.IsNullOrWhiteSpace(providedBotToken)
            ? providedBotToken.Trim()
            : resolved.BotToken;

        if (string.IsNullOrWhiteSpace(token))
        {
            return ApiResponse<TelegramDetectResultDto>.Fail("TELEGRAM_TOKEN_MISSING", "សូមបញ្ចូល Bot Token ជាមុនសិន។");
        }

        try
        {
            var meResponse = await SharedHttpClient.GetAsync($"https://api.telegram.org/bot{token}/getMe", cancellationToken);
            var meJson = await meResponse.Content.ReadAsStringAsync(cancellationToken);
            using var meDoc = JsonDocument.Parse(meJson);
            if (!meResponse.IsSuccessStatusCode || !meDoc.RootElement.TryGetProperty("ok", out var meOk) || !meOk.GetBoolean())
            {
                var errDesc = TryGetTelegramError(meDoc.RootElement) ?? "Invalid Telegram Bot Token.";
                return ApiResponse<TelegramDetectResultDto>.Fail("TELEGRAM_INVALID_TOKEN", errDesc);
            }

            var botResult = meDoc.RootElement.GetProperty("result");
            var botUsername = botResult.TryGetProperty("username", out var unEl) ? unEl.GetString() : null;
            var botName = botResult.TryGetProperty("first_name", out var fnEl) ? fnEl.GetString() : null;

            var updatesResponse = await SharedHttpClient.GetAsync($"https://api.telegram.org/bot{token}/getUpdates?limit=50", cancellationToken);
            var updatesJson = await updatesResponse.Content.ReadAsStringAsync(cancellationToken);
            using var updatesDoc = JsonDocument.Parse(updatesJson);

            if (!updatesResponse.IsSuccessStatusCode || !updatesDoc.RootElement.TryGetProperty("ok", out var updOk) || !updOk.GetBoolean())
            {
                var errDesc = TryGetTelegramError(updatesDoc.RootElement) ?? "Could not read recent updates from Telegram.";
                return ApiResponse<TelegramDetectResultDto>.Fail("TELEGRAM_UPDATES_ERROR", errDesc);
            }

            var chatsById = new Dictionary<string, TelegramDetectedChatDto>(StringComparer.Ordinal);
            if (updatesDoc.RootElement.TryGetProperty("result", out var resultsEl) && resultsEl.ValueKind == JsonValueKind.Array)
            {
                // Traverse newest-first so each unique chat keeps its most recent preview
                foreach (var update in resultsEl.EnumerateArray().Reverse())
                {
                    if (!TryExtractChatAndPreview(update, out var chatEl, out var preview))
                        continue;

                    if (!chatEl.TryGetProperty("id", out var idEl))
                        continue;

                    var chatId = idEl.ValueKind == JsonValueKind.Number ? idEl.GetInt64().ToString() : idEl.GetString() ?? string.Empty;
                    if (string.IsNullOrWhiteSpace(chatId) || chatsById.ContainsKey(chatId))
                        continue;

                    var type = chatEl.TryGetProperty("type", out var tEl) ? tEl.GetString() ?? "private" : "private";
                    var username = chatEl.TryGetProperty("username", out var cuEl) ? cuEl.GetString() : null;
                    var title = BuildChatTitle(chatEl, chatId);

                    chatsById[chatId] = new TelegramDetectedChatDto
                    {
                        ChatId = chatId,
                        Title = title,
                        Username = username,
                        Type = type,
                        LastMessage = preview
                    };
                }
            }

            return ApiResponse<TelegramDetectResultDto>.Ok(new TelegramDetectResultDto
            {
                BotUsername = botUsername,
                BotName = botName,
                Chats = chatsById.Values.ToList()
            });
        }
        catch (Exception ex)
        {
            _logger.LogWarning("Failed to detect Telegram chats: {Message}", ex.Message);
            return ApiResponse<TelegramDetectResultDto>.Fail("TELEGRAM_CONNECTION_ERROR", "មិនអាចភ្ជាប់ទៅ Telegram API បានទេ។ សូមពិនិត្យ Bot Token ឬអ៊ីនធឺណិត។");
        }
    }

    public async Task<ApiResponse<bool>> SendTestNotificationAsync(
        string? providedBotToken,
        string? providedChatId,
        CancellationToken cancellationToken = default)
    {
        using var scope = _scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<IApplicationDbContext>();
        var resolved = await ResolveEffectiveSettingsAsync(db, cancellationToken);

        var token = !string.IsNullOrWhiteSpace(providedBotToken) ? providedBotToken.Trim() : resolved.BotToken;
        var chatId = !string.IsNullOrWhiteSpace(providedChatId) ? providedChatId.Trim() : resolved.ChatId;

        if (string.IsNullOrWhiteSpace(token))
            return ApiResponse<bool>.Fail("TELEGRAM_TOKEN_MISSING", "សូមបញ្ចូល Bot Token ជាមុនសិន។");
        if (string.IsNullOrWhiteSpace(chatId))
            return ApiResponse<bool>.Fail("TELEGRAM_CHAT_MISSING", "សូមបញ្ចូល ឬស្វែងរក Chat ID ជាមុនសិន។");

        var nowPhnomPenh = DateTime.UtcNow.AddHours(7);
        var schoolName = WebUtility.HtmlEncode(resolved.SchoolName);
        var html =
            $"🏫 <b>SSMS — ការជូនដំណឹងសាកល្បង (Test)</b>\n" +
            $"━━━━━━━━━━━━━━━━━━\n" +
            $"✅ Telegram Bot ត្រូវបានភ្ជាប់ដោយជោគជ័យ!\n" +
            $"🏛 សាលារៀន៖ <b>{schoolName}</b>\n" +
            $"🕒 ម៉ោង៖ <code>{nowPhnomPenh:dd/MM/yyyy HH:mm:ss} (UTC+7)</code>";

        var (ok, error) = await SendHtmlMessageAsync(token, chatId, html, cancellationToken);
        if (!ok)
        {
            _lastError = error;
            return ApiResponse<bool>.Fail("TELEGRAM_SEND_FAILED", error ?? "មិនអាចផ្ញើសារទៅ Telegram បានទេ។");
        }

        _lastError = null;
        _lastSentAtUtc = DateTime.UtcNow;
        return ApiResponse<bool>.Ok(true, "បានផ្ញើសារសាកល្បងទៅ Telegram ដោយជោគជ័យ!");
    }

    private async Task ProcessQueuedEventAsync(TelegramQueuedEvent item, CancellationToken stoppingToken)
    {
        using var scope = _scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<IApplicationDbContext>();
        var resolved = await ResolveEffectiveSettingsAsync(db, stoppingToken);

        if (!resolved.Enabled ||
            string.IsNullOrWhiteSpace(resolved.BotToken) ||
            string.IsNullOrWhiteSpace(resolved.ChatId))
        {
            return;
        }

        if (!item.IsUrgentSecurityAlert && !ShouldSendForCategory(item.Action, resolved))
        {
            return;
        }

        var html = item.IsUrgentSecurityAlert
            ? FormatSecurityAlertHtml(item, resolved.SchoolName)
            : FormatAuditHtmlMessage(item, resolved.SchoolName);
        var (ok, error) = await SendHtmlMessageAsync(resolved.BotToken, resolved.ChatId, html, stoppingToken);
        if (ok)
        {
            _lastError = null;
            _lastSentAtUtc = DateTime.UtcNow;
        }
        else
        {
            _lastError = error;
            _logger.LogWarning("Telegram send failed for {Action}/{EntityType}: {Error}", item.Action, item.EntityType, error);
        }
    }

    private static bool ShouldSendForCategory(string action, EffectiveTelegramSettings settings)
    {
        if (AuthActions.Contains(action))
            return settings.NotifyAuth;
        if (SubmissionActions.Contains(action))
            return settings.NotifySubmissions;
        return settings.NotifyRecords;
    }

    private static string FormatAuditHtmlMessage(TelegramQueuedEvent item, string schoolName)
    {
        var (emoji, titleKh) = GetEventPresentation(item.Action, item.EntityType);
        var localTime = item.CreatedAtUtc.AddHours(7);
        var actor = WebUtility.HtmlEncode(string.IsNullOrWhiteSpace(item.ActorUsername) ? "System" : item.ActorUsername);
        var actionLabel = WebUtility.HtmlEncode($"{item.Action} {item.EntityType}".Trim());
        var detailText = WebUtility.HtmlEncode(string.IsNullOrWhiteSpace(item.Details) ? "-" : item.Details);
        var schoolLabel = WebUtility.HtmlEncode(schoolName);

        return
            $"{emoji} <b>{titleKh}</b>\n" +
            $"🏫 {schoolLabel}\n" +
            $"━━━━━━━━━━━━━━━━━━\n" +
            $"👤 <b>គណនី៖</b> <code>{actor}</code>\n" +
            $"📌 <b>ប្រភេទ៖</b> {actionLabel}\n" +
            $"📝 <b>លម្អិត៖</b> {detailText}\n" +
            $"🕒 <b>ម៉ោង៖</b> <code>{localTime:dd/MM/yyyy HH:mm:ss}</code>";
    }

    private static string FormatSecurityAlertHtml(TelegramQueuedEvent item, string schoolName)
    {
        var localTime = item.CreatedAtUtc.AddHours(7);
        var title = WebUtility.HtmlEncode(item.CustomTitleKh ?? "🚨 ការព្រមានសុវត្ថិភាព Admin");
        var schoolLabel = WebUtility.HtmlEncode(schoolName);
        var actor = WebUtility.HtmlEncode(string.IsNullOrWhiteSpace(item.ActorUsername) ? "Unknown" : item.ActorUsername);
        var reason = WebUtility.HtmlEncode(string.IsNullOrWhiteSpace(item.Details) ? "-" : item.Details);
        var ip = WebUtility.HtmlEncode(string.IsNullOrWhiteSpace(item.IpAddress) ? "Unknown" : item.IpAddress);
        var agent = WebUtility.HtmlEncode(Truncate(item.UserAgent, 120));

        return
            $"{title}\n" +
            $"🏫 {schoolLabel}\n" +
            $"━━━━━━━━━━━━━━━━━━\n" +
            $"👤 <b>Gmail/គណនី៖</b> <code>{actor}</code>\n" +
            $"⚠️ <b>ស្ថានភាព៖</b> {reason}\n" +
            $"🌐 <b>IP៖</b> <code>{ip}</code>\n" +
            $"💻 <b>Browser/Device៖</b> <code>{agent}</code>\n" +
            $"🕒 <b>ម៉ោង៖</b> <code>{localTime:dd/MM/yyyy HH:mm:ss}</code>";
    }

    private static string Truncate(string? value, int maxLen)
    {
        if (string.IsNullOrWhiteSpace(value)) return "Unknown";
        var trimmed = value.Trim();
        return trimmed.Length <= maxLen ? trimmed : trimmed[..maxLen] + "...";
    }

    private static async Task<(bool Ok, string? Error)> SendPhotoMessageAsync(
        string botToken,
        string chatId,
        byte[] photoBytes,
        string fileName,
        string caption,
        CancellationToken cancellationToken)
    {
        try
        {
            var endpoint = $"https://api.telegram.org/bot{botToken}/sendPhoto";
            using var content = new MultipartFormDataContent();
            content.Add(new StringContent(chatId), "chat_id");
            content.Add(new StringContent("HTML"), "parse_mode");
            content.Add(new StringContent(caption), "caption");

            var imageContent = new ByteArrayContent(photoBytes);
            imageContent.Headers.ContentType = new MediaTypeHeaderValue("image/jpeg");
            content.Add(imageContent, "photo", fileName);

            using var response = await SharedHttpClient.PostAsync(endpoint, content, cancellationToken);
            var body = await response.Content.ReadAsStringAsync(cancellationToken);
            using var doc = JsonDocument.Parse(body);

            if (response.IsSuccessStatusCode &&
                doc.RootElement.TryGetProperty("ok", out var okEl) &&
                okEl.GetBoolean())
            {
                return (true, null);
            }

            return (false, TryGetTelegramError(doc.RootElement) ?? $"HTTP {(int)response.StatusCode}");
        }
        catch (Exception ex)
        {
            return (false, ex.Message);
        }
    }

    private static async Task<(bool Ok, string? Error)> SendLocationMessageAsync(
        string botToken,
        string chatId,
        double latitude,
        double longitude,
        CancellationToken cancellationToken)
    {
        try
        {
            var endpoint = $"https://api.telegram.org/bot{botToken}/sendLocation";
            var payload = new
            {
                chat_id = chatId,
                latitude,
                longitude
            };
            using var response = await SharedHttpClient.PostAsJsonAsync(endpoint, payload, cancellationToken);
            var body = await response.Content.ReadAsStringAsync(cancellationToken);
            using var doc = JsonDocument.Parse(body);

            if (response.IsSuccessStatusCode &&
                doc.RootElement.TryGetProperty("ok", out var okEl) &&
                okEl.GetBoolean())
            {
                return (true, null);
            }

            return (false, TryGetTelegramError(doc.RootElement) ?? $"HTTP {(int)response.StatusCode}");
        }
        catch (Exception ex)
        {
            return (false, ex.Message);
        }
    }

    private static (string Emoji, string TitleKh) GetEventPresentation(string action, string entityType)
    {
        return action switch
        {
            "Login" => ("🔐", "មានការចូលប្រើប្រាស់ប្រព័ន្ធ"),
            "Logout" => ("🚪", "ចាកចេញពីប្រព័ន្ធ"),
            "ForgotPasswordRequest" => ("🔑", "សំណើ Reset ពាក្យសម្ងាត់"),
            "ChangePassword" => ("🛡️", "ប្តូរពាក្យសម្ងាត់គណនី"),
            "ResetTeacherPassword" => ("🔑", "Admin កំណត់ពាក្យសម្ងាត់គ្រូថ្មី"),
            "CreateUser" => ("👤", "បង្កើតគណនីអ្នកប្រើថ្មី"),
            "SubmitAttendance" => ("📋", "លោកគ្រូ-អ្នកគ្រូបានបញ្ជូនវត្តមាន"),
            "BulkAttendance" => ("✅", "បានរក្សាទុកវត្តមានសិស្ស"),
            "SubmitGrades" => ("📊", "លោកគ្រូ-អ្នកគ្រូបានបញ្ជូនពិន្ទុសិស្ស"),
            "SaveGrades" or "UpsertScores" or "SaveClassScoreSheet" => ("📝", "បានរក្សាទុកពិន្ទុសិស្ស"),
            _ when string.Equals(entityType, "Announcement", StringComparison.OrdinalIgnoreCase) => ("📢", "សេចក្តីជូនដំណឹងសាលា"),
            _ when string.Equals(entityType, "Student", StringComparison.OrdinalIgnoreCase) => ("🎓", "បច្ចុប្បន្នភាពទិន្នន័យសិស្ស"),
            _ when string.Equals(entityType, "Teacher", StringComparison.OrdinalIgnoreCase) => ("👨‍🏫", "បច្ចុប្បន្នភាពទិន្នន័យគ្រូ"),
            _ => ("🔔", "សកម្មភាពថ្មីក្នុងប្រព័ន្ធសាលា")
        };
    }

    private static async Task<(bool Ok, string? Error)> SendHtmlMessageAsync(
        string botToken,
        string chatId,
        string htmlText,
        CancellationToken cancellationToken)
    {
        try
        {
            var endpoint = $"https://api.telegram.org/bot{botToken}/sendMessage";
            var payload = new
            {
                chat_id = chatId,
                text = htmlText,
                parse_mode = "HTML",
                disable_web_page_preview = true
            };

            using var response = await SharedHttpClient.PostAsJsonAsync(endpoint, payload, cancellationToken);
            var body = await response.Content.ReadAsStringAsync(cancellationToken);
            using var doc = JsonDocument.Parse(body);

            if (response.IsSuccessStatusCode &&
                doc.RootElement.TryGetProperty("ok", out var okEl) &&
                okEl.GetBoolean())
            {
                return (true, null);
            }

            return (false, TryGetTelegramError(doc.RootElement) ?? $"HTTP {(int)response.StatusCode}");
        }
        catch (Exception ex)
        {
            return (false, ex.Message);
        }
    }

    private async Task<EffectiveTelegramSettings> ResolveEffectiveSettingsAsync(
        IApplicationDbContext db,
        CancellationToken cancellationToken)
    {
        var dbSetting = await db.SchoolSettings.AsNoTracking().FirstOrDefaultAsync(cancellationToken);
        var envToken = FirstNonEmpty(
            _configuration["Telegram:BotToken"],
            _configuration["Telegram__BotToken"],
            _configuration["TELEGRAM_BOT_TOKEN"]);
        var envChatId = FirstNonEmpty(
            _configuration["Telegram:ChatId"],
            _configuration["Telegram__ChatId"],
            _configuration["TELEGRAM_CHAT_ID"]);
        var envEnabledRaw = FirstNonEmpty(
            _configuration["Telegram:Enabled"],
            _configuration["Telegram__Enabled"],
            _configuration["TELEGRAM_ENABLED"]);

        var dbToken = FirstNonEmpty(dbSetting?.TelegramBotToken);
        var dbChatId = FirstNonEmpty(dbSetting?.TelegramChatId);
        var enabled = dbSetting?.TelegramEnabled ?? (bool.TryParse(envEnabledRaw, out var parsed) ? parsed : true);

        return new EffectiveTelegramSettings(
            Enabled: enabled,
            BotToken: dbToken ?? envToken,
            ChatId: dbChatId ?? envChatId,
            UsingEnvironmentToken: dbToken == null && envToken != null,
            UsingEnvironmentChatId: dbChatId == null && envChatId != null,
            NotifyAuth: dbSetting?.TelegramNotifyAuth ?? true,
            NotifySubmissions: dbSetting?.TelegramNotifySubmissions ?? true,
            NotifyRecords: dbSetting?.TelegramNotifyRecords ?? true,
            SchoolName: FirstNonEmpty(dbSetting?.SchoolNameKhmer, dbSetting?.SchoolNameEnglish) ?? "SSMS"
        );
    }

    private static async Task<SchoolSetting> GetOrCreateSchoolSettingAsync(
        IApplicationDbContext db,
        CancellationToken cancellationToken)
    {
        var setting = await db.SchoolSettings.FirstOrDefaultAsync(cancellationToken);
        if (setting != null) return setting;

        setting = new SchoolSetting();
        db.SchoolSettings.Add(setting);
        await db.SaveChangesAsync(cancellationToken);
        return setting;
    }

    private static bool TryExtractChatAndPreview(JsonElement update, out JsonElement chatEl, out string? preview)
    {
        chatEl = default;
        preview = null;

        foreach (var key in new[] { "message", "edited_message", "channel_post", "my_chat_member" })
        {
            if (!update.TryGetProperty(key, out var container) || container.ValueKind != JsonValueKind.Object)
                continue;
            if (!container.TryGetProperty("chat", out chatEl) || chatEl.ValueKind != JsonValueKind.Object)
                continue;

            preview = container.TryGetProperty("text", out var textEl)
                ? textEl.GetString()
                : key == "my_chat_member" ? "(Bot added to chat)" : null;
            return true;
        }

        return false;
    }

    private static string BuildChatTitle(JsonElement chatEl, string fallbackId)
    {
        if (chatEl.TryGetProperty("title", out var titleEl) && !string.IsNullOrWhiteSpace(titleEl.GetString()))
            return titleEl.GetString()!;

        var first = chatEl.TryGetProperty("first_name", out var fnEl) ? fnEl.GetString() : null;
        var last = chatEl.TryGetProperty("last_name", out var lnEl) ? lnEl.GetString() : null;
        var fullName = $"{first} {last}".Trim();
        if (!string.IsNullOrWhiteSpace(fullName))
            return fullName;

        var username = chatEl.TryGetProperty("username", out var uEl) ? uEl.GetString() : null;
        return !string.IsNullOrWhiteSpace(username) ? $"@{username}" : $"Chat {fallbackId}";
    }

    private static string? TryGetTelegramError(JsonElement root)
    {
        return root.TryGetProperty("description", out var descEl) ? descEl.GetString() : null;
    }

    private static string? FirstNonEmpty(params string?[] candidates)
    {
        foreach (var value in candidates)
        {
            if (!string.IsNullOrWhiteSpace(value))
                return value.Trim();
        }
        return null;
    }

    private static string? MaskToken(string? token)
    {
        if (string.IsNullOrWhiteSpace(token)) return null;
        var trimmed = token.Trim();
        if (trimmed.Length <= 10) return "****";
        return $"{trimmed[..6]}...{trimmed[^4..]}";
    }

    private sealed record TelegramQueuedEvent(
        string Action,
        string EntityType,
        string? EntityId,
        string? Details,
        string ActorUsername,
        DateTime CreatedAtUtc,
        bool IsUrgentSecurityAlert = false,
        string? CustomTitleKh = null,
        string? IpAddress = null,
        string? UserAgent = null);

    private sealed record EffectiveTelegramSettings(
        bool Enabled,
        string? BotToken,
        string? ChatId,
        bool UsingEnvironmentToken,
        bool UsingEnvironmentChatId,
        bool NotifyAuth,
        bool NotifySubmissions,
        bool NotifyRecords,
        string SchoolName);
}

/// <summary>
/// Hosted background worker draining queued Telegram notifications without delaying HTTP responses.
/// </summary>
public sealed class TelegramNotificationHostedService : BackgroundService
{
    private readonly TelegramNotificationService _telegramService;

    public TelegramNotificationHostedService(TelegramNotificationService telegramService)
    {
        _telegramService = telegramService;
    }

    protected override Task ExecuteAsync(CancellationToken stoppingToken) =>
        _telegramService.RunWorkerAsync(stoppingToken);
}
