using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.VisualStudio.TestTools.UnitTesting;

namespace ModelRepoBrowser.Security;

[TestClass]
public class SecurityHeadersTest
{
    [TestMethod]
    public async Task AddsSecurityHeadersToResponse()
    {
        // Act
        var headers = await GetResponseHeaders();

        // Assert
        Assert.AreEqual(SecurityHeaders.ContentSecurityPolicy, headers.ContentSecurityPolicy.ToString());
        Assert.AreEqual("nosniff", headers.XContentTypeOptions.ToString());
        Assert.AreEqual("strict-origin-when-cross-origin", headers["Referrer-Policy"].ToString());
        Assert.AreEqual("camera=(), geolocation=(), microphone=()", headers["Permissions-Policy"].ToString());
    }

    [TestMethod]
    public async Task AllowsEmbeddingInAnySite()
    {
        // Act
        var headers = await GetResponseHeaders();

        // Assert
        StringAssert.Contains(headers.ContentSecurityPolicy.ToString(), "frame-ancestors *");
        Assert.IsFalse(headers.ContainsKey("X-Frame-Options"));
    }

    [TestMethod]
    public void AllowsScriptsOnlyFromOwnOrigin()
    {
        // Act
        var directives = SecurityHeaders.ContentSecurityPolicy.Split("; ");

        // Assert
        CollectionAssert.Contains(directives, "script-src 'self'");
        CollectionAssert.Contains(directives, "object-src 'none'");
        Assert.IsFalse(directives.Any(d => d.StartsWith("script-src", StringComparison.Ordinal) && d.Contains("unsafe", StringComparison.Ordinal)));
    }

    private static async Task<IHeaderDictionary> GetResponseHeaders()
    {
        var app = new ApplicationBuilder(new ServiceCollection().BuildServiceProvider());
        app.UseSecurityHeaders();
        app.Run(context => context.Response.WriteAsync("response"));

        var context = new DefaultHttpContext();
        await app.Build()(context);
        return context.Response.Headers;
    }
}
