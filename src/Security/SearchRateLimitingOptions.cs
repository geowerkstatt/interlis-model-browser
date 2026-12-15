using System.Threading.RateLimiting;

namespace ModelRepoBrowser.Security;

/// <summary>
/// The rate limits of the search endpoints, see <see cref="SearchRateLimiting"/>.
/// </summary>
/// <remarks>
/// The limits apply per client address, and many users of one organization may share one address. So
/// they only stop floods: the search field never reaches them, however fast its user types.
/// </remarks>
public class SearchRateLimitingOptions
{
    public const string SectionName = "RateLimiting";

    /// <summary>
    /// The limit of <c>GET /search</c>, which writes a row to the database on each call.
    /// </summary>
    public TokenBucketLimit Search { get; set; } = new() { BurstLimit = 60, PermitsPerMinute = 60 };

    /// <summary>
    /// The limit of <c>GET /search/suggest</c>, which the search field calls on every keystroke from the
    /// third character on.
    /// </summary>
    public TokenBucketLimit Suggest { get; set; } = new() { BurstLimit = 200, PermitsPerMinute = 600 };
}

/// <summary>
/// A token bucket: a client may send <see cref="BurstLimit"/> requests at once, and then on average
/// <see cref="PermitsPerMinute"/> requests each minute.
/// </summary>
public class TokenBucketLimit
{
    public int BurstLimit { get; set; }

    public int PermitsPerMinute { get; set; }

    internal void Validate(string configurationPath)
    {
        if (BurstLimit <= 0 || PermitsPerMinute <= 0)
        {
            throw new InvalidOperationException($"{configurationPath}:{nameof(BurstLimit)} and {configurationPath}:{nameof(PermitsPerMinute)} must be positive.");
        }
    }

    internal TokenBucketRateLimiterOptions ToLimiterOptions() => new()
    {
        TokenLimit = BurstLimit,
        TokensPerPeriod = 1,
        ReplenishmentPeriod = TimeSpan.FromMinutes(1) / PermitsPerMinute,
        QueueLimit = 0,
        AutoReplenishment = true,
    };
}
