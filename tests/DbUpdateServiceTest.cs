using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Testing;
using Microsoft.VisualStudio.TestTools.UnitTesting;
using ModelRepoBrowser.Models;
using Moq;

namespace ModelRepoBrowser;

[TestClass]
public class DbUpdateServiceTest
{
    [TestMethod]
    public void GetTimeSpanUntilPreferedTime()
    {
        Assert.AreEqual(new TimeSpan(16, 23, 0), DbUpdateService.GetTimeSpanUntilPreferedTime(new DateTime(2022, 7, 26, 0, 0, 0), new TimeOnly(16, 23)));
        Assert.AreEqual(new TimeSpan(6, 8, 14), DbUpdateService.GetTimeSpanUntilPreferedTime(new DateTime(2022, 7, 26, 10, 14, 46), new TimeOnly(16, 23)));
        Assert.AreEqual(new TimeSpan(24, 0, 0), DbUpdateService.GetTimeSpanUntilPreferedTime(new DateTime(2022, 7, 26, 16, 23, 0), new TimeOnly(16, 23)));
        Assert.AreEqual(new TimeSpan(20, 54, 22), DbUpdateService.GetTimeSpanUntilPreferedTime(new DateTime(2022, 7, 26, 19, 28, 38), new TimeOnly(16, 23)));
        Assert.AreEqual(new TimeSpan(4, 31, 22), DbUpdateService.GetTimeSpanUntilPreferedTime(new DateTime(2022, 7, 26, 19, 28, 38), new TimeOnly(0, 0)));
    }

    [TestMethod]
    [DataRow("0")]
    [DataRow("-30")]
    public void RetentionDaysNotPositiveThrows(string retentionDays)
    {
        // Arrange
        var configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?> { [DbUpdateService.SearchQueryRetentionDaysKey] = retentionDays })
            .Build();

        // Act and Assert
        Assert.ThrowsExactly<InvalidOperationException>(() => new DbUpdateService(
            Mock.Of<IServiceScopeFactory>(), new FakeLogger<DbUpdateService>(), configuration, new DbUpdateServiceHealthCheck()));
    }

    [TestMethod]
    public async Task DeleteSearchQueriesBeforeKeepsNewerQueries()
    {
        // Arrange: a cutoff long ago, so the queries that other tests write stay untouched.
        using var context = ContextFactory.CreateContext();
        var cutoff = new DateTime(2001, 6, 1, 0, 0, 0, DateTimeKind.Utc);
        var expiredQuery = $"expired {Guid.NewGuid()}";
        var keptQuery = $"kept {Guid.NewGuid()}";
        context.SearchQueries.AddRange(
            new SearchQuery { Query = expiredQuery, SearchedAt = cutoff.AddDays(-1) },
            new SearchQuery { Query = keptQuery, SearchedAt = cutoff.AddDays(1) });
        await context.SaveChangesAsync();

        // Act
        var deletedCount = await DbUpdateService.DeleteSearchQueriesBefore(context, cutoff, CancellationToken.None);

        // Assert
        Assert.AreEqual(1, deletedCount);
        Assert.IsFalse(await context.SearchQueries.AnyAsync(q => q.Query == expiredQuery));
        Assert.IsTrue(await context.SearchQueries.AnyAsync(q => q.Query == keptQuery));

        await context.SearchQueries.Where(q => q.Query == keptQuery).ExecuteDeleteAsync();
    }
}
