namespace ModelRepoBrowser.Security;

/// <summary>
/// Adds security headers to every response.
/// </summary>
public static class SecurityHeaders
{
    /// <summary>
    /// The content security policy of the SPA, the API and Swagger UI.
    /// </summary>
    /// <remarks>
    /// <list type="bullet">
    /// <item><c>style-src 'unsafe-inline'</c>: MUI (emotion) and Swagger UI add styles at runtime.</item>
    /// <item><c>data:</c>: the Vite build inlines small images and fonts, and Swagger UI draws its icons from data URLs.</item>
    /// <item><c>frame-ancestors *</c>: any site may embed the app in an iframe (see the EmbedDialog of the SPA). Therefore there is no <c>X-Frame-Options</c> header.</item>
    /// </list>
    /// </remarks>
    internal static readonly string ContentSecurityPolicy = string.Join(
        "; ",
        "default-src 'self'",
        "script-src 'self'",
        "style-src 'self' 'unsafe-inline'",
        "img-src 'self' data:",
        "font-src 'self' data:",
        "connect-src 'self'",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
        "frame-ancestors *");

    /// <summary>
    /// Adds the security headers to every response of the middleware that follow.
    /// </summary>
    public static IApplicationBuilder UseSecurityHeaders(this IApplicationBuilder app) =>
        app.Use((context, next) =>
        {
            var headers = context.Response.Headers;
            headers.ContentSecurityPolicy = ContentSecurityPolicy;
            headers.XContentTypeOptions = "nosniff";
            headers["Referrer-Policy"] = "strict-origin-when-cross-origin";
            headers["Permissions-Policy"] = "camera=(), geolocation=(), microphone=()";
            return next(context);
        });
}
