using System.Diagnostics.CodeAnalysis;
using System.Net;

namespace ModelRepoBrowser.Crawler;

/// <summary>
/// Follows redirects of GET and HEAD requests while they stay on the host and port of the request.
/// </summary>
/// <remarks>
/// It takes the place of the primary handler's own redirect handling, which follows redirects to any host: a compromised
/// repository could otherwise redirect a download to an internal address or service. A redirect is followed only to the
/// same host and port, with one exception: http on its default port 80 may be upgraded to https on its default port 443.
/// A redirect to another host or port, to a scheme other than http or https, from https to http, or with an invalid
/// Location header is not followed. It reaches the caller as it is, so the caller sees a status code that does not
/// indicate success.
/// </remarks>
internal sealed class SameHostRedirectHandler : DelegatingHandler
{
    /// <summary>
    /// Most redirects followed for one request: enough for http to https followed by a moved path, with room to spare.
    /// </summary>
    internal const int MaxRedirects = 5;

    private readonly ILogger<SameHostRedirectHandler> logger;

    public SameHostRedirectHandler(ILogger<SameHostRedirectHandler> logger)
    {
        this.logger = logger;
    }

    /// <inheritdoc />
    protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
    {
        var response = await base.SendAsync(request, cancellationToken).ConfigureAwait(false);
        for (var redirectCount = 0; TryGetRedirectLocation(request, response, out var requestUri, out var location); redirectCount++)
        {
            if (!TryAcceptRedirect(request.Method, requestUri, location, redirectCount, out var target, out var rejectionReason))
            {
                logger.LogWarning("Redirect from <{RequestUri}> to <{RedirectUri}> not followed: {Reason}.", requestUri, target ?? location, rejectionReason);
                return response;
            }

            response.Dispose();
            request.RequestUri = target;
            response = await base.SendAsync(request, cancellationToken).ConfigureAwait(false);
        }

        return response;
    }

    private static bool TryGetRedirectLocation(
        HttpRequestMessage request,
        HttpResponseMessage response,
        [NotNullWhen(true)] out Uri? requestUri,
        [NotNullWhen(true)] out Uri? location)
    {
        requestUri = request.RequestUri;
        location = response.Headers.Location;
        return requestUri is not null && location is not null && IsRedirect(response.StatusCode);
    }

    /// <summary>
    /// Resolves <paramref name="location"/> against <paramref name="requestUri"/> and decides whether to follow it. An
    /// invalid location is refused like any other redirect, so a bad header fails one request rather than the crawl.
    /// </summary>
    private static bool TryAcceptRedirect(
        HttpMethod method,
        Uri requestUri,
        Uri location,
        int redirectCount,
        [NotNullWhen(true)] out Uri? target,
        [NotNullWhen(false)] out string? rejectionReason)
    {
        if (!Uri.TryCreate(requestUri, location, out target))
        {
            rejectionReason = "the Location header is not a valid URI";
            return false;
        }

        rejectionReason = GetRejectionReason(method, requestUri, target, redirectCount);
        return rejectionReason is null;
    }

    private static bool IsRedirect(HttpStatusCode statusCode)
        => statusCode is HttpStatusCode.MovedPermanently
            or HttpStatusCode.Found
            or HttpStatusCode.SeeOther
            or HttpStatusCode.TemporaryRedirect
            or HttpStatusCode.PermanentRedirect;

    private static string? GetRejectionReason(HttpMethod method, Uri requestUri, Uri target, int redirectCount)
    {
        if (redirectCount >= MaxRedirects)
            return "too many redirects";

        if (method != HttpMethod.Get && method != HttpMethod.Head)
            return "only GET and HEAD requests are redirected";

        if (!target.IsHttpOrHttps())
            return "only http and https are allowed";

        if (!string.Equals(requestUri.IdnHost, target.IdnHost, StringComparison.OrdinalIgnoreCase))
            return "the target is on another host";

        if (requestUri.Scheme == Uri.UriSchemeHttps && target.Scheme == Uri.UriSchemeHttp)
            return "https is not downgraded to http";

        if (requestUri.Port != target.Port && !IsUpgradeBetweenDefaultPorts(requestUri, target))
            return "the target is on another port";

        return null;
    }

    /// <summary>
    /// Whether the redirect upgrades http on its default port 80 to https on its default port 443.
    /// </summary>
    private static bool IsUpgradeBetweenDefaultPorts(Uri requestUri, Uri target)
        => requestUri.Scheme == Uri.UriSchemeHttp && requestUri.IsDefaultPort
            && target.Scheme == Uri.UriSchemeHttps && target.IsDefaultPort;
}
