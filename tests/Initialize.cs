using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.VisualStudio.TestTools.UnitTesting;

namespace ModelRepoBrowser;

[TestClass]
public sealed class Initialize
{
    [AssemblyInitialize]
    public static async Task AssemblyInitialize(TestContext testContext)
    {
        await ContextFactory.StartDatabaseAsync(testContext.CancellationToken);

        await using var context = ContextFactory.CreateContext();
        await context.UpdateSchemaAsync(NullLogger.Instance, testContext.CancellationToken);
        context.SeedData();
    }

    [AssemblyCleanup]
    public static async Task AssemblyCleanup()
    {
        await ContextFactory.StopDatabaseAsync();
    }
}
