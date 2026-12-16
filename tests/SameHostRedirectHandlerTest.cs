using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.VisualStudio.TestTools.UnitTesting;
using ModelRepoBrowser.Crawler;
using ModelRepoBrowser.TestHelpers;
using RichardSzalay.MockHttp;
using System.Net;

namespace ModelRepoBrowser;

[TestClass]
public class SameHostRedirectHandlerTest
{
    private const string StartUrl = "https://models.redirect.testdata/Start.ili";
    private const string TargetUrl = "https://models.redirect.testdata/Target.ili";

    private MockHttpMessageHandler mockHttp;
    private ServiceProvider crawlerServices;
    private HttpClient httpClient;

    [TestInitialize]
    public void Initialize()
    {
        mockHttp = new MockHttpMessageHandler();
        mockHttp.Fallback.Throw(new InvalidOperationException("The request was not expected."));
        crawlerServices = CrawlerServices.Build(mockHttp);
        httpClient = crawlerServices.GetRequiredService<IHttpClientFactory>().CreateClient(RepositoryCrawlerServiceCollectionExtensions.HttpClientName);
    }

    [TestCleanup]
    public void Cleanup()
    {
        httpClient.Dispose();
        crawlerServices.Dispose();
    }

    [TestMethod]
    [DataRow("http://models.redirect.testdata/Start.ili", TargetUrl, DisplayName = "http to https")]
    [DataRow("http://models.redirect.testdata:80/Start.ili", "https://models.redirect.testdata:443/Target.ili", DisplayName = "http:80 to https:443")]
    [DataRow(StartUrl, "/Target.ili", DisplayName = "relative location")]
    [DataRow(StartUrl, "https://MODELS.Redirect.TestData/Target.ili", DisplayName = "host differing only in case")]
    public async Task FollowsRedirectOnSameHostAndPort(string requestUrl, string location)
    {
        mockHttp.When(new Uri(requestUrl).AbsoluteUri).Respond(_ => Redirect(HttpStatusCode.MovedPermanently, location));
        var target = mockHttp.When(TargetUrl).Respond("text/plain", "target");

        using var response = await httpClient.GetAsync(new Uri(requestUrl));

        Assert.AreEqual(HttpStatusCode.OK, response.StatusCode);
        Assert.AreEqual(1, mockHttp.GetMatchCount(target));
    }

    [TestMethod]
    public async Task ReturnsRedirectResponseIfLocationCannotBeResolved()
    {
        // A network-path reference is valid on its own, but its port is out of range once resolved against the request URI.
        var location = new Uri("//models.redirect.testdata:99999/Target.ili", UriKind.Relative);
        mockHttp.When(StartUrl).Respond(_ =>
        {
            var response = new HttpResponseMessage(HttpStatusCode.Found);
            response.Headers.Location = location;
            return response;
        });

        using var response = await httpClient.GetAsync(new Uri(StartUrl));

        Assert.AreEqual(HttpStatusCode.Found, response.StatusCode);
        AssertSingleWarning("not followed: the Location header is not a valid URI.");
    }

    [TestMethod]
    [DataRow("https://internal.testdata/Secret.ili", "the target is on another host")]
    [DataRow("https://models.redirect.testdata.internal.testdata/Secret.ili", "the target is on another host")]
    [DataRow("https://models.redirect.testdata:8443/Target.ili", "the target is on another port")]
    [DataRow("http://models.redirect.testdata/Target.ili", "https is not downgraded to http")]
    [DataRow("file:///etc/passwd", "only http and https are allowed")]
    public async Task ReturnsRedirectResponseIfRedirectIsNotAllowed(string location, string reason)
    {
        mockHttp.When(StartUrl).Respond(_ => Redirect(HttpStatusCode.Found, location));

        using var response = await httpClient.GetAsync(new Uri(StartUrl));

        Assert.AreEqual(HttpStatusCode.Found, response.StatusCode);
        AssertSingleWarning($"Redirect from <{StartUrl}> to <{new Uri(location)}> not followed: {reason}.");
    }

    [TestMethod]
    public async Task StopsFollowingAfterMaxRedirects()
    {
        var loop = mockHttp.When(StartUrl).Respond(_ => Redirect(HttpStatusCode.Found, StartUrl));

        using var response = await httpClient.GetAsync(new Uri(StartUrl));

        Assert.AreEqual(HttpStatusCode.Found, response.StatusCode);
        Assert.AreEqual(SameHostRedirectHandler.MaxRedirects + 1, mockHttp.GetMatchCount(loop));
        AssertSingleWarning("not followed: too many redirects.");
    }

    private void AssertSingleWarning(string messagePart)
    {
        var warnings = crawlerServices.GetFakeLogCollector().GetSnapshot()
            .Where(l => l.Level == LogLevel.Warning && l.Message.Contains(messagePart, StringComparison.Ordinal));
        Assert.AreEqual(1, warnings.Count(), $"Expected one warning containing \"{messagePart}\".");
    }

    private static HttpResponseMessage Redirect(HttpStatusCode statusCode, string location)
    {
        var response = new HttpResponseMessage(statusCode);
        response.Headers.Location = new Uri(location, UriKind.RelativeOrAbsolute);
        return response;
    }
}
