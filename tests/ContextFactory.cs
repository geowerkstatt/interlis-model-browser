using Microsoft.EntityFrameworkCore;
using Testcontainers.PostgreSql;

namespace ModelRepoBrowser;

/// <summary>
/// Creates contexts for a PostgreSQL container that lives for one test run, so the tests never touch
/// a local development database.
/// </summary>
internal static class ContextFactory
{
    private static PostgreSqlContainer? databaseContainer;

    public static async Task StartDatabaseAsync(CancellationToken cancellationToken)
    {
        var postgresImage = await ReadPostgresImageFromComposeAsync(cancellationToken);
        databaseContainer = new PostgreSqlBuilder(postgresImage).Build();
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

    // Dependabot keeps the image of the db service in docker-compose.yml up to date, so the tests
    // follow it instead of pinning a Postgres version of their own.
    private static async Task<string> ReadPostgresImageFromComposeAsync(CancellationToken cancellationToken)
    {
        var composeLines = await File.ReadAllLinesAsync(Path.Combine(AppContext.BaseDirectory, "docker-compose.yml"), cancellationToken);
        var imageLine = composeLines
            .SkipWhile(line => line != "  db:")
            .Skip(1)
            .TakeWhile(line => line.StartsWith("    ", StringComparison.Ordinal))
            .Select(line => line.Trim())
            .FirstOrDefault(line => line.StartsWith("image:", StringComparison.Ordinal))
            ?? throw new InvalidOperationException("docker-compose.yml defines no image for the db service.");

        return imageLine["image:".Length..].Trim().Trim('"', '\'');
    }
}
