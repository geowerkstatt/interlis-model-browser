using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Microsoft.EntityFrameworkCore.Storage;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Logging.Testing;
using Microsoft.VisualStudio.TestTools.UnitTesting;

namespace ModelRepoBrowser;

[TestClass]
public class DatabaseSchemaExtensionsTest
{
    private const string ExistingFileMD5 = "0123456789abcdef0123456789abcdef";

    public TestContext TestContext { get; set; }

    [TestMethod]
    public void ModelHasNoChangesWithoutMigration()
    {
        using var context = ContextFactory.CreateContext();

        Assert.IsFalse(
            context.Database.HasPendingModelChanges(),
            "The data model has changes that no migration covers. Add a migration with: dotnet ef migrations add <Name> --project src --startup-project src");
    }

    [TestMethod]
    public async Task UpdateSchemaCreatesMissingDatabase()
    {
        await using var context = ContextFactory.CreateContextForDatabase("no_database");

        await context.UpdateSchemaAsync(new FakeLogger(), TestContext.CancellationToken);

        await AssertAllMigrationsAppliedAsync(context);
    }

    [TestMethod]
    public async Task UpdateSchemaTakesOverSchemaWithoutMigrationHistory()
    {
        await using (var previousContext = ContextFactory.CreateContextForDatabase("schema_without_history"))
        {
            await CreateSchemaWithoutMigrationHistoryAsync(previousContext);
            await InsertExistingFileAsync(previousContext);
        }

        await using var context = ContextFactory.CreateContextForDatabase("schema_without_history");
        var logger = new FakeLogger();

        await context.UpdateSchemaAsync(logger, TestContext.CancellationToken);

        await AssertAllMigrationsAppliedAsync(context);
        await AssertExistingFileKeptAsync(context);
        Assert.AreEqual(1, logger.Collector.GetSnapshot().Count(l => l.Level == LogLevel.Information && l.Message.Contains("Took over the existing database schema", StringComparison.Ordinal)));
    }

    [TestMethod]
    public async Task UpdateSchemaRunsAllMigrationsWhenOnlyHistoryExists()
    {
        await using (var previousContext = ContextFactory.CreateContextForDatabase("only_history"))
        {
            await previousContext.GetService<IRelationalDatabaseCreator>().CreateAsync(TestContext.CancellationToken);
            await previousContext.GetService<IHistoryRepository>().CreateIfNotExistsAsync(TestContext.CancellationToken);
        }

        await using var context = ContextFactory.CreateContextForDatabase("only_history");
        var logger = new FakeLogger();

        await context.UpdateSchemaAsync(logger, TestContext.CancellationToken);

        await AssertAllMigrationsAppliedAsync(context);
        Assert.IsFalse(await context.InterlisFiles.AnyAsync(TestContext.CancellationToken));
        Assert.AreEqual(0, logger.Collector.Count);
    }

    [TestMethod]
    public async Task UpdateSchemaKeepsUpToDateDatabase()
    {
        await using (var previousContext = ContextFactory.CreateContextForDatabase("up_to_date"))
        {
            await previousContext.UpdateSchemaAsync(new FakeLogger(), TestContext.CancellationToken);
            await InsertExistingFileAsync(previousContext);
        }

        await using var context = ContextFactory.CreateContextForDatabase("up_to_date");
        var logger = new FakeLogger();

        await context.UpdateSchemaAsync(logger, TestContext.CancellationToken);

        await AssertAllMigrationsAppliedAsync(context);
        await AssertExistingFileKeptAsync(context);
        Assert.AreEqual(0, logger.Collector.Count);
    }

    /// <summary>
    /// Leaves the database as <c>EnsureCreated</c> did before the app used migrations: with the schema of the first
    /// migration and without a migration history.
    /// </summary>
    private async Task CreateSchemaWithoutMigrationHistoryAsync(RepoBrowserContext context)
    {
        var firstMigrationId = context.Database.GetMigrations().First();
        await context.GetService<IMigrator>().MigrateAsync(firstMigrationId, TestContext.CancellationToken);
        await context.Database.ExecuteSqlRawAsync("""DROP TABLE "__EFMigrationsHistory";""", TestContext.CancellationToken);
    }

    // Raw SQL against the schema of the first migration, which never changes, so later migrations cannot break the insert.
    private async Task InsertExistingFileAsync(RepoBrowserContext context) =>
        await context.Database.ExecuteSqlAsync(
            $"""INSERT INTO "InterlisFiles" ("MD5", "Content") VALUES ({ExistingFileMD5}, 'MODEL Existing = END Existing.');""",
            TestContext.CancellationToken);

    private async Task AssertExistingFileKeptAsync(RepoBrowserContext context) =>
        Assert.IsTrue(await context.InterlisFiles.AnyAsync(f => f.MD5 == ExistingFileMD5, TestContext.CancellationToken));

    private async Task AssertAllMigrationsAppliedAsync(RepoBrowserContext context)
    {
        var appliedMigrations = await context.Database.GetAppliedMigrationsAsync(TestContext.CancellationToken);
        CollectionAssert.AreEqual(context.Database.GetMigrations().ToList(), appliedMigrations.ToList());
    }
}
