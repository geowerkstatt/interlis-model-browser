using Microsoft.Extensions.DependencyInjection;
using Microsoft.VisualStudio.TestTools.UnitTesting;
using ModelRepoBrowser.Crawler;

namespace ModelRepoBrowser;

[TestClass]
public class RepositoryCrawlerServiceCollectionExtensionsTest
{
    [TestMethod]
    public void HttpClientHasTimeoutsAndResponseLimit()
    {
        using var services = new ServiceCollection().AddLogging().AddRepositoryCrawler().BuildServiceProvider();

        using var httpClient = services.GetRequiredService<IHttpClientFactory>().CreateClient(RepositoryCrawlerServiceCollectionExtensions.HttpClientName);

        Assert.AreEqual(RepositoryCrawlerServiceCollectionExtensions.RequestTimeout, httpClient.Timeout);
        Assert.AreEqual(RepositoryCrawlerServiceCollectionExtensions.MaxResponseContentBufferSize, httpClient.MaxResponseContentBufferSize);
    }

    [TestMethod]
    public void HandlerPipelineLeavesRedirectsToSameHostRedirectHandler()
    {
        using var services = new ServiceCollection().AddLogging().AddRepositoryCrawler().BuildServiceProvider();

        var handlers = GetHandlerChain(services
            .GetRequiredService<IHttpMessageHandlerFactory>()
            .CreateHandler(RepositoryCrawlerServiceCollectionExtensions.HttpClientName))
            .ToList();

        Assert.AreEqual(1, handlers.OfType<SameHostRedirectHandler>().Count());
        var primaryHandler = handlers[^1] as SocketsHttpHandler;
        Assert.IsNotNull(primaryHandler, $"The primary handler is a {handlers[^1].GetType().Name}, not a {nameof(SocketsHttpHandler)}.");
        Assert.IsFalse(primaryHandler.AllowAutoRedirect);
        Assert.AreEqual(RepositoryCrawlerServiceCollectionExtensions.ConnectTimeout, primaryHandler.ConnectTimeout);
    }

    [TestMethod]
    public void RegistersRepositoryCrawler()
    {
        using var services = new ServiceCollection().AddLogging().AddRepositoryCrawler().BuildServiceProvider();

        Assert.IsInstanceOfType<RepositoryCrawler>(services.GetRequiredService<IRepositoryCrawler>());
    }

    private static IEnumerable<HttpMessageHandler> GetHandlerChain(HttpMessageHandler outermostHandler)
    {
        for (HttpMessageHandler? handler = outermostHandler; handler is not null; handler = (handler as DelegatingHandler)?.InnerHandler)
        {
            yield return handler;
        }
    }
}
