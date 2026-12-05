using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using School.Application.Common;
using School.Application.DTOs;
using Xunit;

namespace School.IntegrationTests;

public class SchoolTestWebApplicationFactory : WebApplicationFactory<Program>
{
    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Testing");
    }
}

public class AuthAndEndpointIntegrationTests : IClassFixture<SchoolTestWebApplicationFactory>
{
    private readonly WebApplicationFactory<Program> _factory;
    private readonly HttpClient _client;

    public AuthAndEndpointIntegrationTests(SchoolTestWebApplicationFactory factory)
    {
        _factory = factory;
        _client = _factory.CreateClient();
    }

    [Fact]
    public async Task GetHealth_AnonymousUser_ReturnsSuccess()
    {
        var response = await _client.GetAsync("/api/v1/settings/health");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var content = await response.Content.ReadFromJsonAsync<ApiResponse<object>>();
        Assert.NotNull(content);
        Assert.True(content.Success);
    }

    [Fact]
    public async Task GetStudents_Unauthenticated_ReturnsUnauthorized()
    {
        var response = await _client.GetAsync("/api/v1/students");
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Login_ValidAdminCredentials_ReturnsTokenAndUserData()
    {
        var loginDto = new LoginRequestDto
        {
            Username = "admin",
            Password = "Admin@123"
        };

        var response = await _client.PostAsJsonAsync("/api/v1/auth/login", loginDto);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var result = await response.Content.ReadFromJsonAsync<ApiResponse<LoginResponseDto>>();
        Assert.NotNull(result);
        Assert.True(result.Success);
        Assert.NotNull(result.Data);
        Assert.False(string.IsNullOrWhiteSpace(result.Data.AccessToken));
        Assert.Equal("admin", result.Data.User.Username);
    }

    [Fact]
    public async Task Login_InvalidPassword_ReturnsBadRequest()
    {
        var loginDto = new LoginRequestDto
        {
            Username = "admin",
            Password = "WrongPassword999!"
        };

        var response = await _client.PostAsJsonAsync("/api/v1/auth/login", loginDto);
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);

        var result = await response.Content.ReadFromJsonAsync<ApiResponse<LoginResponseDto>>();
        Assert.NotNull(result);
        Assert.False(result.Success);
        Assert.Equal("INVALID_CREDENTIALS", result.Error?.Code);
    }

    [Fact]
    public async Task BulkPromoteStudents_PromoteRepeatGraduate_UpdatesStatusesCorrectly()
    {
        var loginResp = await _client.PostAsJsonAsync("/api/v1/auth/login", new LoginRequestDto
        {
            Username = "admin",
            Password = "Admin@123"
        });
        Assert.Equal(HttpStatusCode.OK, loginResp.StatusCode);
        var loginBody = await loginResp.Content.ReadFromJsonAsync<ApiResponse<LoginResponseDto>>();
        Assert.NotNull(loginBody?.Data?.AccessToken);
        _client.DefaultRequestHeaders.Authorization =
            new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", loginBody.Data.AccessToken);

        long srcClassId = 0;
        long dstClassId = 0;
        var createdStudentIds = new List<long>();

        try
        {
            var srcClassResp = await _client.PostAsJsonAsync("/api/v1/academics/classes", new CreateSchoolClassDto
            {
                Name = $"PROMO-SRC-{Guid.NewGuid():N}".Substring(0, 14),
                GradeLevel = "ថ្នាក់ទី១០ (Test)",
                AcademicYearId = 0,
                Capacity = 40
            });
            srcClassResp.EnsureSuccessStatusCode();
            srcClassId = (await srcClassResp.Content.ReadFromJsonAsync<ApiResponse<SchoolClassDto>>())!.Data!.Id;

            var dstClassResp = await _client.PostAsJsonAsync("/api/v1/academics/classes", new CreateSchoolClassDto
            {
                Name = $"PROMO-DST-{Guid.NewGuid():N}".Substring(0, 14),
                GradeLevel = "ថ្នាក់ទី១១ (Test)",
                AcademicYearId = 0,
                Capacity = 40
            });
            dstClassResp.EnsureSuccessStatusCode();
            dstClassId = (await dstClassResp.Content.ReadFromJsonAsync<ApiResponse<SchoolClassDto>>())!.Data!.Id;

            async Task<long> CreateTestStudentAsync(string name)
            {
                var stResp = await _client.PostAsJsonAsync("/api/v1/students", new CreateStudentDto
                {
                    KhmerName = name,
                    ClassId = srcClassId
                });
                stResp.EnsureSuccessStatusCode();
                var stId = (await stResp.Content.ReadFromJsonAsync<ApiResponse<StudentDto>>())!.Data!.Id;
                createdStudentIds.Add(stId);
                return stId;
            }

            var promoId = await CreateTestStudentAsync("សិស្សឡើងថ្នាក់");
            var repeatId = await CreateTestStudentAsync("សិស្សត្រួតថ្នាក់");
            var gradId = await CreateTestStudentAsync("សិស្សបញ្ចប់ការសិក្សា");

            var bulkResp = await _client.PostAsJsonAsync("/api/v1/academics/promotions/bulk", new BulkPromoteRequestDto
            {
                SourceClassId = srcClassId,
                Students = new List<PromoteStudentItemDto>
                {
                    new() { StudentId = promoId, Action = "Promote", TargetClassId = dstClassId },
                    new() { StudentId = repeatId, Action = "Repeat", TargetClassId = srcClassId },
                    new() { StudentId = gradId, Action = "Graduate" }
                }
            });
            Assert.Equal(HttpStatusCode.OK, bulkResp.StatusCode);

            var promoResult = await bulkResp.Content.ReadFromJsonAsync<ApiResponse<BulkPromoteResultDto>>();
            Assert.NotNull(promoResult?.Data);
            Assert.True(promoResult.Success);
            Assert.Equal(1, promoResult.Data.PromotedCount);
            Assert.Equal(1, promoResult.Data.RepeatedCount);
            Assert.Equal(1, promoResult.Data.GraduatedCount);

            var promotedStudent = (await (await _client.GetAsync($"/api/v1/students/{promoId}"))
                .Content.ReadFromJsonAsync<ApiResponse<StudentDto>>())!.Data!;
            Assert.Equal(dstClassId, promotedStudent.CurrentClassId);

            var repeatedStudent = (await (await _client.GetAsync($"/api/v1/students/{repeatId}"))
                .Content.ReadFromJsonAsync<ApiResponse<StudentDto>>())!.Data!;
            Assert.Equal(srcClassId, repeatedStudent.CurrentClassId);

            var graduatedStudent = (await (await _client.GetAsync($"/api/v1/students/{gradId}"))
                .Content.ReadFromJsonAsync<ApiResponse<StudentDto>>())!.Data!;
            Assert.Equal("Graduated", graduatedStudent.StatusName);
            Assert.Null(graduatedStudent.CurrentClassId);
        }
        finally
        {
            foreach (var stId in createdStudentIds)
            {
                await _client.DeleteAsync($"/api/v1/students/{stId}");
            }
            if (dstClassId > 0) await _client.DeleteAsync($"/api/v1/academics/classes/{dstClassId}");
            if (srcClassId > 0) await _client.DeleteAsync($"/api/v1/academics/classes/{srcClassId}");
        }
    }

    [Fact]
    public async Task BulkCreateStudents_CreatesMultipleStudentsAndSkipsInvalidRows()
    {
        var loginResp = await _client.PostAsJsonAsync("/api/v1/auth/login", new LoginRequestDto
        {
            Username = "admin",
            Password = "Admin@123"
        });
        Assert.Equal(HttpStatusCode.OK, loginResp.StatusCode);
        var loginBody = await loginResp.Content.ReadFromJsonAsync<ApiResponse<LoginResponseDto>>();
        Assert.NotNull(loginBody?.Data?.AccessToken);
        _client.DefaultRequestHeaders.Authorization =
            new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", loginBody.Data.AccessToken);

        var createdIds = new List<long>();
        var tag = Guid.NewGuid().ToString("N")[..8];
        try
        {
            var resp = await _client.PostAsJsonAsync("/api/v1/students/bulk", new BulkStudentImportRequestDto
            {
                Students = new List<BulkStudentImportItemDto>
                {
                    new()
                    {
                        AdmissionNumber = $"XLS-{tag}-1",
                        KhmerName = $"សិស្ស Excel ទី១ {tag}",
                        EnglishName = "Excel Student One",
                        Gender = School.Domain.Enums.Gender.Female,
                        Phone = "012345678"
                    },
                    new()
                    {
                        KhmerName = "" // missing name should skip cleanly
                    }
                }
            });
            Assert.Equal(HttpStatusCode.OK, resp.StatusCode);
            var body = await resp.Content.ReadFromJsonAsync<ApiResponse<BulkStudentImportResultDto>>();
            Assert.NotNull(body?.Data);
            Assert.True(body.Success);
            Assert.Equal(1, body.Data.CreatedCount);
            Assert.Equal(1, body.Data.SkippedCount);

            var searchResp = await _client.GetAsync($"/api/v1/students?search=XLS-{tag}-1");
            var paged = await searchResp.Content.ReadFromJsonAsync<ApiResponse<PagedResult<StudentDto>>>();
            Assert.NotNull(paged?.Data);
            Assert.Single(paged.Data.Items);
            createdIds.Add(paged.Data.Items[0].Id);
        }
        finally
        {
            foreach (var id in createdIds)
            {
                await _client.DeleteAsync($"/api/v1/students/{id}");
            }
        }
    }

    [Fact]
    public async Task TeacherPhotoAndTimetable_UploadsPhotoAndReturnsTeacherScheduleWithPhoto()
    {
        using var client = _factory.CreateClient();
        var loginResp = await client.PostAsJsonAsync("/api/v1/auth/login", new LoginRequestDto
        {
            Username = "admin",
            Password = "Admin@123"
        });
        Assert.Equal(HttpStatusCode.OK, loginResp.StatusCode);
        var loginBody = await loginResp.Content.ReadFromJsonAsync<ApiResponse<LoginResponseDto>>();
        Assert.NotNull(loginBody?.Data?.AccessToken);
        client.DefaultRequestHeaders.Authorization =
            new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", loginBody.Data.AccessToken);

        long teacherId = 0;
        long classId = 0;
        long slotId = 0;
        var tag = Guid.NewGuid().ToString("N")[..6];

        try
        {
            var tchResp = await client.PostAsJsonAsync("/api/v1/teachers", new CreateTeacherDto
            {
                EmployeeNumber = $"TCH-TEST-{tag}",
                KhmerName = $"លោកគ្រូ សាកល្បង {tag}",
                EnglishName = "Test Teacher",
                Email = $"teacher.{tag}@school.local",
                Specialization = "Mathematics"
            });
            tchResp.EnsureSuccessStatusCode();
            var tchBody = await tchResp.Content.ReadFromJsonAsync<ApiResponse<TeacherDto>>();
            Assert.NotNull(tchBody?.Data);
            teacherId = tchBody.Data.Id;

            const string samplePhoto = "data:image/jpeg;base64,/9j/4AAQSkZJRg==";
            var photoResp = await client.PostAsJsonAsync($"/api/v1/teachers/{teacherId}/photo", new PhotoUploadDto
            {
                PhotoUrl = samplePhoto
            });
            Assert.Equal(HttpStatusCode.OK, photoResp.StatusCode);
            var photoBody = await photoResp.Content.ReadFromJsonAsync<ApiResponse<TeacherDto>>();
            Assert.Equal(samplePhoto, photoBody?.Data?.PhotoUrl);

            var clsResp = await client.PostAsJsonAsync("/api/v1/academics/classes", new CreateSchoolClassDto
            {
                Name = $"CLS-TCH-{tag}",
                GradeLevel = "ថ្នាក់ទី១២ (Test)",
                Capacity = 40
            });
            clsResp.EnsureSuccessStatusCode();
            classId = (await clsResp.Content.ReadFromJsonAsync<ApiResponse<SchoolClassDto>>())!.Data!.Id;

            var subjectsResp = await client.GetAsync("/api/v1/academics/subjects");
            subjectsResp.EnsureSuccessStatusCode();
            var subjects = (await subjectsResp.Content.ReadFromJsonAsync<ApiResponse<List<SubjectDto>>>())!.Data!;
            Assert.NotEmpty(subjects);

            var slotResp = await client.PostAsJsonAsync("/api/v1/academics/timetable", new CreateTimetableDto
            {
                ClassId = classId,
                SubjectId = subjects[0].Id,
                TeacherId = teacherId,
                DayOfWeek = DayOfWeek.Monday,
                StartTime = "07:00",
                EndTime = "07:50",
                Room = "A-201"
            });
            slotResp.EnsureSuccessStatusCode();
            slotId = (await slotResp.Content.ReadFromJsonAsync<ApiResponse<TimetableDto>>())!.Data!.Id;

            var tchTtResp = await client.GetAsync($"/api/v1/academics/teachers/{teacherId}/timetable");
            Assert.Equal(HttpStatusCode.OK, tchTtResp.StatusCode);
            var tchTtBody = await tchTtResp.Content.ReadFromJsonAsync<ApiResponse<List<TimetableDto>>>();
            Assert.NotNull(tchTtBody?.Data);
            var slot = Assert.Single(tchTtBody.Data);
            Assert.Equal($"CLS-TCH-{tag}", slot.ClassName);
            Assert.Equal("07:00", slot.StartTime);
            Assert.Equal(samplePhoto, slot.TeacherPhotoUrl);
            Assert.Equal(subjects[0].Code, slot.SubjectCode);

            var tchDetailResp = await client.GetAsync($"/api/v1/teachers/{teacherId}");
            Assert.Equal(HttpStatusCode.OK, tchDetailResp.StatusCode);
            var tchDetail = (await tchDetailResp.Content.ReadFromJsonAsync<ApiResponse<TeacherDto>>())!.Data!;
            Assert.Equal(1, tchDetail.ActiveWorkloadHours);
            Assert.Equal(18, tchDetail.StandardWorkloadHours);
            Assert.Equal(0, tchDetail.OvertimeHours);
        }
        finally
        {
            if (slotId > 0) await client.DeleteAsync($"/api/v1/academics/timetable/{slotId}");
            if (classId > 0) await client.DeleteAsync($"/api/v1/academics/classes/{classId}");
            if (teacherId > 0) await client.DeleteAsync($"/api/v1/teachers/{teacherId}");
        }
    }

    [Fact]
    public async Task HomeroomTeacher_GetStudents_ReturnsOnlyAssignedHomeroomClassStudents()
    {
        using var adminClient = _factory.CreateClient();
        var adminLogin = await adminClient.PostAsJsonAsync("/api/v1/auth/login", new LoginRequestDto
        {
            Username = "admin",
            Password = "Admin@123"
        });
        adminLogin.EnsureSuccessStatusCode();
        var adminToken = (await adminLogin.Content.ReadFromJsonAsync<ApiResponse<LoginResponseDto>>())!.Data!.AccessToken;
        adminClient.DefaultRequestHeaders.Authorization =
            new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", adminToken);

        var tag = Guid.NewGuid().ToString("N")[..6];
        long teacherId = 0;
        long hrClassId = 0;
        long otherClassId = 0;
        long hrStudentId = 0;
        long otherStudentId = 0;

        try
        {
            var tchResp = await adminClient.PostAsJsonAsync("/api/v1/teachers", new CreateTeacherDto
            {
                EmployeeNumber = $"HR-TCH-{tag}",
                KhmerName = $"គ្រូបន្ទុក {tag}",
                EnglishName = $"Homeroom {tag}",
                Email = $"hr.{tag}@school.local",
                Password = $"HrPass@{tag}"
            });
            tchResp.EnsureSuccessStatusCode();
            teacherId = (await tchResp.Content.ReadFromJsonAsync<ApiResponse<TeacherDto>>())!.Data!.Id;

            var hrClsResp = await adminClient.PostAsJsonAsync("/api/v1/academics/classes", new CreateSchoolClassDto
            {
                Name = $"HR-CLS-{tag}",
                GradeLevel = "ថ្នាក់ទី១០ (HR)",
                Capacity = 40,
                HomeroomTeacherId = teacherId
            });
            hrClsResp.EnsureSuccessStatusCode();
            hrClassId = (await hrClsResp.Content.ReadFromJsonAsync<ApiResponse<SchoolClassDto>>())!.Data!.Id;

            var otherClsResp = await adminClient.PostAsJsonAsync("/api/v1/academics/classes", new CreateSchoolClassDto
            {
                Name = $"OTH-CLS-{tag}",
                GradeLevel = "ថ្នាក់ទី១១ (Other)",
                Capacity = 40
            });
            otherClsResp.EnsureSuccessStatusCode();
            otherClassId = (await otherClsResp.Content.ReadFromJsonAsync<ApiResponse<SchoolClassDto>>())!.Data!.Id;

            var s1Resp = await adminClient.PostAsJsonAsync("/api/v1/students", new CreateStudentDto
            {
                KhmerName = $"សិស្សថ្នាក់បន្ទុក {tag}",
                ClassId = hrClassId
            });
            s1Resp.EnsureSuccessStatusCode();
            hrStudentId = (await s1Resp.Content.ReadFromJsonAsync<ApiResponse<StudentDto>>())!.Data!.Id;

            var s2Resp = await adminClient.PostAsJsonAsync("/api/v1/students", new CreateStudentDto
            {
                KhmerName = $"សិស្សថ្នាក់ផ្សេង {tag}",
                ClassId = otherClassId
            });
            s2Resp.EnsureSuccessStatusCode();
            otherStudentId = (await s2Resp.Content.ReadFromJsonAsync<ApiResponse<StudentDto>>())!.Data!.Id;

            // Log in as the Homeroom Teacher
            using var teacherClient = _factory.CreateClient();
            var tchLogin = await teacherClient.PostAsJsonAsync("/api/v1/auth/login", new LoginRequestDto
            {
                Username = $"hr.{tag}@school.local",
                Password = $"HrPass@{tag}"
            });
            tchLogin.EnsureSuccessStatusCode();
            var tchToken = (await tchLogin.Content.ReadFromJsonAsync<ApiResponse<LoginResponseDto>>())!.Data!.AccessToken;
            teacherClient.DefaultRequestHeaders.Authorization =
                new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", tchToken);

            var listResp = await teacherClient.GetAsync("/api/v1/students");
            Assert.Equal(HttpStatusCode.OK, listResp.StatusCode);
            var paged = await listResp.Content.ReadFromJsonAsync<ApiResponse<PagedResult<StudentDto>>>();
            Assert.NotNull(paged?.Data);
            var singleStudent = Assert.Single(paged.Data.Items);
            Assert.Equal(hrStudentId, singleStudent.Id);

            // Attempting to read a student outside their homeroom class returns 403 Forbidden
            var forbiddenResp = await teacherClient.GetAsync($"/api/v1/students/{otherStudentId}");
            Assert.Equal(HttpStatusCode.Forbidden, forbiddenResp.StatusCode);
        }
        finally
        {
            if (hrStudentId > 0) await adminClient.DeleteAsync($"/api/v1/students/{hrStudentId}");
            if (otherStudentId > 0) await adminClient.DeleteAsync($"/api/v1/students/{otherStudentId}");
            if (hrClassId > 0) await adminClient.DeleteAsync($"/api/v1/academics/classes/{hrClassId}");
            if (otherClassId > 0) await adminClient.DeleteAsync($"/api/v1/academics/classes/{otherClassId}");
            if (teacherId > 0) await adminClient.DeleteAsync($"/api/v1/teachers/{teacherId}");
        }
    }

    [Fact]
    public async Task TeacherPasswordResetAndChangePassword_EndToEndWorksCorrectly()
    {
        using var adminClient = _factory.CreateClient();
        var adminLogin = await adminClient.PostAsJsonAsync("/api/v1/auth/login", new LoginRequestDto
        {
            Username = "admin",
            Password = "Admin@123"
        });
        adminLogin.EnsureSuccessStatusCode();
        var adminToken = (await adminLogin.Content.ReadFromJsonAsync<ApiResponse<LoginResponseDto>>())!.Data!.AccessToken;
        adminClient.DefaultRequestHeaders.Authorization =
            new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", adminToken);

        var tag = Guid.NewGuid().ToString("N")[..6];
        var teacherEmail = $"pwdreset.{tag}@school.local";
        long teacherId = 0;

        try
        {
            var tchResp = await adminClient.PostAsJsonAsync("/api/v1/teachers", new CreateTeacherDto
            {
                EmployeeNumber = $"PWD-{tag}",
                KhmerName = $"លោកគ្រូ ភ្លេចលេខសម្ងាត់ {tag}",
                EnglishName = $"PwdReset {tag}",
                Email = teacherEmail,
                Password = $"OldPass@{tag}"
            });
            tchResp.EnsureSuccessStatusCode();
            teacherId = (await tchResp.Content.ReadFromJsonAsync<ApiResponse<TeacherDto>>())!.Data!.Id;

            // 1. Anonymous teacher submits forgot-password request
            using var anonClient = _factory.CreateClient();
            var forgotResp = await anonClient.PostAsJsonAsync("/api/v1/auth/forgot-password-request", new ForgotPasswordRequestDto
            {
                Identifier = teacherEmail,
                Note = "Please send new password via Telegram"
            });
            Assert.Equal(HttpStatusCode.OK, forgotResp.StatusCode);

            // 2. Admin sees the pending reset notification
            var reqListResp = await adminClient.GetAsync("/api/v1/teachers/password-reset-requests");
            Assert.Equal(HttpStatusCode.OK, reqListResp.StatusCode);
            var reqListBody = await reqListResp.Content.ReadFromJsonAsync<ApiResponse<List<PasswordResetNotificationDto>>>();
            Assert.NotNull(reqListBody?.Data);
            Assert.Contains(reqListBody.Data, r => r.TeacherId == teacherId && !r.IsRead);

            // 3. Admin triggers quick reset -> receives generated temporary password & notification clears
            var resetResp = await adminClient.PostAsJsonAsync($"/api/v1/teachers/{teacherId}/reset-password", new AdminResetTeacherPasswordDto());
            Assert.Equal(HttpStatusCode.OK, resetResp.StatusCode);
            var resetBody = await resetResp.Content.ReadFromJsonAsync<ApiResponse<ResetTeacherPasswordResultDto>>();
            Assert.NotNull(resetBody?.Data);
            Assert.False(string.IsNullOrWhiteSpace(resetBody.Data.TemporaryPassword));

            var reqListAfter = await (await adminClient.GetAsync("/api/v1/teachers/password-reset-requests"))
                .Content.ReadFromJsonAsync<ApiResponse<List<PasswordResetNotificationDto>>>();
            Assert.DoesNotContain(reqListAfter!.Data!, r => r.TeacherId == teacherId);

            // 4. Teacher logs in using temporary password and updates to custom password
            using var teacherClient = _factory.CreateClient();
            var tempLoginResp = await teacherClient.PostAsJsonAsync("/api/v1/auth/login", new LoginRequestDto
            {
                Username = teacherEmail,
                Password = resetBody.Data.TemporaryPassword
            });
            Assert.Equal(HttpStatusCode.OK, tempLoginResp.StatusCode);
            var tempLoginBody = await tempLoginResp.Content.ReadFromJsonAsync<ApiResponse<LoginResponseDto>>();
            teacherClient.DefaultRequestHeaders.Authorization =
                new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", tempLoginBody!.Data!.AccessToken);

            var customPassword = $"CustomNew@{tag}";
            var changeResp = await teacherClient.PostAsJsonAsync("/api/v1/auth/change-password", new ChangePasswordDto
            {
                CurrentPassword = resetBody.Data.TemporaryPassword,
                NewPassword = customPassword
            });
            Assert.Equal(HttpStatusCode.OK, changeResp.StatusCode);

            // 5. Verify teacher can log in with the new custom password and only view own timetable
            var finalLoginResp = await anonClient.PostAsJsonAsync("/api/v1/auth/login", new LoginRequestDto
            {
                Username = teacherEmail,
                Password = customPassword
            });
            Assert.Equal(HttpStatusCode.OK, finalLoginResp.StatusCode);

            var ownTtResp = await teacherClient.GetAsync($"/api/v1/academics/teachers/{teacherId}/timetable");
            Assert.Equal(HttpStatusCode.OK, ownTtResp.StatusCode);

            var otherTtResp = await teacherClient.GetAsync($"/api/v1/academics/teachers/{teacherId + 999}/timetable");
            Assert.Equal(HttpStatusCode.Forbidden, otherTtResp.StatusCode);
        }
        finally
        {
            if (teacherId > 0) await adminClient.DeleteAsync($"/api/v1/teachers/{teacherId}");
        }
    }

    [Fact]
    public async Task CreateTimetableSlot_Exceeding18HoursPerWeek_ReturnsTeacherOverloadError()
    {
        using var adminClient = _factory.CreateClient();
        var adminLogin = await adminClient.PostAsJsonAsync("/api/v1/auth/login", new LoginRequestDto
        {
            Username = "admin",
            Password = "Admin@123"
        });
        adminLogin.EnsureSuccessStatusCode();
        var adminToken = (await adminLogin.Content.ReadFromJsonAsync<ApiResponse<LoginResponseDto>>())!.Data!.AccessToken;
        adminClient.DefaultRequestHeaders.Authorization =
            new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", adminToken);

        var tag = Guid.NewGuid().ToString("N")[..6];
        long teacherId = 0;
        long classId = 0;
        var slotIds = new List<long>();

        try
        {
            var tchResp = await adminClient.PostAsJsonAsync("/api/v1/teachers", new CreateTeacherDto
            {
                EmployeeNumber = $"LIM-{tag}",
                KhmerName = $"គ្រូកម្រិត ១៨ម៉ោង {tag}",
                Email = $"lim18.{tag}@school.local"
            });
            tchResp.EnsureSuccessStatusCode();
            teacherId = (await tchResp.Content.ReadFromJsonAsync<ApiResponse<TeacherDto>>())!.Data!.Id;

            var clsResp = await adminClient.PostAsJsonAsync("/api/v1/academics/classes", new CreateSchoolClassDto
            {
                Name = $"LIM-CLS-{tag}",
                GradeLevel = "ថ្នាក់ទី១២ (Test)",
                Capacity = 40
            });
            clsResp.EnsureSuccessStatusCode();
            classId = (await clsResp.Content.ReadFromJsonAsync<ApiResponse<SchoolClassDto>>())!.Data!.Id;

            var subjects = (await (await adminClient.GetAsync("/api/v1/academics/subjects"))
                .Content.ReadFromJsonAsync<ApiResponse<List<SubjectDto>>>())!.Data!;

            var days = new[] { DayOfWeek.Monday, DayOfWeek.Tuesday, DayOfWeek.Wednesday, DayOfWeek.Thursday, DayOfWeek.Friday, DayOfWeek.Saturday };
            var bells = new[] { ("07:00", "07:50"), ("08:00", "08:50"), ("09:05", "09:55"), ("10:05", "10:55") };

            var combos = (from d in days from b in bells select (d, b)).ToList();

            for (int i = 0; i < 18; i++)
            {
                var (d, b) = combos[i];
                var res = await adminClient.PostAsJsonAsync("/api/v1/academics/timetable", new CreateTimetableDto
                {
                    ClassId = classId,
                    SubjectId = subjects[0].Id,
                    TeacherId = teacherId,
                    DayOfWeek = d,
                    StartTime = b.Item1,
                    EndTime = b.Item2
                });
                Assert.Equal(HttpStatusCode.OK, res.StatusCode);
                slotIds.Add((await res.Content.ReadFromJsonAsync<ApiResponse<TimetableDto>>())!.Data!.Id);
            }

            // 19th slot for the same teacher must be rejected with TEACHER_OVERLOAD
            var (extraDay, extraBell) = combos[18];
            var extraRes = await adminClient.PostAsJsonAsync("/api/v1/academics/timetable", new CreateTimetableDto
            {
                ClassId = classId,
                SubjectId = subjects[0].Id,
                TeacherId = teacherId,
                DayOfWeek = extraDay,
                StartTime = extraBell.Item1,
                EndTime = extraBell.Item2
            });
            Assert.Equal(HttpStatusCode.BadRequest, extraRes.StatusCode);
            var errBody = await extraRes.Content.ReadFromJsonAsync<ApiResponse<TimetableDto>>();
            Assert.False(errBody!.Success);
            Assert.Equal("TEACHER_OVERLOAD", errBody.Error?.Code);
        }
        finally
        {
            foreach (var sid in slotIds) await adminClient.DeleteAsync($"/api/v1/academics/timetable/{sid}");
            if (classId > 0) await adminClient.DeleteAsync($"/api/v1/academics/classes/{classId}");
            if (teacherId > 0) await adminClient.DeleteAsync($"/api/v1/teachers/{teacherId}");
        }
    }

    [Fact]
    public async Task CreateTimetableSlot_AssigningSecondSubjectToTeacher_ReturnsMultiSubjectError()
    {
        using var adminClient = _factory.CreateClient();
        var adminLogin = await adminClient.PostAsJsonAsync("/api/v1/auth/login", new LoginRequestDto
        {
            Username = "admin",
            Password = "Admin@123"
        });
        adminLogin.EnsureSuccessStatusCode();
        var adminToken = (await adminLogin.Content.ReadFromJsonAsync<ApiResponse<LoginResponseDto>>())!.Data!.AccessToken;
        adminClient.DefaultRequestHeaders.Authorization =
            new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", adminToken);

        var tag = Guid.NewGuid().ToString("N")[..6];
        long teacherId = 0;
        long classId = 0;
        long firstSlotId = 0;

        try
        {
            var tchResp = await adminClient.PostAsJsonAsync("/api/v1/teachers", new CreateTeacherDto
            {
                EmployeeNumber = $"ONE-{tag}",
                KhmerName = $"គ្រូមួយមុខ {tag}",
                Email = $"one.{tag}@school.local"
            });
            tchResp.EnsureSuccessStatusCode();
            teacherId = (await tchResp.Content.ReadFromJsonAsync<ApiResponse<TeacherDto>>())!.Data!.Id;

            var clsResp = await adminClient.PostAsJsonAsync("/api/v1/academics/classes", new CreateSchoolClassDto
            {
                Name = $"ONE-CLS-{tag}",
                GradeLevel = "ថ្នាក់ទី១២ (Test)",
                Capacity = 40
            });
            clsResp.EnsureSuccessStatusCode();
            classId = (await clsResp.Content.ReadFromJsonAsync<ApiResponse<SchoolClassDto>>())!.Data!.Id;

            var subjects = (await (await adminClient.GetAsync("/api/v1/academics/subjects"))
                .Content.ReadFromJsonAsync<ApiResponse<List<SubjectDto>>>())!.Data!;
            var mathSub = subjects.First(s => s.Code.StartsWith("MATH"));
            var khmSub = subjects.First(s => s.Code.StartsWith("KHM"));

            var firstRes = await adminClient.PostAsJsonAsync("/api/v1/academics/timetable", new CreateTimetableDto
            {
                ClassId = classId,
                SubjectId = mathSub.Id,
                TeacherId = teacherId,
                DayOfWeek = DayOfWeek.Monday,
                StartTime = "07:00",
                EndTime = "07:50"
            });
            Assert.Equal(HttpStatusCode.OK, firstRes.StatusCode);
            firstSlotId = (await firstRes.Content.ReadFromJsonAsync<ApiResponse<TimetableDto>>())!.Data!.Id;

            var secondRes = await adminClient.PostAsJsonAsync("/api/v1/academics/timetable", new CreateTimetableDto
            {
                ClassId = classId,
                SubjectId = khmSub.Id,
                TeacherId = teacherId,
                DayOfWeek = DayOfWeek.Monday,
                StartTime = "08:00",
                EndTime = "08:50"
            });
            Assert.Equal(HttpStatusCode.BadRequest, secondRes.StatusCode);
            var errBody = await secondRes.Content.ReadFromJsonAsync<ApiResponse<TimetableDto>>();
            Assert.False(errBody!.Success);
            Assert.Equal("TEACHER_MULTI_SUBJECT", errBody.Error?.Code);
        }
        finally
        {
            if (firstSlotId > 0) await adminClient.DeleteAsync($"/api/v1/academics/timetable/{firstSlotId}");
            if (classId > 0) await adminClient.DeleteAsync($"/api/v1/academics/classes/{classId}");
            if (teacherId > 0) await adminClient.DeleteAsync($"/api/v1/teachers/{teacherId}");
        }
    }

    [Fact]
    public async Task DeleteAllStudents_ForbiddenForTeacher_AndDeletesAllStudentsForAdmin()
    {
        using var adminClient = _factory.CreateClient();
        var adminLogin = await adminClient.PostAsJsonAsync("/api/v1/auth/login", new LoginRequestDto
        {
            Username = "admin",
            Password = "Admin@123"
        });
        adminLogin.EnsureSuccessStatusCode();
        var adminToken = (await adminLogin.Content.ReadFromJsonAsync<ApiResponse<LoginResponseDto>>())!.Data!.AccessToken;
        adminClient.DefaultRequestHeaders.Authorization =
            new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", adminToken);

        var tag = Guid.NewGuid().ToString("N")[..6];
        long teacherId = 0;
        long classId = 0;

        try
        {
            var tchResp = await adminClient.PostAsJsonAsync("/api/v1/teachers", new CreateTeacherDto
            {
                EmployeeNumber = $"DEL-{tag}",
                KhmerName = $"គ្រូសាកល្បង {tag}",
                Email = $"del.{tag}@school.local",
                Password = "Password123!"
            });
            tchResp.EnsureSuccessStatusCode();
            teacherId = (await tchResp.Content.ReadFromJsonAsync<ApiResponse<TeacherDto>>())!.Data!.Id;

            using var teacherClient = _factory.CreateClient();
            var tchLogin = await teacherClient.PostAsJsonAsync("/api/v1/auth/login", new LoginRequestDto
            {
                Username = $"del.{tag}@school.local",
                Password = "Password123!"
            });
            tchLogin.EnsureSuccessStatusCode();
            var tchToken = (await tchLogin.Content.ReadFromJsonAsync<ApiResponse<LoginResponseDto>>())!.Data!.AccessToken;
            teacherClient.DefaultRequestHeaders.Authorization =
                new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", tchToken);

            // Non-admin teachers must not be able to delete all students
            var forbiddenRes = await teacherClient.DeleteAsync("/api/v1/students/all");
            Assert.Equal(HttpStatusCode.Forbidden, forbiddenRes.StatusCode);

            var clsResp = await adminClient.PostAsJsonAsync("/api/v1/academics/classes", new CreateSchoolClassDto
            {
                Name = $"DEL-CLS-{tag}",
                GradeLevel = "ថ្នាក់ទី១០ (Test)",
                Capacity = 40
            });
            clsResp.EnsureSuccessStatusCode();
            classId = (await clsResp.Content.ReadFromJsonAsync<ApiResponse<SchoolClassDto>>())!.Data!.Id;

            await adminClient.PostAsJsonAsync("/api/v1/students/bulk", new BulkStudentImportRequestDto
            {
                DefaultClassId = classId,
                Students = new List<BulkStudentImportItemDto>
                {
                    new() { KhmerName = $"សិស្សលុប ១ {tag}", Gender = School.Domain.Enums.Gender.Male },
                    new() { KhmerName = $"សិស្សលុប ២ {tag}", Gender = School.Domain.Enums.Gender.Female }
                }
            });

            var deleteAllRes = await adminClient.DeleteAsync("/api/v1/students/all");
            Assert.Equal(HttpStatusCode.OK, deleteAllRes.StatusCode);
            var delBody = await deleteAllRes.Content.ReadFromJsonAsync<ApiResponse<int>>();
            Assert.NotNull(delBody);
            Assert.True(delBody.Success);
            Assert.True(delBody.Data >= 2);

            var remainingRes = await adminClient.GetAsync("/api/v1/students?pageNumber=1&pageSize=20");
            var remainingBody = await remainingRes.Content.ReadFromJsonAsync<ApiResponse<PagedResult<StudentDto>>>();
            Assert.NotNull(remainingBody?.Data);
            Assert.Empty(remainingBody.Data.Items);
        }
        finally
        {
            await adminClient.DeleteAsync("/api/v1/students/all");
            if (classId > 0) await adminClient.DeleteAsync($"/api/v1/academics/classes/{classId}");
            if (teacherId > 0) await adminClient.DeleteAsync($"/api/v1/teachers/{teacherId}");
        }
    }

    [Fact]
    public async Task GetDashboardStats_ReturnsAllRecentActivitiesBeyondFive()
    {
        using var adminClient = _factory.CreateClient();
        for (int i = 0; i < 6; i++)
        {
            var loginRes = await adminClient.PostAsJsonAsync("/api/v1/auth/login", new LoginRequestDto
            {
                Username = "admin",
                Password = "Admin@123"
            });
            loginRes.EnsureSuccessStatusCode();
            if (i == 5)
            {
                var token = (await loginRes.Content.ReadFromJsonAsync<ApiResponse<LoginResponseDto>>())!.Data!.AccessToken;
                adminClient.DefaultRequestHeaders.Authorization =
                    new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", token);
            }
        }

        var statsRes = await adminClient.GetAsync("/api/v1/dashboard/stats");
        Assert.Equal(HttpStatusCode.OK, statsRes.StatusCode);
        var statsBody = await statsRes.Content.ReadFromJsonAsync<ApiResponse<DashboardStatsDto>>();
        Assert.NotNull(statsBody?.Data?.RecentActivities);
        Assert.True(statsBody.Data.RecentActivities.Count > 5, $"Expected > 5 recent activities, got {statsBody.Data.RecentActivities.Count}");
    }

    [Fact]
    public async Task SubjectAndScoreConfig_CrudAndCustomMaxScoreOverridesWork()
    {
        using var adminClient = _factory.CreateClient();
        var adminLogin = await adminClient.PostAsJsonAsync("/api/v1/auth/login", new LoginRequestDto
        {
            Username = "admin",
            Password = "Admin@123"
        });
        adminLogin.EnsureSuccessStatusCode();
        var adminToken = (await adminLogin.Content.ReadFromJsonAsync<ApiResponse<LoginResponseDto>>())!.Data!.AccessToken;
        adminClient.DefaultRequestHeaders.Authorization =
            new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", adminToken);

        var tag = Guid.NewGuid().ToString("N")[..5].ToUpperInvariant();
        long createdSubjectId = 0;
        long createdClassId = 0;

        try
        {
            var subRes = await adminClient.PostAsJsonAsync("/api/v1/academics/subjects", new CreateSubjectDto
            {
                Code = $"CFG{tag}",
                KhmerName = $"មុខវិជ្ជាសាកល្បង {tag}",
                EnglishName = $"Test Subject {tag}",
                CreditHours = 2,
                IsActive = true
            });
            Assert.Equal(HttpStatusCode.OK, subRes.StatusCode);
            createdSubjectId = (await subRes.Content.ReadFromJsonAsync<ApiResponse<SubjectDto>>())!.Data!.Id;

            var updSubRes = await adminClient.PutAsJsonAsync($"/api/v1/academics/subjects/{createdSubjectId}", new CreateSubjectDto
            {
                Code = $"CFG{tag}",
                KhmerName = $"មុខវិជ្ជាកែប្រែ {tag}",
                EnglishName = $"Updated Subject {tag}",
                CreditHours = 4,
                IsActive = true
            });
            Assert.Equal(HttpStatusCode.OK, updSubRes.StatusCode);
            var updSubBody = await updSubRes.Content.ReadFromJsonAsync<ApiResponse<SubjectDto>>();
            Assert.Equal(4, updSubBody!.Data!.CreditHours);

            var clsRes = await adminClient.PostAsJsonAsync("/api/v1/academics/classes", new CreateSchoolClassDto
            {
                Name = $"CFG-CLS-{tag}",
                GradeLevel = "ថ្នាក់ទី១០ (Test)",
                Capacity = 40
            });
            clsRes.EnsureSuccessStatusCode();
            createdClassId = (await clsRes.Content.ReadFromJsonAsync<ApiResponse<SchoolClassDto>>())!.Data!.Id;

            var saveRulesRes = await adminClient.PutAsJsonAsync(
                $"/api/v1/grades/classes/{createdClassId}/subject-rules",
                new SaveClassSubjectScoreRulesDto
                {
                    Rules = new List<ClassSubjectRuleInputDto>
                    {
                        new() { SubjectId = createdSubjectId, MaxScore = 75m }
                    }
                });
            Assert.Equal(HttpStatusCode.OK, saveRulesRes.StatusCode);
            var rules = (await saveRulesRes.Content.ReadFromJsonAsync<ApiResponse<List<ClassSubjectScoreRuleDto>>>())!.Data!;
            var customRule = rules.FirstOrDefault(r => r.SubjectId == createdSubjectId);
            Assert.NotNull(customRule);
            Assert.Equal(75m, customRule.MaxScore);
            Assert.True(customRule.IsCustomOverride);

            var sheetRes = await adminClient.GetAsync($"/api/v1/grades/class-sheet?classId={createdClassId}");
            Assert.Equal(HttpStatusCode.OK, sheetRes.StatusCode);
            var sheet = (await sheetRes.Content.ReadFromJsonAsync<ApiResponse<ClassScoreSheetDto>>())!.Data!;
            var sheetSubj = sheet.Subjects.FirstOrDefault(s => s.SubjectId == createdSubjectId);
            Assert.NotNull(sheetSubj);
            Assert.Equal(75m, sheetSubj.MaxScore);

            var scalesRes = await adminClient.GetAsync("/api/v1/grades/scales");
            Assert.Equal(HttpStatusCode.OK, scalesRes.StatusCode);
            var scales = (await scalesRes.Content.ReadFromJsonAsync<ApiResponse<List<GradingScaleDto>>>())!.Data!;
            Assert.Contains(scales, s => s.GradeLetter == "A");

            var putScalesRes = await adminClient.PutAsJsonAsync("/api/v1/grades/scales", new UpdateGradingScalesDto { Scales = scales });
            Assert.Equal(HttpStatusCode.OK, putScalesRes.StatusCode);

            await adminClient.DeleteAsync($"/api/v1/grades/classes/{createdClassId}/subject-rules");
            var delSubRes = await adminClient.DeleteAsync($"/api/v1/academics/subjects/{createdSubjectId}");
            Assert.Equal(HttpStatusCode.OK, delSubRes.StatusCode);
            createdSubjectId = 0;
        }
        finally
        {
            if (createdSubjectId > 0) await adminClient.DeleteAsync($"/api/v1/academics/subjects/{createdSubjectId}");
            if (createdClassId > 0) await adminClient.DeleteAsync($"/api/v1/academics/classes/{createdClassId}");
        }
    }

    [Fact]
    public async Task TeacherAttendanceSubmission_NotifiesAdminAndSupportsAcknowledgeAndResubmit()
    {
        using var adminClient = _factory.CreateClient();
        var adminLogin = await adminClient.PostAsJsonAsync("/api/v1/auth/login", new LoginRequestDto
        {
            Username = "admin",
            Password = "Admin@123"
        });
        adminLogin.EnsureSuccessStatusCode();
        var adminToken = (await adminLogin.Content.ReadFromJsonAsync<ApiResponse<LoginResponseDto>>())!.Data!.AccessToken;
        adminClient.DefaultRequestHeaders.Authorization =
            new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", adminToken);

        var tag = Guid.NewGuid().ToString("N")[..6];
        long teacherId = 0;
        long classId = 0;
        long student1Id = 0;
        long student2Id = 0;
        var attDate = DateTime.UtcNow.Date;
        var attDateStr = attDate.ToString("yyyy-MM-dd");

        try
        {
            var tchResp = await adminClient.PostAsJsonAsync("/api/v1/teachers", new CreateTeacherDto
            {
                EmployeeNumber = $"ATT-{tag}",
                KhmerName = $"លោកគ្រូ វត្តមាន {tag}",
                EnglishName = $"Attendance Teacher {tag}",
                Email = $"att.{tag}@school.local",
                Password = $"AttPass@{tag}"
            });
            tchResp.EnsureSuccessStatusCode();
            teacherId = (await tchResp.Content.ReadFromJsonAsync<ApiResponse<TeacherDto>>())!.Data!.Id;

            var clsResp = await adminClient.PostAsJsonAsync("/api/v1/academics/classes", new CreateSchoolClassDto
            {
                Name = $"ATT-CLS-{tag}",
                GradeLevel = "ថ្នាក់ទី១០ (Attendance Test)",
                HomeroomTeacherId = teacherId,
                Capacity = 40
            });
            clsResp.EnsureSuccessStatusCode();
            classId = (await clsResp.Content.ReadFromJsonAsync<ApiResponse<SchoolClassDto>>())!.Data!.Id;

            var s1Resp = await adminClient.PostAsJsonAsync("/api/v1/students", new CreateStudentDto
            {
                KhmerName = $"សិស្សវត្តមាន ១ {tag}",
                ClassId = classId
            });
            s1Resp.EnsureSuccessStatusCode();
            student1Id = (await s1Resp.Content.ReadFromJsonAsync<ApiResponse<StudentDto>>())!.Data!.Id;

            var s2Resp = await adminClient.PostAsJsonAsync("/api/v1/students", new CreateStudentDto
            {
                KhmerName = $"សិស្សវត្តមាន ២ {tag}",
                ClassId = classId
            });
            s2Resp.EnsureSuccessStatusCode();
            student2Id = (await s2Resp.Content.ReadFromJsonAsync<ApiResponse<StudentDto>>())!.Data!.Id;

            using var teacherClient = _factory.CreateClient();
            var tchLogin = await teacherClient.PostAsJsonAsync("/api/v1/auth/login", new LoginRequestDto
            {
                Username = $"att.{tag}@school.local",
                Password = $"AttPass@{tag}"
            });
            tchLogin.EnsureSuccessStatusCode();
            var tchToken = (await tchLogin.Content.ReadFromJsonAsync<ApiResponse<LoginResponseDto>>())!.Data!.AccessToken;
            teacherClient.DefaultRequestHeaders.Authorization =
                new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", tchToken);

            // 1. Teacher cannot access Admin submissions inbox
            var forbiddenSubmissionsRes = await teacherClient.GetAsync("/api/v1/attendance/submissions");
            Assert.Equal(HttpStatusCode.Forbidden, forbiddenSubmissionsRes.StatusCode);

            // 2. Teacher submits attendance for the homeroom class to Admin
            var submitRes = await teacherClient.PostAsJsonAsync("/api/v1/attendance/bulk", new BulkAttendanceDto
            {
                ClassId = classId,
                AttendanceDate = attDate,
                SubmitToAdmin = true,
                Records = new List<BulkAttendanceItemDto>
                {
                    new() { StudentId = student1Id, Status = Domain.Enums.AttendanceStatus.Present },
                    new() { StudentId = student2Id, Status = Domain.Enums.AttendanceStatus.Absent, Remarks = "ឈឺ" }
                }
            });
            Assert.Equal(HttpStatusCode.OK, submitRes.StatusCode);
            var submitBody = await submitRes.Content.ReadFromJsonAsync<ApiResponse<int>>();
            Assert.Equal(2, submitBody!.Data);

            // 3. Submission status visible to Teacher (Submitted = true, Acknowledged = false)
            var statusRes = await teacherClient.GetAsync($"/api/v1/attendance/submission-status?classId={classId}&date={attDateStr}");
            Assert.Equal(HttpStatusCode.OK, statusRes.StatusCode);
            var statusBody = await statusRes.Content.ReadFromJsonAsync<ApiResponse<AttendanceSubmissionStatusDto>>();
            Assert.NotNull(statusBody?.Data);
            Assert.True(statusBody.Data.IsSubmitted);
            Assert.False(statusBody.Data.IsAcknowledged);

            // 4. Admin receives submission notification in inbox with accurate live counts
            var adminInboxRes = await adminClient.GetAsync("/api/v1/attendance/submissions");
            Assert.Equal(HttpStatusCode.OK, adminInboxRes.StatusCode);
            var inbox = (await adminInboxRes.Content.ReadFromJsonAsync<ApiResponse<List<AttendanceSubmissionNotificationDto>>>())!.Data!;
            var match = inbox.FirstOrDefault(x => x.ClassId == classId && x.AttendanceDate == attDateStr);
            Assert.NotNull(match);
            Assert.Equal(2, match.TotalStudents);
            Assert.Equal(1, match.PresentCount);
            Assert.Equal(1, match.AbsentCount);

            // 5. Admin acknowledges (dismisses) submission
            var dismissRes = await adminClient.PostAsync($"/api/v1/attendance/submissions/{match.NotificationId}/dismiss", null);
            Assert.Equal(HttpStatusCode.OK, dismissRes.StatusCode);

            // Status for Teacher now reflects Acknowledged = true
            var afterAckStatusRes = await teacherClient.GetAsync($"/api/v1/attendance/submission-status?classId={classId}&date={attDateStr}");
            var afterAckStatus = (await afterAckStatusRes.Content.ReadFromJsonAsync<ApiResponse<AttendanceSubmissionStatusDto>>())!.Data!;
            Assert.True(afterAckStatus.IsSubmitted);
            Assert.True(afterAckStatus.IsAcknowledged);

            // 6. Teacher updates attendance and resubmits -> wakes up Admin notification again
            var resubmitRes = await teacherClient.PostAsJsonAsync("/api/v1/attendance/bulk", new BulkAttendanceDto
            {
                ClassId = classId,
                AttendanceDate = attDate,
                SubmitToAdmin = true,
                Records = new List<BulkAttendanceItemDto>
                {
                    new() { StudentId = student1Id, Status = Domain.Enums.AttendanceStatus.Present },
                    new() { StudentId = student2Id, Status = Domain.Enums.AttendanceStatus.Excused, Remarks = "មានច្បាប់" }
                }
            });
            Assert.Equal(HttpStatusCode.OK, resubmitRes.StatusCode);

            var inboxAfterResubmit = (await (await adminClient.GetAsync("/api/v1/attendance/submissions"))
                .Content.ReadFromJsonAsync<ApiResponse<List<AttendanceSubmissionNotificationDto>>>())!.Data!;
            var updatedMatch = inboxAfterResubmit.FirstOrDefault(x => x.ClassId == classId && x.AttendanceDate == attDateStr);
            Assert.NotNull(updatedMatch);
            Assert.Equal(4, updatedMatch.TotalStudents);
            Assert.Equal(2, updatedMatch.PresentCount);
            Assert.Equal(1, updatedMatch.AbsentCount);
            Assert.Equal(1, updatedMatch.ExcusedCount);

            // 7. Cumulative roll-call counts track multi-hour submissions accurately per student
            var countsRes = await teacherClient.GetAsync($"/api/v1/attendance/student-counts?classId={classId}");
            Assert.Equal(HttpStatusCode.OK, countsRes.StatusCode);
            var counts = (await countsRes.Content.ReadFromJsonAsync<ApiResponse<List<StudentAttendanceCountDto>>>())!.Data!;
            var c1 = counts.FirstOrDefault(c => c.StudentId == student1Id);
            var c2 = counts.FirstOrDefault(c => c.StudentId == student2Id);
            Assert.NotNull(c1);
            Assert.NotNull(c2);
            Assert.Equal(2, c1.PresentCount);
            Assert.Equal(0, c1.AbsentCount);
            Assert.Equal(0, c2.PresentCount);
            Assert.Equal(1, c2.AbsentCount);
            Assert.Equal(1, c2.ExcusedCount);

            // Clean up notification read state so inbox stays clean
            await adminClient.PostAsync($"/api/v1/attendance/submissions/{updatedMatch.NotificationId}/dismiss", null);
        }
        finally
        {
            if (student1Id > 0) await adminClient.DeleteAsync($"/api/v1/students/{student1Id}");
            if (student2Id > 0) await adminClient.DeleteAsync($"/api/v1/students/{student2Id}");
            if (classId > 0) await adminClient.DeleteAsync($"/api/v1/academics/classes/{classId}");
            if (teacherId > 0) await adminClient.DeleteAsync($"/api/v1/teachers/{teacherId}");
        }
    }

    [Fact]
    public async Task TeacherGradeSubmission_NotifiesAdminAndTracksStatus()
    {
        using var adminClient = _factory.CreateClient();
        var adminLogin = await adminClient.PostAsJsonAsync("/api/v1/auth/login", new LoginRequestDto
        {
            Username = "admin",
            Password = "Admin@123"
        });
        adminLogin.EnsureSuccessStatusCode();
        var adminToken = (await adminLogin.Content.ReadFromJsonAsync<ApiResponse<LoginResponseDto>>())!.Data!.AccessToken;
        adminClient.DefaultRequestHeaders.Authorization =
            new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", adminToken);

        var tag = Guid.NewGuid().ToString("N")[..6];
        long teacherId = 0;
        long classId = 0;
        long subjectId = 0;
        long studentId = 0;

        try
        {
            var tchResp = await adminClient.PostAsJsonAsync("/api/v1/teachers", new CreateTeacherDto
            {
                EmployeeNumber = $"GRD-{tag}",
                KhmerName = $"លោកគ្រូ ពិន្ទុ {tag}",
                EnglishName = $"Grade Teacher {tag}",
                Email = $"grd.{tag}@school.local",
                Password = $"GrdPass@{tag}"
            });
            tchResp.EnsureSuccessStatusCode();
            teacherId = (await tchResp.Content.ReadFromJsonAsync<ApiResponse<TeacherDto>>())!.Data!.Id;

            var subResp = await adminClient.PostAsJsonAsync("/api/v1/academics/subjects", new CreateSubjectDto
            {
                Code = $"G{tag.ToUpperInvariant()}",
                KhmerName = $"មុខវិជ្ជាពិន្ទុ {tag}",
                EnglishName = $"Grade Subject {tag}",
                CreditHours = 2,
                IsActive = true
            });
            subResp.EnsureSuccessStatusCode();
            subjectId = (await subResp.Content.ReadFromJsonAsync<ApiResponse<SubjectDto>>())!.Data!.Id;

            var clsResp = await adminClient.PostAsJsonAsync("/api/v1/academics/classes", new CreateSchoolClassDto
            {
                Name = $"GRD-CLS-{tag}",
                GradeLevel = "ថ្នាក់ទី១០ (Grade Test)",
                HomeroomTeacherId = teacherId,
                Capacity = 40
            });
            clsResp.EnsureSuccessStatusCode();
            classId = (await clsResp.Content.ReadFromJsonAsync<ApiResponse<SchoolClassDto>>())!.Data!.Id;

            var stResp = await adminClient.PostAsJsonAsync("/api/v1/students", new CreateStudentDto
            {
                KhmerName = $"សិស្សពិន្ទុ {tag}",
                ClassId = classId
            });
            stResp.EnsureSuccessStatusCode();
            studentId = (await stResp.Content.ReadFromJsonAsync<ApiResponse<StudentDto>>())!.Data!.Id;

            using var teacherClient = _factory.CreateClient();
            var tchLogin = await teacherClient.PostAsJsonAsync("/api/v1/auth/login", new LoginRequestDto
            {
                Username = $"grd.{tag}@school.local",
                Password = $"GrdPass@{tag}"
            });
            tchLogin.EnsureSuccessStatusCode();
            var tchToken = (await tchLogin.Content.ReadFromJsonAsync<ApiResponse<LoginResponseDto>>())!.Data!.AccessToken;
            teacherClient.DefaultRequestHeaders.Authorization =
                new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", tchToken);

            // 1. Teacher cannot access Admin grade submissions inbox
            var forbiddenInbox = await teacherClient.GetAsync("/api/v1/grades/submissions");
            Assert.Equal(HttpStatusCode.Forbidden, forbiddenInbox.StatusCode);

            // 2. Teacher enters scores and clicks Submit to send to Admin
            var submitRes = await teacherClient.PostAsJsonAsync("/api/v1/grades/class-sheet", new SaveClassScoreSheetDto
            {
                ClassId = classId,
                Period = "sem1",
                SubmitToAdmin = true,
                Entries = new List<SaveClassSheetEntryDto>
                {
                    new() { StudentId = studentId, SubjectId = subjectId, Score = 45m }
                }
            });
            Assert.Equal(HttpStatusCode.OK, submitRes.StatusCode);

            // 3. Status reflects submitted for Teacher
            var statusRes = await teacherClient.GetAsync($"/api/v1/grades/submission-status?classId={classId}&period=sem1");
            Assert.Equal(HttpStatusCode.OK, statusRes.StatusCode);
            var statusBody = (await statusRes.Content.ReadFromJsonAsync<ApiResponse<GradeSubmissionStatusDto>>())!.Data!;
            Assert.True(statusBody.IsSubmitted);

            // 4. Admin sees submitted class scores in submissions inbox
            var inboxRes = await adminClient.GetAsync("/api/v1/grades/submissions");
            Assert.Equal(HttpStatusCode.OK, inboxRes.StatusCode);
            var inbox = (await inboxRes.Content.ReadFromJsonAsync<ApiResponse<List<GradeSubmissionNotificationDto>>>())!.Data!;
            var match = inbox.FirstOrDefault(x => x.ClassId == classId && x.Period == "sem1");
            Assert.NotNull(match);
            Assert.Equal(1, match.ScoredStudentCount);
            Assert.Equal(1, match.TotalStudentCount);

            // 5. Clicking notification clears unread alert while includeRead=true keeps Admin list available
            var dismissRes = await adminClient.PostAsync($"/api/v1/grades/submissions/{match.NotificationId}/dismiss", null);
            Assert.Equal(HttpStatusCode.OK, dismissRes.StatusCode);
            var afterDismissAll = (await (await adminClient.GetAsync("/api/v1/grades/submissions?includeRead=true"))
                .Content.ReadFromJsonAsync<ApiResponse<List<GradeSubmissionNotificationDto>>>())!.Data!;
            Assert.Contains(afterDismissAll, x => x.ClassId == classId && x.Period == "sem1");
        }
        finally
        {
            if (studentId > 0) await adminClient.DeleteAsync($"/api/v1/students/{studentId}");
            if (classId > 0) await adminClient.DeleteAsync($"/api/v1/academics/classes/{classId}");
            if (subjectId > 0) await adminClient.DeleteAsync($"/api/v1/academics/subjects/{subjectId}");
            if (teacherId > 0) await adminClient.DeleteAsync($"/api/v1/teachers/{teacherId}");
        }
    }

    [Fact]
    public async Task TelegramSettings_AdminCanUpdateAndMaskToken_UnauthenticatedRejected()
    {
        var unauthRes = await _client.GetAsync("/api/v1/settings/telegram");
        Assert.Equal(HttpStatusCode.Unauthorized, unauthRes.StatusCode);

        using var adminClient = _factory.CreateClient();
        var loginResp = await adminClient.PostAsJsonAsync("/api/v1/auth/login", new LoginRequestDto
        {
            Username = "admin",
            Password = "Admin@123"
        });
        loginResp.EnsureSuccessStatusCode();
        var adminToken = (await loginResp.Content.ReadFromJsonAsync<ApiResponse<LoginResponseDto>>())!.Data!.AccessToken;
        adminClient.DefaultRequestHeaders.Authorization =
            new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", adminToken);

        var initialGet = await adminClient.GetAsync("/api/v1/settings/telegram");
        initialGet.EnsureSuccessStatusCode();
        var original = (await initialGet.Content.ReadFromJsonAsync<ApiResponse<TelegramSettingsDto>>())!.Data!;

        try
        {
            var updateResp = await adminClient.PutAsJsonAsync("/api/v1/settings/telegram", new UpdateTelegramSettingsDto
            {
                Enabled = true,
                BotToken = "999999999:TestSecretBotTokenValue1234",
                ChatId = "-100987654321",
                NotifyAuth = true,
                NotifySubmissions = true,
                NotifyRecords = false
            });
            updateResp.EnsureSuccessStatusCode();
            var updated = (await updateResp.Content.ReadFromJsonAsync<ApiResponse<TelegramSettingsDto>>())!.Data!;

            Assert.True(updated.Enabled);
            Assert.True(updated.HasBotToken);
            Assert.Equal("999999...1234", updated.MaskedBotToken);
            Assert.Equal("-100987654321", updated.ChatId);
            Assert.True(updated.NotifyAuth);
            Assert.True(updated.NotifySubmissions);
            Assert.False(updated.NotifyRecords);

            var rawResponse = await updateResp.Content.ReadAsStringAsync();
            Assert.DoesNotContain("TestSecretBotTokenValue", rawResponse);
        }
        finally
        {
            await adminClient.PutAsJsonAsync("/api/v1/settings/telegram", new UpdateTelegramSettingsDto
            {
                Enabled = original.Enabled,
                ClearBotToken = !original.HasBotToken,
                ChatId = original.ChatId,
                NotifyAuth = original.NotifyAuth,
                NotifySubmissions = original.NotifySubmissions,
                NotifyRecords = original.NotifyRecords
            });
        }
    }

    [Fact]
    public async Task LoginPortalAndAdminSecuritySettings_EnforcePortalGuardsAndAlertTokenOnFailure()
    {
        // 1. Wrong password on Admin portal returns AlertToken for security capture & alerts
        var wrongAdminResp = await _client.PostAsJsonAsync("/api/v1/auth/login", new LoginRequestDto
        {
            Username = "admin",
            Password = "WrongAdminPassword!",
            LoginPortal = "Admin"
        });
        Assert.Equal(HttpStatusCode.BadRequest, wrongAdminResp.StatusCode);
        var wrongBody = await wrongAdminResp.Content.ReadFromJsonAsync<ApiResponse<LoginResponseDto>>();
        Assert.NotNull(wrongBody?.Error);
        Assert.Equal("INVALID_CREDENTIALS", wrongBody!.Error!.Code);
        Assert.False(string.IsNullOrWhiteSpace(wrongBody.Error.AlertToken));

        // 2. Security capture accepts the single-use AlertToken with GPS coords once, then rejects replay
        using var form1 = new MultipartFormDataContent();
        form1.Add(new StringContent(wrongBody.Error.AlertToken!), "alertToken");
        form1.Add(new StringContent("11.5564"), "latitude");
        form1.Add(new StringContent("104.9282"), "longitude");
        var captureResp = await _client.PostAsync("/api/v1/auth/admin-security-capture", form1);
        Assert.Equal(HttpStatusCode.OK, captureResp.StatusCode);

        using var formReplay = new MultipartFormDataContent();
        formReplay.Add(new StringContent(wrongBody.Error.AlertToken!), "alertToken");
        var replayResp = await _client.PostAsync("/api/v1/auth/admin-security-capture", formReplay);
        Assert.Equal(HttpStatusCode.BadRequest, replayResp.StatusCode);

        // 3. Admin cannot log in via Teacher portal
        var mismatchResp = await _client.PostAsJsonAsync("/api/v1/auth/login", new LoginRequestDto
        {
            Username = "admin",
            Password = "Admin@123",
            LoginPortal = "Teacher"
        });
        Assert.Equal(HttpStatusCode.BadRequest, mismatchResp.StatusCode);
        var mismatchBody = await mismatchResp.Content.ReadFromJsonAsync<ApiResponse<LoginResponseDto>>();
        Assert.Equal("PORTAL_MISMATCH", mismatchBody?.Error?.Code);

        // 4. Admin security settings enforce email/webhook configuration before enabling 2FA
        using var adminClient = _factory.CreateClient();
        var okLogin = await adminClient.PostAsJsonAsync("/api/v1/auth/login", new LoginRequestDto
        {
            Username = "admin",
            Password = "Admin@123",
            LoginPortal = "Admin"
        });
        okLogin.EnsureSuccessStatusCode();
        var adminToken = (await okLogin.Content.ReadFromJsonAsync<ApiResponse<LoginResponseDto>>())!.Data!.AccessToken;
        adminClient.DefaultRequestHeaders.Authorization =
            new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", adminToken);

        var enableWithoutWebhook = await adminClient.PutAsJsonAsync("/api/v1/settings/admin-security", new UpdateAdminSecuritySettingsDto
        {
            AdminTwoFactorEnabled = true,
            AdminNotificationEmail = "admin@gmail.com"
        });
        Assert.Equal(HttpStatusCode.BadRequest, enableWithoutWebhook.StatusCode);
        var errBody = await enableWithoutWebhook.Content.ReadFromJsonAsync<ApiResponse<AdminSecuritySettingsDto>>();
        Assert.Equal("EMAIL_CONFIG_INCOMPLETE", errBody?.Error?.Code);
    }

    [Fact]
    public async Task SharedTeacherAndAdminGmail_LogsIntoCorrectRoleBySelectedPortal()
    {
        using var adminClient = _factory.CreateClient();
        var adminLogin = await adminClient.PostAsJsonAsync("/api/v1/auth/login", new LoginRequestDto
        {
            Username = "admin",
            Password = "Admin@123",
            LoginPortal = "Admin"
        });
        adminLogin.EnsureSuccessStatusCode();
        var adminToken = (await adminLogin.Content.ReadFromJsonAsync<ApiResponse<LoginResponseDto>>())!.Data!.AccessToken;
        adminClient.DefaultRequestHeaders.Authorization =
            new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", adminToken);

        var origSettingsResp = await adminClient.GetAsync("/api/v1/settings/admin-security");
        origSettingsResp.EnsureSuccessStatusCode();
        var origSettings = (await origSettingsResp.Content.ReadFromJsonAsync<ApiResponse<AdminSecuritySettingsDto>>())!.Data!;

        var tag = Guid.NewGuid().ToString("N")[..6];
        var sharedEmail = $"shared.portal.{tag}@gmail.com";
        long teacherId = 0;

        try
        {
            var createTeacherResp = await adminClient.PostAsJsonAsync("/api/v1/teachers", new CreateTeacherDto
            {
                EmployeeNumber = $"TCH-SHR-{tag}",
                KhmerName = $"គ្រូសាកល្បង {tag}",
                EnglishName = $"Shared Teacher {tag}",
                Email = sharedEmail,
                Phone = "097999888",
                Specialization = "Mathematics"
            });
            createTeacherResp.EnsureSuccessStatusCode();
            teacherId = (await createTeacherResp.Content.ReadFromJsonAsync<ApiResponse<TeacherDto>>())!.Data!.Id;

            // Update AdminNotificationEmail to the exact Gmail already held by the Teacher
            var updateSecResp = await adminClient.PutAsJsonAsync("/api/v1/settings/admin-security", new UpdateAdminSecuritySettingsDto
            {
                AdminTwoFactorEnabled = false,
                AdminNotificationEmail = sharedEmail
            });
            updateSecResp.EnsureSuccessStatusCode();

            // 1. Logging in on Teacher portal creates/authenticates Teacher account (auto-links Teacher -> User with sharedEmail)
            var teacherLoginResp = await _client.PostAsJsonAsync("/api/v1/auth/login", new LoginRequestDto
            {
                Username = sharedEmail,
                Password = "097999888",
                LoginPortal = "Teacher"
            });
            Assert.Equal(HttpStatusCode.OK, teacherLoginResp.StatusCode);
            var teacherLoginBody = await teacherLoginResp.Content.ReadFromJsonAsync<ApiResponse<LoginResponseDto>>();
            Assert.Equal(School.Domain.Enums.UserRoleType.Teacher, teacherLoginBody?.Data?.User?.Role);

            // 2. Logging in on Admin portal with that SAME Gmail resolves SuperAdmin (must NOT return PORTAL_MISMATCH)
            var adminEmailLoginResp = await _client.PostAsJsonAsync("/api/v1/auth/login", new LoginRequestDto
            {
                Username = sharedEmail,
                Password = "Admin@123",
                LoginPortal = "Admin"
            });
            Assert.Equal(HttpStatusCode.OK, adminEmailLoginResp.StatusCode);
            var adminEmailLoginBody = await adminEmailLoginResp.Content.ReadFromJsonAsync<ApiResponse<LoginResponseDto>>();
            Assert.Equal(School.Domain.Enums.UserRoleType.SuperAdmin, adminEmailLoginBody?.Data?.User?.Role);
        }
        finally
        {
            await adminClient.PutAsJsonAsync("/api/v1/settings/admin-security", new UpdateAdminSecuritySettingsDto
            {
                AdminTwoFactorEnabled = origSettings.AdminTwoFactorEnabled,
                AdminNotificationEmail = origSettings.AdminNotificationEmail
            });
            if (teacherId > 0)
            {
                await adminClient.DeleteAsync($"/api/v1/teachers/{teacherId}");
            }
        }
    }
}
