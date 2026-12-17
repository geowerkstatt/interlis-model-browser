using Microsoft.EntityFrameworkCore;
using Npgsql;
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

    /// <summary>
    /// Creates a context for the seeded test database.
    /// </summary>
    public static RepoBrowserContext CreateContext() => CreateContext(GetConnectionString());

    /// <summary>
    /// Creates a context for a separate database in the same container, for tests that need an empty or unseeded database.
    /// The database is not created; <see cref="DatabaseSchemaExtensions.UpdateSchemaAsync"/> creates it if needed.
    /// </summary>
    public static RepoBrowserContext CreateContextForDatabase(string databaseName)
    {
        var connectionString = new NpgsqlConnectionStringBuilder(GetConnectionString()) { Database = databaseName }.ConnectionString;
        return CreateContext(connectionString);
    }

    private static RepoBrowserContext CreateContext(string connectionString) =>
        new(new DbContextOptionsBuilder<RepoBrowserContext>().UseNpgsql(connectionString).Options);

    private static string GetConnectionString() =>
        databaseContainer?.GetConnectionString()
            ?? throw new InvalidOperationException($"The test database is not running. Call {nameof(StartDatabaseAsync)} first.");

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
