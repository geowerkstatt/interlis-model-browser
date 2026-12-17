using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Microsoft.EntityFrameworkCore.Storage;

namespace ModelRepoBrowser;

public static class DatabaseSchemaExtensions
{
    /// <summary>
    /// Brings the database schema up to date by applying all pending migrations. Creates the database if it does not exist.
    /// </summary>
    /// <remarks>
    /// Before the app used migrations, it created the schema with <c>EnsureCreated</c>, which records no migration history.
    /// Such a database already has the schema of the first migration, so that migration is recorded as applied instead
    /// of run, and the existing data is kept.
    /// </remarks>
    /// <param name="context">The context of the database to update.</param>
    /// <param name="logger">Logs when an existing schema without migration history is taken over.</param>
    /// <param name="cancellationToken">Cancels the update.</param>
    public static async Task UpdateSchemaAsync(this RepoBrowserContext context, ILogger logger, CancellationToken cancellationToken)
    {
        if (await HasSchemaWithoutMigrationHistoryAsync(context, cancellationToken).ConfigureAwait(false))
        {
            var firstMigrationId = await RecordFirstMigrationAsAppliedAsync(context, cancellationToken).ConfigureAwait(false);
            if (logger.IsEnabled(LogLevel.Information))
            {
                logger.LogInformation("Took over the existing database schema without migration history as migration <{MigrationId}>.", firstMigrationId);
            }
        }

        await context.Database.MigrateAsync(cancellationToken).ConfigureAwait(false);
    }

    private static async Task<bool> HasSchemaWithoutMigrationHistoryAsync(RepoBrowserContext context, CancellationToken cancellationToken)
    {
        var databaseCreator = context.GetService<IRelationalDatabaseCreator>();

        return await databaseCreator.ExistsAsync(cancellationToken).ConfigureAwait(false)
            && await databaseCreator.HasTablesAsync(cancellationToken).ConfigureAwait(false)
            && !await TableExistsAsync(context, HistoryRepository.DefaultTableName, cancellationToken).ConfigureAwait(false);
    }

    // The Npgsql provider's IHistoryRepository.ExistsAsync always returns true, so the catalog is queried directly.
    private static async Task<bool> TableExistsAsync(RepoBrowserContext context, string tableName, CancellationToken cancellationToken)
    {
        return await context.Database
            .SqlQuery<bool>($"""SELECT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = current_schema() AND table_name = {tableName}) AS "Value" """)
            .SingleAsync(cancellationToken)
            .ConfigureAwait(false);
    }

    private static async Task<string> RecordFirstMigrationAsAppliedAsync(RepoBrowserContext context, CancellationToken cancellationToken)
    {
        var historyRepository = context.GetService<IHistoryRepository>();
        var firstMigrationId = context.Database.GetMigrations().First();

        await historyRepository.CreateIfNotExistsAsync(cancellationToken).ConfigureAwait(false);
        var insertScript = historyRepository.GetInsertScript(new HistoryRow(firstMigrationId, ProductInfo.GetVersion()));
        await context.Database.ExecuteSqlRawAsync(insertScript, cancellationToken).ConfigureAwait(false);

        return firstMigrationId;
    }
}
