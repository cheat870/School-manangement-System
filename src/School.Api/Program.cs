using System.IO.Compression;
using System.Text;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.ResponseCompression;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;
using School.Api.Middleware;
using School.Application.Common.Interfaces;
using School.Application.Services;
using School.Infrastructure.Identity;
using School.Infrastructure.Persistence;
using School.Infrastructure.Services;

var builder = WebApplication.CreateBuilder(args);

// 1. Add Services to Container
builder.Services.AddControllers();
builder.Services.AddHttpContextAccessor();
builder.Services.AddResponseCompression(options =>
{
    options.EnableForHttps = true;
    options.Providers.Add<BrotliCompressionProvider>();
    options.Providers.Add<GzipCompressionProvider>();
});
builder.Services.Configure<BrotliCompressionProviderOptions>(options =>
{
    options.Level = CompressionLevel.Fastest;
});
builder.Services.Configure<GzipCompressionProviderOptions>(options =>
{
    options.Level = CompressionLevel.Fastest;
});

// 2. Database Configuration
var defaultConn = builder.Configuration.GetConnectionString("DefaultConnection") 
    ?? "Server=localhost;Port=3306;Database=SchoolManagementSystem;User=root;Password=root;CharSet=utf8mb4;";
var sqliteConnRaw = builder.Configuration.GetConnectionString("SqliteConnection") 
    ?? "Data Source=school_dev.db";
var sqliteBuilder = new Microsoft.Data.Sqlite.SqliteConnectionStringBuilder(sqliteConnRaw);
if (!Path.IsPathRooted(sqliteBuilder.DataSource))
{
    sqliteBuilder.DataSource = Path.GetFullPath(Path.Combine(builder.Environment.ContentRootPath, sqliteBuilder.DataSource));
}
var sqliteDir = Path.GetDirectoryName(sqliteBuilder.DataSource);
if (!string.IsNullOrEmpty(sqliteDir))
{
    Directory.CreateDirectory(sqliteDir);
}
var sqliteConn = sqliteBuilder.ToString();
var dbProvider = builder.Configuration["DatabaseProvider"] ?? "Auto";

var isMySqlAvailable = dbProvider.Equals("MySql", StringComparison.OrdinalIgnoreCase) 
    || (dbProvider.Equals("Auto", StringComparison.OrdinalIgnoreCase) && CanConnectToMySql(defaultConn));

builder.Services.AddDbContext<ApplicationDbContext>(options =>
{
    if (isMySqlAvailable)
    {
        var serverVersion = new MySqlServerVersion(new Version(8, 0, 40));
        options.UseMySql(defaultConn, serverVersion, mySqlOptions =>
        {
            mySqlOptions.EnableRetryOnFailure(3, TimeSpan.FromSeconds(5), null);
            mySqlOptions.UseQuerySplittingBehavior(QuerySplittingBehavior.SplitQuery);
        });
    }
    else
    {
        options.UseSqlite(sqliteConn, sqliteOptions =>
        {
            sqliteOptions.UseQuerySplittingBehavior(QuerySplittingBehavior.SplitQuery);
        });
    }
    options.ConfigureWarnings(w => w.Ignore(Microsoft.EntityFrameworkCore.Diagnostics.RelationalEventId.MultipleCollectionIncludeWarning));
});

builder.Services.AddScoped<IApplicationDbContext>(sp => sp.GetRequiredService<ApplicationDbContext>());

// 3. Security and Core Services
builder.Services.AddScoped<IPasswordHasher, PasswordHasher>();
builder.Services.AddScoped<ITokenService, TokenService>();
builder.Services.AddScoped<ICurrentUserService, CurrentUserService>();
builder.Services.AddScoped<IAuditService, AuditService>();
builder.Services.AddSingleton<TelegramNotificationService>();
builder.Services.AddSingleton<ITelegramNotificationService>(sp => sp.GetRequiredService<TelegramNotificationService>());
builder.Services.AddSingleton<IEmailSenderService, GmailWebhookEmailService>();
builder.Services.AddHostedService<TelegramNotificationHostedService>();
builder.Services.AddSingleton<ICloudStorageService, CloudflareR2StorageService>();
builder.Services.AddHostedService<R2DatabaseSyncBackgroundService>();

// 4. Application Business Services
builder.Services.AddScoped<AuthService>();
builder.Services.AddScoped<StudentService>();
builder.Services.AddScoped<TeacherService>();
builder.Services.AddScoped<AcademicService>();
builder.Services.AddScoped<AttendanceService>();
builder.Services.AddScoped<GradeService>();
builder.Services.AddScoped<FinanceService>();
builder.Services.AddScoped<DashboardService>();
builder.Services.AddScoped<AnnouncementService>();
builder.Services.AddScoped<ReportService>();

// 5. JWT Authentication
var jwtSecret = builder.Configuration["Jwt:Secret"] ?? "SchoolManagementSystemSuperSecretKey2025!@#$%^&*LongEnoughKeyForHmacSha256";
var jwtIssuer = builder.Configuration["Jwt:Issuer"] ?? "SchoolManagementSystemApi";
var jwtAudience = builder.Configuration["Jwt:Audience"] ?? "SchoolManagementSystemClients";

builder.Services.AddAuthentication(options =>
{
    options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
    options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
})
.AddJwtBearer(options =>
{
    options.RequireHttpsMetadata = false;
    options.SaveToken = true;
    options.TokenValidationParameters = new TokenValidationParameters
    {
        ValidateIssuerSigningKey = true,
        IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtSecret)),
        ValidateIssuer = true,
        ValidIssuer = jwtIssuer,
        ValidateAudience = true,
        ValidAudience = jwtAudience,
        ClockSkew = TimeSpan.Zero
    };
});

builder.Services.AddAuthorization();

// 6. CORS Policy
var allowedOrigins = (builder.Configuration["CORS__AllowedOrigins"]?.Split(",", StringSplitOptions.RemoveEmptyEntries)
    ?? Array.Empty<string>())
    .Select(o => o.Trim().TrimEnd('/'))
    .ToHashSet(StringComparer.OrdinalIgnoreCase);

builder.Services.AddCors(options =>
{
    options.AddPolicy("CorsPolicy", policy =>
    {
        policy.SetIsOriginAllowed(origin =>
              {
                  if (string.IsNullOrWhiteSpace(origin)) return false;
                  var normalized = origin.Trim().TrimEnd('/');
                  if (allowedOrigins.Contains(normalized)) return true;
                  if (!Uri.TryCreate(normalized, UriKind.Absolute, out var uri)) return false;
                  var host = uri.Host;
                  return host.Equals("localhost", StringComparison.OrdinalIgnoreCase)
                      || host.Equals("127.0.0.1", StringComparison.OrdinalIgnoreCase)
                      || host.Equals("school-management-kh.netlify.app", StringComparison.OrdinalIgnoreCase)
                      || host.EndsWith(".netlify.app", StringComparison.OrdinalIgnoreCase)
                      || host.EndsWith(".pages.dev", StringComparison.OrdinalIgnoreCase)
                      || host.EndsWith(".workers.dev", StringComparison.OrdinalIgnoreCase);
              })
              .AllowAnyMethod()
              .AllowAnyHeader()
              .AllowCredentials();
    });
});

// 7. Swagger / OpenAPI Documentation
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(c =>
{
    c.SwaggerDoc("v1", new OpenApiInfo
    {
        Title = "SchoolManagementSystem API",
        Version = "v1",
        Description = "Enterprise REST API for School Management System (Next.js & WPF Desktop)"
    });

    c.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Name = "Authorization",
        Type = SecuritySchemeType.Http,
        Scheme = "Bearer",
        BearerFormat = "JWT",
        In = ParameterLocation.Header,
        Description = "Enter JWT Bearer token format: Bearer {your token}"
    });

    c.AddSecurityRequirement(new OpenApiSecurityRequirement
    {
        {
            new OpenApiSecurityScheme
            {
                Reference = new OpenApiReference
                {
                    Type = ReferenceType.SecurityScheme,
                    Id = "Bearer"
                }
            },
            Array.Empty<string>()
        }
    });
});

var app = builder.Build();

// 8. Pipeline Configuration
app.UseResponseCompression();
app.UseMiddleware<ExceptionHandlingMiddleware>();

if (app.Environment.IsDevelopment() || app.Environment.IsProduction())
{
    app.UseSwagger();
    app.UseSwaggerUI(c =>
    {
        c.SwaggerEndpoint("/swagger/v1/swagger.json", "School Management System API v1");
        c.RoutePrefix = "swagger";
    });
}

// 8. Health Check and Monitoring Endpoints (Supporting both GET and HEAD for Uptime Monitors)
var healthCheckHandler = () => Results.Ok(new 
{ 
    status = "healthy", 
    service = "School Management System API", 
    timestamp = DateTime.UtcNow 
});

var healthEndpoints = new[] 
{ 
    "/", 
    "/health", 
    "/healthz", 
    "/healthcheck", 
    "/api/health", 
    "/api/v1/health", 
    "/ping", 
    "/status", 
    "/live", 
    "/ready" 
};

foreach (var ep in healthEndpoints)
{
    app.MapMethods(ep, new[] { "GET", "HEAD" }, healthCheckHandler).AllowAnonymous();
}

app.UseCors("CorsPolicy");
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();

// 9. Auto Migration & Database Seeding
using (var scope = app.Services.CreateScope())
{
    var services = scope.ServiceProvider;
    var logger = services.GetRequiredService<ILogger<Program>>();
    var context = services.GetRequiredService<ApplicationDbContext>();
    var passwordHasher = services.GetRequiredService<IPasswordHasher>();

    try
    {
        // 9.1 Restore database from Cloudflare R2 if configured
        var cloudStorage = services.GetRequiredService<ICloudStorageService>();
        if (cloudStorage.IsConfigured && !isMySqlAvailable)
        {
            try
            {
                logger.LogInformation("Checking for existing SQLite database in Cloudflare R2...");
                var restored = await cloudStorage.DownloadDatabaseAsync(sqliteBuilder.DataSource);
                if (restored)
                {
                    logger.LogInformation("Database successfully restored from Cloudflare R2.");
                }
            }
            catch (Exception ex)
            {
                logger.LogWarning(ex, "Could not restore database from Cloudflare R2 on startup. Proceeding with local database.");
            }
        }

        logger.LogInformation("Ensuring database is created and up to date...");
        await context.Database.EnsureCreatedAsync();

        if (context.Database.IsSqlite())
        {
            await context.Database.ExecuteSqlRawAsync(@"
                PRAGMA journal_mode=WAL;
                PRAGMA synchronous=NORMAL;
                PRAGMA foreign_keys=ON;
                CREATE TABLE IF NOT EXISTS ""StudentSubjectEnrollments"" (
                    ""Id"" INTEGER NOT NULL CONSTRAINT ""PK_StudentSubjectEnrollments"" PRIMARY KEY AUTOINCREMENT,
                    ""StudentId"" INTEGER NOT NULL,
                    ""SubjectId"" INTEGER NOT NULL,
                    ""AcademicYearId"" INTEGER NOT NULL,
                    ""EnrolledAtUtc"" TEXT NOT NULL,
                    ""IsActive"" INTEGER NOT NULL,
                    ""CreatedAtUtc"" TEXT NOT NULL,
                    ""UpdatedAtUtc"" TEXT NULL,
                    CONSTRAINT ""FK_StudentSubjectEnrollments_Students_StudentId"" FOREIGN KEY (""StudentId"") REFERENCES ""Students"" (""Id"") ON DELETE CASCADE,
                    CONSTRAINT ""FK_StudentSubjectEnrollments_Subjects_SubjectId"" FOREIGN KEY (""SubjectId"") REFERENCES ""Subjects"" (""Id"") ON DELETE CASCADE,
                    CONSTRAINT ""FK_StudentSubjectEnrollments_AcademicYears_AcademicYearId"" FOREIGN KEY (""AcademicYearId"") REFERENCES ""AcademicYears"" (""Id"") ON DELETE CASCADE
                );
                CREATE UNIQUE INDEX IF NOT EXISTS ""IX_StudentSubjectEnrollments_StudentId_SubjectId"" ON ""StudentSubjectEnrollments"" (""StudentId"", ""SubjectId"");
                CREATE TABLE IF NOT EXISTS ""AttendanceSessionLogs"" (
                    ""Id"" INTEGER NOT NULL CONSTRAINT ""PK_AttendanceSessionLogs"" PRIMARY KEY AUTOINCREMENT,
                    ""StudentId"" INTEGER NOT NULL,
                    ""ClassId"" INTEGER NOT NULL,
                    ""AttendanceDate"" TEXT NOT NULL,
                    ""Status"" TEXT NOT NULL,
                    ""RecordedByUserId"" INTEGER NULL,
                    ""CreatedAtUtc"" TEXT NOT NULL,
                    ""UpdatedAtUtc"" TEXT NULL,
                    CONSTRAINT ""FK_AttendanceSessionLogs_Students_StudentId"" FOREIGN KEY (""StudentId"") REFERENCES ""Students"" (""Id"") ON DELETE CASCADE,
                    CONSTRAINT ""FK_AttendanceSessionLogs_SchoolClasses_ClassId"" FOREIGN KEY (""ClassId"") REFERENCES ""SchoolClasses"" (""Id"") ON DELETE CASCADE
                );
                CREATE INDEX IF NOT EXISTS ""IX_AttendanceSessionLogs_ClassId_StudentId_AttendanceDate"" ON ""AttendanceSessionLogs"" (""ClassId"", ""StudentId"", ""AttendanceDate"");
                CREATE INDEX IF NOT EXISTS ""IX_AttendanceSessionLogs_ClassId_AttendanceDate"" ON ""AttendanceSessionLogs"" (""ClassId"", ""AttendanceDate"");
                CREATE TABLE IF NOT EXISTS ""AdminOtpChallenges"" (
                    ""Id"" INTEGER NOT NULL CONSTRAINT ""PK_AdminOtpChallenges"" PRIMARY KEY AUTOINCREMENT,
                    ""UserId"" INTEGER NOT NULL,
                    ""ChallengeToken"" TEXT NOT NULL,
                    ""TargetEmail"" TEXT NOT NULL,
                    ""CodeHash"" TEXT NOT NULL,
                    ""ExpiresAtUtc"" TEXT NOT NULL,
                    ""LastSentAtUtc"" TEXT NOT NULL,
                    ""AttemptCount"" INTEGER NOT NULL DEFAULT 0,
                    ""IsUsed"" INTEGER NOT NULL DEFAULT 0,
                    ""CreatedAtUtc"" TEXT NOT NULL,
                    ""UpdatedAtUtc"" TEXT NULL
                );
                CREATE UNIQUE INDEX IF NOT EXISTS ""IX_AdminOtpChallenges_ChallengeToken"" ON ""AdminOtpChallenges"" (""ChallengeToken"");
                CREATE INDEX IF NOT EXISTS ""IX_AdminOtpChallenges_UserId"" ON ""AdminOtpChallenges"" (""UserId"");
            ");

            // Idempotently add new columns for existing persisted SQLite DBs
            var conn = context.Database.GetDbConnection();
            var shouldClose = conn.State != System.Data.ConnectionState.Open;
            if (shouldClose) await conn.OpenAsync();
            try
            {
                async Task<bool> HasSqliteColumnAsync(string tableName, string columnName)
                {
                    using var cmd = conn.CreateCommand();
                    cmd.CommandText = $@"PRAGMA table_info(""{tableName}"");";
                    using var reader = await cmd.ExecuteReaderAsync();
                    while (await reader.ReadAsync())
                    {
                        if (string.Equals(reader["name"]?.ToString(), columnName, StringComparison.OrdinalIgnoreCase))
                        {
                            return true;
                        }
                    }
                    return false;
                }

                if (!await HasSqliteColumnAsync("Teachers", "PhotoUrl"))
                {
                    await context.Database.ExecuteSqlRawAsync(@"ALTER TABLE ""Teachers"" ADD COLUMN ""PhotoUrl"" TEXT NULL;");
                }
                if (!await HasSqliteColumnAsync("ClassSubjects", "MaxScore"))
                {
                    await context.Database.ExecuteSqlRawAsync(@"ALTER TABLE ""ClassSubjects"" ADD COLUMN ""MaxScore"" TEXT NULL;");
                }
                if (!await HasSqliteColumnAsync("SchoolSettings", "TelegramEnabled"))
                {
                    await context.Database.ExecuteSqlRawAsync(@"ALTER TABLE ""SchoolSettings"" ADD COLUMN ""TelegramEnabled"" INTEGER NOT NULL DEFAULT 1;");
                }
                if (!await HasSqliteColumnAsync("SchoolSettings", "TelegramBotToken"))
                {
                    await context.Database.ExecuteSqlRawAsync(@"ALTER TABLE ""SchoolSettings"" ADD COLUMN ""TelegramBotToken"" TEXT NULL;");
                }
                if (!await HasSqliteColumnAsync("SchoolSettings", "TelegramChatId"))
                {
                    await context.Database.ExecuteSqlRawAsync(@"ALTER TABLE ""SchoolSettings"" ADD COLUMN ""TelegramChatId"" TEXT NULL;");
                }
                if (!await HasSqliteColumnAsync("SchoolSettings", "TelegramNotifyAuth"))
                {
                    await context.Database.ExecuteSqlRawAsync(@"ALTER TABLE ""SchoolSettings"" ADD COLUMN ""TelegramNotifyAuth"" INTEGER NOT NULL DEFAULT 1;");
                }
                if (!await HasSqliteColumnAsync("SchoolSettings", "TelegramNotifySubmissions"))
                {
                    await context.Database.ExecuteSqlRawAsync(@"ALTER TABLE ""SchoolSettings"" ADD COLUMN ""TelegramNotifySubmissions"" INTEGER NOT NULL DEFAULT 1;");
                }
                if (!await HasSqliteColumnAsync("SchoolSettings", "TelegramNotifyRecords"))
                {
                    await context.Database.ExecuteSqlRawAsync(@"ALTER TABLE ""SchoolSettings"" ADD COLUMN ""TelegramNotifyRecords"" INTEGER NOT NULL DEFAULT 1;");
                }
                if (!await HasSqliteColumnAsync("SchoolSettings", "AdminTwoFactorEnabled"))
                {
                    await context.Database.ExecuteSqlRawAsync(@"ALTER TABLE ""SchoolSettings"" ADD COLUMN ""AdminTwoFactorEnabled"" INTEGER NOT NULL DEFAULT 0;");
                }
                if (!await HasSqliteColumnAsync("SchoolSettings", "AdminNotificationEmail"))
                {
                    await context.Database.ExecuteSqlRawAsync(@"ALTER TABLE ""SchoolSettings"" ADD COLUMN ""AdminNotificationEmail"" TEXT NULL;");
                }
                if (!await HasSqliteColumnAsync("SchoolSettings", "EmailWebhookUrl"))
                {
                    await context.Database.ExecuteSqlRawAsync(@"ALTER TABLE ""SchoolSettings"" ADD COLUMN ""EmailWebhookUrl"" TEXT NULL;");
                }
                if (!await HasSqliteColumnAsync("SchoolSettings", "EmailWebhookSecret"))
                {
                    await context.Database.ExecuteSqlRawAsync(@"ALTER TABLE ""SchoolSettings"" ADD COLUMN ""EmailWebhookSecret"" TEXT NULL;");
                }
            }
            finally
            {
                if (shouldClose) await conn.CloseAsync();
            }
        }

        logger.LogInformation("Seeding initial data...");
        await DbInitializer.SeedAsync(context, passwordHasher);

        var allAdmissions = await context.Students
            .Select(s => new { s.Id, s.AdmissionNumber })
            .ToListAsync();
        var usedAdmissionCodes = new HashSet<string>(
            allAdmissions.Select(s => s.AdmissionNumber),
            StringComparer.OrdinalIgnoreCase
        );
        var prefixedStudents = await context.Students
            .Where(s => s.AdmissionNumber.StartsWith("SEC-"))
            .ToListAsync();
        var normalizedAdmissionsCount = 0;
        foreach (var student in prefixedStudents)
        {
            var match = System.Text.RegularExpressions.Regex.Match(
                student.AdmissionNumber,
                @"^SEC-\d{4}-(.+)$",
                System.Text.RegularExpressions.RegexOptions.IgnoreCase
            );
            if (!match.Success) continue;
            var cleanCode = match.Groups[1].Value.Trim();
            if (string.IsNullOrWhiteSpace(cleanCode) || usedAdmissionCodes.Contains(cleanCode)) continue;
            usedAdmissionCodes.Remove(student.AdmissionNumber);
            usedAdmissionCodes.Add(cleanCode);
            student.AdmissionNumber = cleanCode;
            normalizedAdmissionsCount++;
        }
        if (normalizedAdmissionsCount > 0)
        {
            await context.SaveChangesAsync();
            logger.LogInformation("Normalized {Count} student admission numbers (removed SEC-YYYY- prefix).", normalizedAdmissionsCount);
        }

        var rebalancedSlots = await School.Application.Services.MoeysTimetableBuilder.RebalanceOverloadedTeachersIfNeededAsync(context);
        if (rebalancedSlots > 0)
        {
            logger.LogInformation("Rebalanced {Count} timetable slots to enforce the 18-hour MoEYS weekly teaching limit.", rebalancedSlots);
        }

        if (!app.Environment.IsEnvironment("Testing"))
        {
            static string? FirstNonEmpty(params string?[] values)
                => values.FirstOrDefault(v => !string.IsNullOrWhiteSpace(v))?.Trim();

            var configuredAdminEmail = (FirstNonEmpty(
                builder.Configuration["Email:AdminEmail"],
                builder.Configuration["Email__AdminEmail"],
                builder.Configuration["EMAIL_ADMIN_EMAIL"]) ?? "sopheapsocheat4@gmail.com").ToLowerInvariant();
            var configuredAdminPassword = FirstNonEmpty(
                builder.Configuration["Admin:InitialPassword"],
                builder.Configuration["Admin__InitialPassword"]) ?? "18012006";

            var adminUser = await context.Users
                .Where(u => u.Role == School.Domain.Enums.UserRoleType.SuperAdmin && u.IsActive)
                .OrderBy(u => u.Username == "admin" ? 0 : 1)
                .ThenBy(u => u.Id)
                .FirstOrDefaultAsync();
            var adminUpdated = false;

            if (adminUser != null)
            {
                if (passwordHasher.VerifyPassword("Admin@123", adminUser.PasswordHash) ||
                    passwordHasher.VerifyPassword("0973262369", adminUser.PasswordHash))
                {
                    adminUser.PasswordHash = passwordHasher.HashPassword(configuredAdminPassword);
                    adminUser.AccessFailedCount = 0;
                    adminUser.LockoutEndUtc = null;
                    adminUpdated = true;
                }

                var emailTakenByOther = await context.Users
                    .AnyAsync(u => u.Id != adminUser.Id && u.Email.ToLower() == configuredAdminEmail);
                if (!emailTakenByOther && !string.Equals(adminUser.Email, configuredAdminEmail, StringComparison.OrdinalIgnoreCase))
                {
                    adminUser.Email = configuredAdminEmail;
                    adminUpdated = true;
                }
            }

            var schoolSetting = await context.SchoolSettings.FirstOrDefaultAsync();
            if (schoolSetting == null)
            {
                schoolSetting = new School.Domain.Entities.SchoolSetting
                {
                    AdminNotificationEmail = configuredAdminEmail
                };
                context.SchoolSettings.Add(schoolSetting);
                adminUpdated = true;
            }
            else if (string.IsNullOrWhiteSpace(schoolSetting.AdminNotificationEmail) ||
                     string.Equals(schoolSetting.AdminNotificationEmail.Trim(), "admin@school.gov.kh", StringComparison.OrdinalIgnoreCase))
            {
                schoolSetting.AdminNotificationEmail = configuredAdminEmail;
                adminUpdated = true;
            }

            if (adminUpdated)
            {
                await context.SaveChangesAsync();
                logger.LogInformation("Updated SuperAdmin login Gmail/credentials configuration (AdminNotificationEmail={Email}).", schoolSetting.AdminNotificationEmail);
            }
        }

        logger.LogInformation("Database initialized and seeded successfully.");
    }
    catch (Exception ex)
    {
        logger.LogError(ex, "Database initialization error: {Message}", ex.Message);
    }
}

app.Run();

static bool CanConnectToMySql(string connectionString)
{
    try
    {
        using var conn = new MySqlConnector.MySqlConnection(connectionString);
        conn.Open();
        return true;
    }
    catch
    {
        return false;
    }
}

// For integration testing WebApplicationFactory reference
public partial class Program { }
