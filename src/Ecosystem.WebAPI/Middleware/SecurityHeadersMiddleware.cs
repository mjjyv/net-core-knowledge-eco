namespace Ecosystem.WebAPI.Middleware;

/// <summary>
/// Middleware gắn các HTTP Security Headers chuẩn OWASP (Defense-in-Depth) cho mọi phản hồi khi công khai trên Internet (www).
/// </summary>
public sealed class SecurityHeadersMiddleware
{
    private readonly RequestDelegate _next;

    public SecurityHeadersMiddleware(RequestDelegate next)
    {
        _next = next;
    }

    public async Task InvokeAsync(HttpContext context)
    {
        context.Response.OnStarting(() =>
        {
            var headers = context.Response.Headers;

            headers["X-Content-Type-Options"] = "nosniff";
            headers["X-Frame-Options"] = "DENY";
            headers["Referrer-Policy"] = "strict-origin-when-cross-origin";
            headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=(), payment=()";
            headers["X-Permitted-Cross-Domain-Policies"] = "none";

            // Chỉ áp dụng CSP siêu chặt cho API/tài nguyên tĩnh; giữ Swagger/Scalar UI hoạt động ở Development
            var path = context.Request.Path;
            var isApiDocsUi = path.StartsWithSegments("/swagger", StringComparison.OrdinalIgnoreCase)
                              || path.StartsWithSegments("/scalar", StringComparison.OrdinalIgnoreCase);

            if (!isApiDocsUi && !headers.ContainsKey("Content-Security-Policy"))
            {
                headers["Content-Security-Policy"] = "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'";
            }

            return Task.CompletedTask;
        });

        await _next(context);
    }
}
