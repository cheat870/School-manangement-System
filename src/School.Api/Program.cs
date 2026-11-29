using System.Text;
using Microsoft.AspNetCore.Authentication.JwtBearer;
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

// 2. Database Configuration
var defaultConn = builder.Configuration.GetConnectionString("DefaultConnection") 
    ?? "Server=localhost;Port=3306;Database=SchoolManagementSystem;User=root;Password=root;CharSet=utf8mb4;";
var sqliteConn = builder.Configuration.GetConnectionString("SqliteConnection") 
    ?? "Data Source=school_dev.db";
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
        });
    }
    else
    {
        options.UseSqlite(sqliteConn);
    }
});

builder.Services.AddScoped<IApplicationDbContext>(sp => sp.GetRequiredService<ApplicationDbContext>());

// 3. Security and Core Services
builder.Services.AddScoped<IPasswordHasher, PasswordHasher>();
builder.Services.AddScoped<ITokenService, TokenService>();
builder.Services.AddScoped<ICurrentUserService, CurrentUserService>();
builder.Services.AddScoped<IAuditService, AuditService>();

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
builder.Services.AddCors(options =>
{
    options.AddPolicy("CorsPolicy", policy =>
    {
        policy.WithOrigins(
                  "http://localhost:3000", "http://127.0.0.1:3000",
                  "http://localhost:3001", "http://127.0.0.1:3001"
              )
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
app.UseMiddleware<ExceptionHandlingMiddleware>();

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI(c =>
    {
        c.SwaggerEndpoint("/swagger/v1/swagger.json", "School Management System API v1");
        c.RoutePrefix = "swagger";
    });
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
        logger.LogInformation("Ensuring database is created and up to date...");
        await context.Database.EnsureCreatedAsync();
        logger.LogInformation("Seeding initial data...");
        await DbInitializer.SeedAsync(context, passwordHasher);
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
