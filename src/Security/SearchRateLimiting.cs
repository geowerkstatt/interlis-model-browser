using Microsoft.AspNetCore.RateLimiting;
using System.Globalization;
using System.Threading.RateLimiting;

namespace ModelRepoBrowser.Security;

/// <summary>
/// Limits the requests to the search endpoints per client. Both endpoints are public and run queries over
/// all models, and every search writes a row to <see cref="RepoBrowserContext.SearchQueries"/>.
/// </summary>
/// <remarks>
/// The client is the remote address after the forwarded headers middleware, see
/// <see cref="ForwardedHeadersExtensions"/>. A rejected request gets status 429 and a <c>Retry-After</c> header.
/// </remarks>
public static class SearchRateLimiting
{
    public const string SearchPolicy = "search";
    public const string SuggestPolicy = "suggest";

    /// <summary>
    /// Registers the policies <see cref="SearchPolicy"/> and <see cref="SuggestPolicy"/> with the limits
    /// from the configuration section <see cref="SearchRateLimitingOptions.SectionName"/>.
    /// </summary>
    /// <exception cref="InvalidOperationException">A configured limit is not positive.</exception>
    public static IServiceCollection AddSearchRateLimiting(this IServiceCollection services, IConfiguration configuration)
    {
        var options = configuration.GetSection(SearchRateLimitingOptions.SectionName).Get<SearchRateLimitingOptions>() ?? new SearchRateLimitingOptions();
        options.Search.Validate($"{SearchRateLimitingOptions.SectionName}:{nameof(options.Search)}");
        options.Suggest.Validate($"{SearchRateLimitingOptions.SectionName}:{nameof(options.Suggest)}");

        return services.AddRateLimiter(limiter =>
        {
            limiter.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
            limiter.OnRejected = AddRetryAfterHeader;
            limiter.AddPolicy(SearchPolicy, context => CreatePartition(context, options.Search));
            limiter.AddPolicy(SuggestPolicy, context => CreatePartition(context, options.Suggest));
        });
    }

    internal static RateLimitPartition<string> CreatePartition(HttpContext context, TokenBucketLimit limit) =>
        RateLimitPartition.GetTokenBucketLimiter(
            ClientPartitionKey.From(context.Connection.RemoteIpAddress),
            _ => limit.ToLimiterOptions());

    private static ValueTask AddRetryAfterHeader(OnRejectedContext context, CancellationToken cancellationToken)
    {
        if (context.Lease.TryGetMetadata(MetadataName.RetryAfter, out var retryAfter))
        {
            context.HttpContext.Response.Headers.RetryAfter = Math.Ceiling(retryAfter.TotalSeconds).ToString(CultureInfo.InvariantCulture);
        }

        return ValueTask.CompletedTask;
    }
}
