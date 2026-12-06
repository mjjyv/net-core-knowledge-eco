using System.Net;
using System.Net.Http.Json;
using Ecosystem.Infrastructure.Data;
using Ecosystem.Infrastructure.Services;
using Ecosystem.WebAPI.Extensions;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Hosting;

namespace Ecosystem.UnitTests.WebAPI;

/// <summary>
/// Kiểm thử tích hợp và đơn vị cho gói gia cố bảo mật khi triển khai Internet (www):
/// Security Headers, Rate Limiting (429 RFC 7807), Production SecretKey Guard và chống SSRF YouTube.
/// </summary>
public class SecurityHardeningTests
{
    private sealed class TightRateLimitWebApplicationFactory : WebApplicationFactory<Program>
    {
        private readonly SqliteConnection _connection;

        public TightRateLimitWebApplicationFactory()
        {
            _connection = new SqliteConnection("Data Source=:memory:");
            _connection.Open();
        }

        protected override void ConfigureWebHost(IWebHostBuilder builder)
        {
            builder.UseEnvironment("Development");
            builder.ConfigureAppConfiguration((_, configBuilder) =>
            {
                configBuilder.AddInMemoryCollection(new Dictionary<string, string?>
                {
                    ["RateLimiting:Enabled"] = "true",
                    ["RateLimiting:AuthPermitLimit"] = "3",
                    ["RateLimiting:AuthWindowSeconds"] = "60",
                    ["RateLimiting:GlobalPermitLimit"] = "100",
                    ["RateLimiting:GlobalWindowSeconds"] = "60"
                });
            });

            builder.ConfigureServices(services =>
            {
                services.RemoveAll<DbContextOptions<ApplicationDbContext>>();
                services.RemoveAll<ApplicationDbContext>();
                services.AddDbContext<ApplicationDbContext>(opts => opts.UseSqlite(_connection));
            });
        }

        protected override void Dispose(bool disposing)
        {
            base.Dispose(disposing);
            if (disposing)
            {
                _connection.Dispose();
            }
        }
    }

    private sealed class FakeHostEnvironment(string environmentName) : IHostEnvironment
    {
        public string EnvironmentName { get; set; } = environmentName;
        public string ApplicationName { get; set; } = "Ecosystem.WebAPI";
        public string ContentRootPath { get; set; } = AppContext.BaseDirectory;
        public IFileProvider ContentRootFileProvider { get; set; } = new NullFileProvider();
    }

    [Fact]
    public async Task HealthEndpoint_ShouldIncludeOwaspSecurityHeaders()
    {
        using var factory = new TightRateLimitWebApplicationFactory();
        using var client = factory.CreateClient();

        var response = await client.GetAsync("/health");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("nosniff", response.Headers.GetValues("X-Content-Type-Options").Single());
        Assert.Equal("DENY", response.Headers.GetValues("X-Frame-Options").Single());
        Assert.Equal("strict-origin-when-cross-origin", response.Headers.GetValues("Referrer-Policy").Single());
        Assert.Equal("none", response.Headers.GetValues("X-Permitted-Cross-Domain-Policies").Single());
        Assert.True(response.Headers.Contains("Permissions-Policy"));
        Assert.True(response.Headers.Contains("Content-Security-Policy"));
    }

    [Fact]
    public async Task AuthLogin_ExceedingRateLimit_ShouldReturn429ProblemDetailsWithRetryAfter()
    {
        using var factory = new TightRateLimitWebApplicationFactory();
        using var client = factory.CreateClient();

        var payload = new { username = "nonexistent_user", password = "WrongPassword@123" };

        // 3 request đầu được phép đi qua RateLimiter (trả 401 do sai thông tin)
        for (var i = 0; i < 3; i++)
        {
            var res = await client.PostAsJsonAsync("/api/v1/auth/login", payload);
            Assert.Equal(HttpStatusCode.Unauthorized, res.StatusCode);
        }

        // Request thứ 4 bị chặn bởi AuthPolicy -> 429 Too Many Requests + RFC 7807 ProblemDetails
        var throttled = await client.PostAsJsonAsync("/api/v1/auth/login", payload);

        Assert.Equal(HttpStatusCode.TooManyRequests, throttled.StatusCode);
        Assert.True(throttled.Headers.Contains("Retry-After"));
        Assert.Equal("application/problem+json", throttled.Content.Headers.ContentType?.MediaType);
    }

    [Fact]
    public void AddJwtAuthentication_InProduction_WithPlaceholderSecret_ShouldThrow()
    {
        var services = new ServiceCollection();
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["JwtSettings:SecretKey"] = "TheEcosystem_Placeholder_Change_In_Prod_Min_32_Bytes_Secret_Key_2026!",
                ["JwtSettings:Issuer"] = "TheEcosystem.AuthServer",
                ["JwtSettings:Audience"] = "TheEcosystem.WebClient"
            })
            .Build();

        var prodEnv = new FakeHostEnvironment(Environments.Production);

        var ex = Assert.Throws<InvalidOperationException>(() =>
            services.AddJwtAuthentication(config, prodEnv));
        Assert.Contains("Production", ex.Message);
    }

    [Fact]
    public void AddJwtAuthentication_InProduction_WithStrongRandomSecret_ShouldSucceed()
    {
        var services = new ServiceCollection();
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["JwtSettings:SecretKey"] = "9fK2!xP8#qLm7@vR4$wZ1^nB6&cT0*yH5(jD3)sF8+gA2=",
                ["JwtSettings:Issuer"] = "TheEcosystem.AuthServer",
                ["JwtSettings:Audience"] = "TheEcosystem.WebClient"
            })
            .Build();

        var prodEnv = new FakeHostEnvironment(Environments.Production);

        var returned = services.AddJwtAuthentication(config, prodEnv);
        Assert.Same(services, returned);
    }

    [Theory]
    [InlineData("https://www.youtube.com/api/timedtext?v=abc123&lang=vi", true)]
    [InlineData("https://youtube.com/api/timedtext?v=abc123", true)]
    [InlineData("https://rr1---sn-example.googlevideo.com/timedtext", true)]
    [InlineData("http://www.youtube.com/api/timedtext?v=abc123", false)]
    [InlineData("https://169.254.169.254/latest/meta-data/", false)]
    [InlineData("https://127.0.0.1:5086/health", false)]
    [InlineData("https://localhost/api/v1/users", false)]
    [InlineData("https://evil-youtube.com/api/timedtext", false)]
    [InlineData("file:///etc/passwd", false)]
    [InlineData("", false)]
    public void HttpYouTubeTranscriptProvider_IsAllowedCaptionUri_ShouldBlockSsrf(string url, bool expectedAllowed)
    {
        Assert.Equal(expectedAllowed, HttpYouTubeTranscriptProvider.IsAllowedCaptionUri(url));
    }
}
