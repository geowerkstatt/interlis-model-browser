namespace ModelRepoBrowser.Crawler;

/// <summary>
/// Registers the <see cref="IRepositoryCrawler"/> and the <see cref="HttpClient"/> it uses.
/// </summary>
/// <remarks>
/// The crawler fetches files from every repository in the public INTERLIS repository tree, and any of them may be
/// compromised. Its client therefore limits how long a request may take and how large a response may be, and it
/// follows redirects only within the requested host and port, so a repository cannot redirect a download to another
/// address. This is a second layer only: a repository can also list an internal address directly as a subsidiary
/// site, so keeping the crawler away from internal addresses needs an egress restriction where the app is deployed,
/// such as a network policy.
/// </remarks>
public static class RepositoryCrawlerServiceCollectionExtensions
{
    /// <summary>
    /// Name of the <see cref="HttpClient"/> the crawler requests from <see cref="IHttpClientFactory"/>.
    /// </summary>
    internal const string HttpClientName = nameof(RepositoryCrawler);

    /// <summary>
    /// Largest response body accepted, in bytes. The largest repository index in the tree, the ilimodels.xml of
    /// models.geo.admin.ch, is about 1.3 MB, so a limit of 20 MiB leaves ample room for growth.
    /// </summary>
    internal const long MaxResponseContentBufferSize = 20 * 1024 * 1024;

    /// <summary>
    /// Time allowed to open a connection, including the TLS handshake. Without it, an unreachable host holds a
    /// request until the operating system gives up, which can take minutes.
    /// </summary>
    internal static readonly TimeSpan ConnectTimeout = TimeSpan.FromSeconds(10);

    /// <summary>
    /// Time allowed for a whole request, including reading the response body. Thirty seconds lets a response of
    /// <see cref="MaxResponseContentBufferSize"/> arrive at under 1 MB/s, and bounds how long a repository that
    /// sends its response slowly can hold up the crawl.
    /// </summary>
    internal static readonly TimeSpan RequestTimeout = TimeSpan.FromSeconds(30);

    /// <summary>
    /// Adds the <see cref="IRepositoryCrawler"/> and its <see cref="HttpClient"/> to the <paramref name="services"/>.
    /// </summary>
    /// <param name="services">The <see cref="IServiceCollection"/> to add the crawler to.</param>
    /// <returns>The <paramref name="services"/>, for chaining.</returns>
    public static IServiceCollection AddRepositoryCrawler(this IServiceCollection services)
    {
        services.AddTransient<IRepositoryCrawler, RepositoryCrawler>();
        services.AddTransient<SameHostRedirectHandler>();
        services
            .AddHttpClient(HttpClientName, client =>
            {
                client.Timeout = RequestTimeout;
                client.MaxResponseContentBufferSize = MaxResponseContentBufferSize;
            })
            .UseSocketsHttpHandler((handler, _) =>
            {
                handler.ConnectTimeout = ConnectTimeout;
                handler.AllowAutoRedirect = false;
            })
            .AddHttpMessageHandler<SameHostRedirectHandler>();

        return services;
    }
}
