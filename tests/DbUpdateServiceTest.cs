using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Testing;
using Microsoft.VisualStudio.TestTools.UnitTesting;
using ModelRepoBrowser.Crawler;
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
    public async Task StoppingTheServiceCancelsTheCrawlAndSkipsTheImport()
    {
        var crawlStarted = new TaskCompletionSource<CancellationToken>(TaskCreationOptions.RunContinuationsAsynchronously);
        var crawler = new Mock<IRepositoryCrawler>(MockBehavior.Strict);
        crawler
            .Setup(c => c.CrawlModelRepositories(It.IsAny<RepositoryCrawlerOptions>(), It.IsAny<CancellationToken>()))
            .Returns(async (RepositoryCrawlerOptions _, CancellationToken cancellationToken) =>
            {
                crawlStarted.SetResult(cancellationToken);
                await Task.Delay(Timeout.Infinite, cancellationToken);
                return new Dictionary<string, Repository>();
            });

        // No RepoBrowserContext is registered: an import after the cancelled crawl fails the service instead of cancelling it.
        using var services = new ServiceCollection()
            .AddScoped(_ => crawler.Object)
            .BuildServiceProvider();
        var configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?> { ["Crawler:RootRepositoryUri"] = "https://models.interlis.testdata" })
            .Build();
        using var service = new DbUpdateService(
            services.GetRequiredService<IServiceScopeFactory>(),
            new FakeLogger<DbUpdateService>(),
            configuration,
            new DbUpdateServiceHealthCheck());

        await service.StartAsync(CancellationToken.None);
        var crawlCancellationToken = await crawlStarted.Task.WaitAsync(TimeSpan.FromSeconds(10));
        await service.StopAsync(CancellationToken.None).WaitAsync(TimeSpan.FromSeconds(10));

        Assert.IsTrue(crawlCancellationToken.IsCancellationRequested);
        Assert.IsNotNull(service.ExecuteTask);
        Assert.IsTrue(service.ExecuteTask.IsCanceled, $"The service ended {service.ExecuteTask.Status}: {service.ExecuteTask.Exception}");
        crawler.Verify(c => c.FetchInterlisFiles(It.IsAny<IEnumerable<InterlisFile>>(), It.IsAny<IEnumerable<Repository>>(), It.IsAny<CancellationToken>()), Times.Never);
    }
}
