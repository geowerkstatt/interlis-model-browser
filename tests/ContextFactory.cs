using Microsoft.EntityFrameworkCore;
using Testcontainers.PostgreSql;

namespace ModelRepoBrowser;

/// <summary>
/// Creates contexts for a PostgreSQL container that lives for one test run, so the tests never touch
/// a local development database.
/// </summary>
internal static class ContextFactory
{
    // Same major version as production.
    private const string PostgresImage = "postgres:18";

    private static PostgreSqlContainer? databaseContainer;

    public static async Task StartDatabaseAsync(CancellationToken cancellationToken)
    {
        databaseContainer = new PostgreSqlBuilder(PostgresImage).Build();
        await databaseContainer.StartAsync(cancellationToken);
    }

    public static async Task StopDatabaseAsync()
    {
        if (databaseContainer is not null)
        {
            await databaseContainer.DisposeAsync();
        }
    }

    public static RepoBrowserContext CreateContext()
    {
        var connectionString = databaseContainer?.GetConnectionString()
            ?? throw new InvalidOperationException($"The test database is not running. Call {nameof(StartDatabaseAsync)} first.");

        return new RepoBrowserContext(
            new DbContextOptionsBuilder<RepoBrowserContext>().UseNpgsql(connectionString).Options);
    }
}
