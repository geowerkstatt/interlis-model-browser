using System.Diagnostics.CodeAnalysis;
using System.Net;

namespace ModelRepoBrowser.Crawler;

/// <summary>
/// Follows redirects of GET and HEAD requests while they stay on the host of the request.
/// </summary>
/// <remarks>
/// It takes the place of the primary handler's own redirect handling, which follows redirects to any host: a compromised
/// repository could otherwise redirect a download to an internal address. A redirect from http to https on the same host
/// is followed; one to another host, to a scheme other than http or https, or from https to http is not. A redirect that
/// is not followed reaches the caller as it is, so the caller sees a status code that does not indicate success.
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
        for (var redirectCount = 0; TryGetRedirect(request, response, out var requestUri, out var target); redirectCount++)
        {
            var rejectionReason = GetRejectionReason(request.Method, requestUri, target, redirectCount);
            if (rejectionReason is not null)
            {
                logger.LogWarning("Redirect from <{RequestUri}> to <{RedirectUri}> not followed: {Reason}.", requestUri, target, rejectionReason);
                return response;
            }

            response.Dispose();
            request.RequestUri = target;
            response = await base.SendAsync(request, cancellationToken).ConfigureAwait(false);
        }

        return response;
    }

    private static bool TryGetRedirect(
        HttpRequestMessage request,
        HttpResponseMessage response,
        [NotNullWhen(true)] out Uri? requestUri,
        [NotNullWhen(true)] out Uri? target)
    {
        requestUri = request.RequestUri;
        target = null;
        if (requestUri is null || !IsRedirect(response.StatusCode) || response.Headers.Location is not { } location)
        {
            return false;
        }

        target = location.IsAbsoluteUri ? location : new Uri(requestUri, location);
        return true;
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

        return null;
    }
}
