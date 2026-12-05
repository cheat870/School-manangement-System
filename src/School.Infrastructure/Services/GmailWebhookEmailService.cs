using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using School.Application.Common;
using School.Application.Common.Interfaces;
using School.Application.DTOs;
using School.Domain.Entities;

namespace School.Infrastructure.Services;

/// <summary>
/// Sends 9-digit Admin 2FA verification emails over HTTPS via a Google Apps Script Web App
/// (or compatible JSON email webhook) so delivery succeeds even on hosts that block SMTP ports.
/// </summary>
public sealed class GmailWebhookEmailService : IEmailSenderService
{
    private static readonly HttpClient SharedHttpClient = new(new SocketsHttpHandler
    {
        PooledConnectionLifetime = TimeSpan.FromMinutes(10)
    })
    {
        Timeout = TimeSpan.FromSeconds(15)
    };

    private readonly IServiceScopeFactory _scopeFactory;
    private readonly IConfiguration _configuration;
    private readonly ILogger<GmailWebhookEmailService> _logger;

    public GmailWebhookEmailService(
        IServiceScopeFactory scopeFactory,
        IConfiguration configuration,
        ILogger<GmailWebhookEmailService> logger)
    {
        _scopeFactory = scopeFactory;
        _configuration = configuration;
        _logger = logger;
    }

    public async Task<bool> IsAdminTwoFactorEnabledAsync(CancellationToken cancellationToken = default)
    {
        using var scope = _scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<IApplicationDbContext>();
        var resolved = await ResolveSettingsAsync(db, cancellationToken);
        return resolved.TwoFactorEnabled;
    }

    public async Task<string?> ResolveAdminNotificationEmailAsync(string fallbackUserEmail, CancellationToken cancellationToken = default)
    {
        using var scope = _scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<IApplicationDbContext>();
        var resolved = await ResolveSettingsAsync(db, cancellationToken);
        return FirstNonEmpty(resolved.AdminEmail, fallbackUserEmail);
    }

    public async Task<(bool Success, string? Error)> SendAdminOtpEmailAsync(
        string toEmail,
        string code9Digits,
        string schoolName,
        CancellationToken cancellationToken = default)
    {
        using var scope = _scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<IApplicationDbContext>();
        var resolved = await ResolveSettingsAsync(db, cancellationToken);

        if (string.IsNullOrWhiteSpace(resolved.WebhookUrl))
        {
            return (false, "មិនទាន់បានកំណត់ Gmail Webhook URL (Google Apps Script) ទេ។");
        }

        var safeSchool = WebUtility.HtmlEncode(schoolName);
        var safeCode = WebUtility.HtmlEncode(code9Digits);
        var nowKh = DateTime.UtcNow.AddHours(7);

        var subject = $"SSMS — លេខកូដផ្ទៀងផ្ទាត់ Admin: {code9Digits}";
        var text =
            $"{schoolName} (SSMS)\n" +
            $"លេខកូដផ្ទៀងផ្ទាត់ Admin (9 ខ្ទង): {code9Digits}\n" +
            $"លេខកូដនេះមានសុពលភាព 10 នាទី (ម៉ោង {nowKh:dd/MM/yyyy HH:mm:ss} UTC+7)។\n" +
            $"ប្រសិនបើមិនមែនជាអ្នកចូលប្រើប្រាស់ទេ សូមកុំចែករំលែកលេខកូដនេះជាដាច់ខាត។";

        var html = $@"
<div style=""font-family:Arial,'Khmer OS Battambang',sans-serif;max-width:520px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:16px;background:#ffffff;"">
  <h2 style=""margin:0 0 8px;color:#0f172a;"">🛡️ ផ្ទៀងផ្ទាត់ការចូលប្រើប្រាស់ Admin</h2>
  <p style=""margin:0 0 18px;color:#475569;font-size:14px;"">{safeSchool} • SSMS Security</p>
  <div style=""background:#f8fafc;border:2px dashed #3b82f6;border-radius:12px;padding:18px;text-align:center;margin:18px 0;"">
    <div style=""font-size:12px;color:#64748b;margin-bottom:6px;"">លេខកូដផ្ទៀងផ្ទាត់ ៩ ខ្ទង (9-Digit Verification Code)</div>
    <div style=""font-size:32px;font-weight:900;letter-spacing:6px;color:#1d4ed8;font-family:monospace;"">{safeCode}</div>
  </div>
  <p style=""margin:0 0 8px;color:#334155;font-size:13px;"">លេខកូដនេះមានសុពលភាព <b>១០ នាទី</b> ({nowKh:dd/MM/yyyy HH:mm:ss} UTC+7)។</p>
  <p style=""margin:0;color:#dc2626;font-size:12px;"">⚠️ ប្រសិនបើមិនមែនជាអ្នកព្យាយាមចូលទេ សូមកុំចែករំលែកលេខកូដនេះ និងផ្លាស់ប្តូរពាក្យសម្ងាត់ភ្លាម។</p>
</div>";

        return await PostWebhookAsync(resolved.WebhookUrl, resolved.WebhookSecret, toEmail, subject, text, html, cancellationToken);
    }

    public async Task<AdminSecuritySettingsDto> GetAdminSecuritySettingsAsync(CancellationToken cancellationToken = default)
    {
        using var scope = _scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<IApplicationDbContext>();
        var resolved = await ResolveSettingsAsync(db, cancellationToken);

        return new AdminSecuritySettingsDto
        {
            AdminTwoFactorEnabled = resolved.TwoFactorEnabled,
            AdminNotificationEmail = resolved.AdminEmail,
            HasEmailWebhook = !string.IsNullOrWhiteSpace(resolved.WebhookUrl),
            MaskedEmailWebhookUrl = MaskUrl(resolved.WebhookUrl),
            HasEmailWebhookSecret = !string.IsNullOrWhiteSpace(resolved.WebhookSecret),
            UsingEnvironmentWebhook = resolved.UsingEnvWebhook
        };
    }

    public async Task<ApiResponse<AdminSecuritySettingsDto>> UpdateAdminSecuritySettingsAsync(
        UpdateAdminSecuritySettingsDto request,
        CancellationToken cancellationToken = default)
    {
        using var scope = _scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<IApplicationDbContext>();
        var setting = await db.SchoolSettings.FirstOrDefaultAsync(cancellationToken);
        if (setting == null)
        {
            setting = new SchoolSetting();
            db.SchoolSettings.Add(setting);
        }

        var normalizedEmail = string.IsNullOrWhiteSpace(request.AdminNotificationEmail)
            ? null
            : request.AdminNotificationEmail.Trim().ToLowerInvariant();

        if (normalizedEmail != null && !normalizedEmail.Contains('@'))
        {
            return ApiResponse<AdminSecuritySettingsDto>.Fail("VALIDATION_ERROR", "សូមបញ្ចូលអ៊ីមែល (Gmail) ឲ្យបានត្រឹមត្រូវ។");
        }

        if (request.ClearEmailWebhook)
        {
            setting.EmailWebhookUrl = null;
        }
        else if (!string.IsNullOrWhiteSpace(request.EmailWebhookUrl))
        {
            var url = request.EmailWebhookUrl.Trim();
            if (!Uri.TryCreate(url, UriKind.Absolute, out var parsedUri) ||
                (parsedUri.Scheme != Uri.UriSchemeHttps && parsedUri.Scheme != Uri.UriSchemeHttp))
            {
                return ApiResponse<AdminSecuritySettingsDto>.Fail("VALIDATION_ERROR", "Webhook URL ត្រូវតែចាប់ផ្តើមដោយ https://។");
            }
            setting.EmailWebhookUrl = url;
        }

        if (request.ClearEmailWebhookSecret)
        {
            setting.EmailWebhookSecret = null;
        }
        else if (!string.IsNullOrWhiteSpace(request.EmailWebhookSecret))
        {
            setting.EmailWebhookSecret = request.EmailWebhookSecret.Trim();
        }

        setting.AdminNotificationEmail = normalizedEmail;

        // Guard against locking Admin out if enabling 2FA before email webhook/recipient are ready
        if (request.AdminTwoFactorEnabled)
        {
            var effectiveUrl = FirstNonEmpty(
                setting.EmailWebhookUrl,
                _configuration["Email:WebhookUrl"],
                _configuration["Email__WebhookUrl"],
                _configuration["EMAIL_WEBHOOK_URL"]);

            var superAdminEmail = await db.Users.AsNoTracking()
                .Where(u => u.IsActive && u.Role == Domain.Enums.UserRoleType.SuperAdmin)
                .Select(u => u.Email)
                .FirstOrDefaultAsync(cancellationToken);

            var effectiveEmail = FirstNonEmpty(
                setting.AdminNotificationEmail,
                _configuration["Email:AdminEmail"],
                _configuration["Email__AdminEmail"],
                superAdminEmail);

            if (string.IsNullOrWhiteSpace(effectiveUrl))
            {
                return ApiResponse<AdminSecuritySettingsDto>.Fail(
                    "EMAIL_CONFIG_INCOMPLETE",
                    "សូមបញ្ចូល Google Apps Script Web App URL និងសាកល្បងផ្ញើលេខកូដជាមុនសិន មុនពេលបើកការផ្ទៀងផ្ទាត់ 9 ខ្ទង (ដើម្បីកុំឲ្យជាប់ Login Admin)។");
            }

            if (string.IsNullOrWhiteSpace(effectiveEmail) || !effectiveEmail.Contains('@'))
            {
                return ApiResponse<AdminSecuritySettingsDto>.Fail(
                    "EMAIL_CONFIG_INCOMPLETE",
                    "សូមបញ្ចូល Gmail របស់ Admin សម្រាប់ទទួលលេខកូដ 9 ខ្ទងជាមុនសិន។");
            }
        }

        setting.AdminTwoFactorEnabled = request.AdminTwoFactorEnabled;
        setting.UpdatedAtUtc = DateTime.UtcNow;
        await db.SaveChangesAsync(cancellationToken);

        var dto = await GetAdminSecuritySettingsAsync(cancellationToken);
        return ApiResponse<AdminSecuritySettingsDto>.Ok(dto, "រក្សាទុកការកំណត់សុវត្ថិភាព Admin (Gmail 2FA) ដោយជោគជ័យ!");
    }

    public async Task<ApiResponse<bool>> SendTestEmailAsync(
        AdminSecurityTestEmailRequestDto? request,
        CancellationToken cancellationToken = default)
    {
        using var scope = _scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<IApplicationDbContext>();
        var resolved = await ResolveSettingsAsync(db, cancellationToken);

        var webhookUrl = FirstNonEmpty(request?.EmailWebhookUrl, resolved.WebhookUrl);
        var webhookSecret = FirstNonEmpty(request?.EmailWebhookSecret, resolved.WebhookSecret);
        var targetEmail = FirstNonEmpty(request?.AdminNotificationEmail, resolved.AdminEmail);

        if (string.IsNullOrWhiteSpace(webhookUrl))
            return ApiResponse<bool>.Fail("EMAIL_WEBHOOK_MISSING", "សូមបញ្ចូល Google Apps Script Web App URL ជាមុនសិន។");

        if (string.IsNullOrWhiteSpace(targetEmail) || !targetEmail.Contains('@'))
            return ApiResponse<bool>.Fail("EMAIL_RECIPIENT_MISSING", "សូមបញ្ចូល Gmail អ្នកគ្រប់គ្រងជាមុនសិន។");

        var testCode = "123456789";
        var nowKh = DateTime.UtcNow.AddHours(7);
        var subject = "SSMS — សារសាកល្បងផ្ទៀងផ្ទាត់ Gmail 9 ខ្ទង";
        var text = $"ការភ្ជាប់ Gmail សម្រាប់ Admin 2FA ជោគជ័យ! លេខកូដគំរូ៖ {testCode} ({nowKh:dd/MM/yyyy HH:mm:ss})";
        var html = $@"
<div style=""font-family:Arial,'Khmer OS Battambang',sans-serif;max-width:520px;margin:0 auto;padding:20px;border:1px solid #cbd5e1;border-radius:14px;"">
  <h3 style=""margin:0 0 10px;color:#0f172a;"">✅ ការតេស្តផ្ញើ Gmail សម្រាប់ Admin 2FA ជោគជ័យ!</h3>
  <p style=""font-size:13px;color:#334155;"">ប្រព័ន្ធ <b>{WebUtility.HtmlEncode(resolved.SchoolName)}</b> អាចផ្ញើលេខកូដ ៩ ខ្ទងមកអ៊ីមែលនេះបានហើយ។</p>
  <p style=""font-size:12px;color:#64748b;"">ម៉ោងសាកល្បង៖ {nowKh:dd/MM/yyyy HH:mm:ss} (UTC+7)</p>
</div>";

        var (ok, err) = await PostWebhookAsync(webhookUrl, webhookSecret, targetEmail, subject, text, html, cancellationToken);
        if (!ok)
        {
            return ApiResponse<bool>.Fail("EMAIL_SEND_FAILED", err ?? "មិនអាចផ្ញើអ៊ីមែលសាកល្បងបានទេ។");
        }

        return ApiResponse<bool>.Ok(true, $"បានផ្ញើអ៊ីមែលសាកល្បងទៅ {targetEmail} ដោយជោគជ័យ! សូមពិនិត្យ Inbox / Spam របស់អ្នក។");
    }

    private async Task<(bool Ok, string? Error)> PostWebhookAsync(
        string webhookUrl,
        string? secret,
        string toEmail,
        string subject,
        string text,
        string html,
        CancellationToken cancellationToken)
    {
        try
        {
            var payload = new
            {
                secret = secret ?? string.Empty,
                to = toEmail,
                subject,
                text,
                html
            };

            using var response = await SharedHttpClient.PostAsJsonAsync(webhookUrl, payload, cancellationToken);
            var body = await response.Content.ReadAsStringAsync(cancellationToken);

            if (!response.IsSuccessStatusCode)
            {
                return (false, $"Email webhook returned HTTP {(int)response.StatusCode}");
            }

            if (!string.IsNullOrWhiteSpace(body))
            {
                try
                {
                    using var doc = JsonDocument.Parse(body);
                    if (doc.RootElement.TryGetProperty("ok", out var okEl) && okEl.ValueKind == JsonValueKind.False)
                    {
                        var msg = doc.RootElement.TryGetProperty("error", out var errEl) ? errEl.GetString() : "Webhook rejected request";
                        return (false, msg ?? "Webhook rejected request");
                    }
                }
                catch
                {
                    // Non-JSON 200 OK responses are accepted cleanly
                }
            }

            return (true, null);
        }
        catch (Exception ex)
        {
            _logger.LogWarning("Email webhook request failed: {Message}", ex.Message);
            return (false, $"មិនអាចភ្ជាប់ទៅ Email Webhook បានទេ: {ex.Message}");
        }
    }

    private async Task<ResolvedEmailSettings> ResolveSettingsAsync(
        IApplicationDbContext db,
        CancellationToken cancellationToken)
    {
        var dbSetting = await db.SchoolSettings.AsNoTracking().FirstOrDefaultAsync(cancellationToken);

        var envUrl = FirstNonEmpty(
            _configuration["Email:WebhookUrl"],
            _configuration["Email__WebhookUrl"],
            _configuration["EMAIL_WEBHOOK_URL"]);
        var envSecret = FirstNonEmpty(
            _configuration["Email:WebhookSecret"],
            _configuration["Email__WebhookSecret"],
            _configuration["EMAIL_WEBHOOK_SECRET"]);
        var envAdminEmail = FirstNonEmpty(
            _configuration["Email:AdminEmail"],
            _configuration["Email__AdminEmail"],
            _configuration["EMAIL_ADMIN_EMAIL"]);
        var env2fa = FirstNonEmpty(
            _configuration["Email:AdminTwoFactorEnabled"],
            _configuration["Email__AdminTwoFactorEnabled"]);

        var dbUrl = FirstNonEmpty(dbSetting?.EmailWebhookUrl);
        var dbSecret = FirstNonEmpty(dbSetting?.EmailWebhookSecret);
        var dbAdminEmail = FirstNonEmpty(dbSetting?.AdminNotificationEmail);

        var twoFactor = dbSetting != null
            ? dbSetting.AdminTwoFactorEnabled
            : bool.TryParse(env2fa, out var parsed) && parsed;

        return new ResolvedEmailSettings(
            TwoFactorEnabled: twoFactor,
            AdminEmail: dbAdminEmail ?? envAdminEmail,
            WebhookUrl: dbUrl ?? envUrl,
            WebhookSecret: dbSecret ?? envSecret,
            UsingEnvWebhook: dbUrl == null && envUrl != null,
            SchoolName: FirstNonEmpty(dbSetting?.SchoolNameKhmer, dbSetting?.SchoolNameEnglish) ?? "SSMS"
        );
    }

    private static string? FirstNonEmpty(params string?[] candidates)
    {
        foreach (var value in candidates)
        {
            if (!string.IsNullOrWhiteSpace(value)) return value.Trim();
        }
        return null;
    }

    private static string? MaskUrl(string? url)
    {
        if (string.IsNullOrWhiteSpace(url)) return null;
        if (url.Length <= 34) return url;
        return $"{url[..24]}...{url[^10..]}";
    }

    private sealed record ResolvedEmailSettings(
        bool TwoFactorEnabled,
        string? AdminEmail,
        string? WebhookUrl,
        string? WebhookSecret,
        bool UsingEnvWebhook,
        string SchoolName);
}
