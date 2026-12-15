using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.VisualStudio.TestTools.UnitTesting;
using ModelRepoBrowser.Controllers;
using System.Net;
using System.Reflection;
using System.Threading.RateLimiting;

namespace ModelRepoBrowser.Security;

[TestClass]
public class SearchRateLimitingTest
{
    [TestMethod]
    public void RejectsWithRetryAfterWhenBurstIsUsedUp()
    {
        // Arrange
        using var limiter = CreateLimiter("203.0.113.7", new TokenBucketLimit { BurstLimit = 3, PermitsPerMinute = 60 });

        // Act
        var accepted = Enumerable.Range(0, 3).Select(_ => limiter.AttemptAcquire().IsAcquired).ToList();
        using var rejected = limiter.AttemptAcquire();

        // Assert
        Assert.IsTrue(accepted.All(isAcquired => isAcquired));
        Assert.IsFalse(rejected.IsAcquired);
        Assert.IsTrue(rejected.TryGetMetadata(MetadataName.RetryAfter, out var retryAfter));
        Assert.IsTrue(retryAfter > TimeSpan.Zero);
    }

    [TestMethod]
    public void DefaultSuggestLimitAllowsFastTypist()
    {
        // Arrange: the search field asks for suggestions on every keystroke from the third character on,
        // so typing a 60 character model name sends 58 requests. Three of them without any pause:
        using var limiter = CreateLimiter("203.0.113.7", new SearchRateLimitingOptions().Suggest);
        var keystrokes = 3 * 58;

        // Act
        var accepted = Enumerable.Range(0, keystrokes).Count(_ => limiter.AttemptAcquire().IsAcquired);

        // Assert
        Assert.AreEqual(keystrokes, accepted);
    }

    [TestMethod]
    public void TwoClientsHaveSeparateLimits()
    {
        // Arrange
        var limit = new TokenBucketLimit { BurstLimit = 1, PermitsPerMinute = 60 };

        // Act
        var first = SearchRateLimiting.CreatePartition(CreateContext("203.0.113.7"), limit);
        var second = SearchRateLimiting.CreatePartition(CreateContext("203.0.113.8"), limit);

        // Assert
        Assert.AreNotEqual(first.PartitionKey, second.PartitionKey);
    }

    [TestMethod]
    [DataRow(60, 1000)]
    [DataRow(600, 100)]
    public void PermitsPerMinuteSetReplenishmentPeriod(int permitsPerMinute, int expectedMilliseconds)
    {
        // Act
        var options = new TokenBucketLimit { BurstLimit = 10, PermitsPerMinute = permitsPerMinute }.ToLimiterOptions();

        // Assert
        Assert.AreEqual(TimeSpan.FromMilliseconds(expectedMilliseconds), options.ReplenishmentPeriod);
        Assert.AreEqual(1, options.TokensPerPeriod);
        Assert.AreEqual(0, options.QueueLimit);
    }

    [TestMethod]
    [DataRow("RateLimiting:Search:PermitsPerMinute", "0")]
    [DataRow("RateLimiting:Suggest:BurstLimit", "-1")]
    public void LimitNotPositiveThrows(string key, string value)
    {
        // Arrange
        var configuration = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?> { [key] = value }).Build();

        // Act and Assert
        Assert.ThrowsExactly<InvalidOperationException>(() => new ServiceCollection().AddSearchRateLimiting(configuration));
    }

    [TestMethod]
    [DataRow(nameof(SearchController.Search), SearchRateLimiting.SearchPolicy)]
    [DataRow(nameof(SearchController.GetSearchSuggestions), SearchRateLimiting.SuggestPolicy)]
    public void SearchEndpointsHaveRateLimitPolicy(string action, string expectedPolicy)
    {
        // Act
        var attribute = typeof(SearchController).GetMethod(action)?.GetCustomAttribute<EnableRateLimitingAttribute>();

        // Assert
        Assert.AreEqual(expectedPolicy, attribute?.PolicyName);
    }

    private static RateLimiter CreateLimiter(string clientAddress, TokenBucketLimit limit)
    {
        var partition = SearchRateLimiting.CreatePartition(CreateContext(clientAddress), limit);
        return partition.Factory(partition.PartitionKey);
    }

    private static DefaultHttpContext CreateContext(string clientAddress)
    {
        var context = new DefaultHttpContext();
        context.Connection.RemoteIpAddress = IPAddress.Parse(clientAddress);
        return context;
    }
}
