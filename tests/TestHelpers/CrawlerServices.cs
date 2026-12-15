using Microsoft.Extensions.DependencyInjection;
using ModelRepoBrowser.Crawler;

namespace ModelRepoBrowser.TestHelpers;

/// <summary>
/// Builds the crawler's service registration with a test handler in place of the network, so tests exercise the
/// production <see cref="HttpClient"/> configuration and handler pipeline.
/// </summary>
internal static class CrawlerServices
{
    /// <summary>
    /// Builds the crawler's services with <paramref name="primaryHandler"/> answering its requests.
    /// </summary>
    /// <param name="primaryHandler">The handler that answers the requests in place of the network.</param>
    /// <param name="configureClient">Changes to the crawler's <see cref="HttpClient"/>, applied after its own configuration.</param>
    /// <returns>The service provider. Its logs are in its <see cref="Microsoft.Extensions.Logging.Testing.FakeLogCollector"/>.</returns>
    public static ServiceProvider Build(HttpMessageHandler primaryHandler, Action<HttpClient>? configureClient = null)
    {
        var services = new ServiceCollection()
            .AddFakeLogging()
            .AddRepositoryCrawler();

        var httpClientBuilder = services
            .AddHttpClient(RepositoryCrawlerServiceCollectionExtensions.HttpClientName)
            .ConfigurePrimaryHttpMessageHandler(() => primaryHandler);
        if (configureClient is not null)
        {
            httpClientBuilder.ConfigureHttpClient(configureClient);
        }

        return services.BuildServiceProvider();
    }
}
