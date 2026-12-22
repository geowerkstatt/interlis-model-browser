using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ModelRepoBrowser.Models;
using ModelRepoBrowser.Search;
using Swashbuckle.AspNetCore.Annotations;

namespace ModelRepoBrowser.Controllers;

[ApiController]
[Route("[controller]")]
public class SearchController : ControllerBase
{
    private const int MaxSuggestions = 10;

    private readonly ILogger<SearchController> logger;
    private readonly RepoBrowserContext context;

    public SearchController(ILogger<SearchController> logger, RepoBrowserContext context)
    {
        this.logger = logger;
        this.context = context;
    }

    /// <summary>
    /// Search the Model Repositories for Models that match every term of the <paramref name="query"/>
    /// in their Name, Version, File path, Title, short description, Tags or referenced models (as a whole value). If a term matches
    /// the identifier or title of a catalog, the models it references count as matches for that term.
    /// Search results can be limited by additionally supplying one or multiple filter parameters:
    /// <paramref name="repositoryNames"/>, <paramref name="issuers"/>, <paramref name="schemaLanguages"/>, <paramref name="dependsOnModels"/>, <paramref name="publishedFrom"/>, <paramref name="publishedTo"/>.
    /// </summary>
    /// <param name="query" example="kgdm">The text to search for. Words separated by spaces must all match, in any order and in any of the searched fields; text in double quotes is searched as one phrase. Accents do not matter, so amenagement also finds aménagement, and ä, ö and ü also match ae, oe and ue, and the other way round. At most 10 words or phrases are used.</param>
    /// <param name="repositoryNames" example='["models.geo.admin.ch", "models.geo.bl.ch"]'>The names of the repositories in which to search. Only the models of these repositories are returned, not those of their parent or subsidiary repositories.</param>
    /// <param name="issuers" example='["http://www.interlis.ch/models","http://www.geo.admin.ch", "http://models.geo.bl.ch/AfW"]'>The issuers to filter the found models by.</param>
    /// <param name="schemaLanguages" example='["ili1","ili2_2","ili2_3" "ili2_4"]'>The schemaLanguages to filter the found models by.</param>
    /// <param name="dependsOnModels" example='["CHAdminCodes_V1", "GeometryCHLV95_V1"]'>The dependsOnModels list to filter the found models by.</param>
    /// <param name="publishedFrom">The search result contains only models that were published after this date.</param>
    /// <param name="publishedTo">The search result contains only models that were published before this date.</param>
    /// <param name="cancellationToken">Cancels the search when the client disconnects.</param>
    /// <returns>
    /// The root of the <see cref="Repository"/> tree or <c>null</c> if no <see cref="Model"/>
    /// matched the <paramref name="query"/> and the filters. The Repositories contain only <see cref="Model"/>s
    /// that matched the <paramref name="query"/> and the filters; the tree keeps only the repositories that contain
    /// such a model and the repositories on the way to them from the root.
    /// </returns>
    [HttpGet]
    [SwaggerResponse(StatusCodes.Status200OK, "The INTERLIS repository tree from the root, with the models that match the search and the filters. With repositoryNames, only the named repositories hold models.", typeof(Repository), ContentTypes = new[] { "application/json" })]
    [SwaggerResponse(StatusCodes.Status204NoContent, "No INTERLIS model matches the search and the filters. No repository tree returned.", ContentTypes = new[] { "application/json" })]
    [SwaggerResponse(StatusCodes.Status400BadRequest, "The server cannot process the request due to invalid or malformed request.", typeof(ProblemDetails), ContentTypes = new[] { "application/json" })]
    public async Task<Repository?> Search(
        [FromQuery] string? query,
        [FromQuery] string[]? repositoryNames = null,
        [FromQuery] string[]? issuers = null,
        [FromQuery] string[]? schemaLanguages = null,
        [FromQuery] string[]? dependsOnModels = null,
        [FromQuery] DateOnly? publishedFrom = null,
        [FromQuery] DateOnly? publishedTo = null,
        CancellationToken cancellationToken = default)
    {
        if (logger.IsEnabled(LogLevel.Information))
        {
            logger.LogInformation("Search with query <{SearchQuery}>", query.EscapeNewLines());
        }

        var trimmedQuery = string.IsNullOrEmpty(query) ? "" : query.Trim();

        try
        {
            context.SearchQueries.Add(new()
            {
                Query = trimmedQuery,
                SearchedAt = DateTime.UtcNow,
                Language = Request?.GetTypedHeaders().AcceptLanguage
                    .OrderByDescending(l => l.Quality ?? 1.0)
                    .FirstOrDefault()?.Value.Value,
            });
            context.SaveChanges();
        }
        catch (DbUpdateException ex)
        {
            logger.LogWarning(ex, "Writing query <{SearchQuery}> to the database log failed.", trimmedQuery.EscapeNewLines());
        }

        var search = await ModelSearch.CreateAsync(context, trimmedQuery, cancellationToken).ConfigureAwait(false);
        var repositories = await SearchRepositories(search, issuers, schemaLanguages, dependsOnModels, publishedFrom, publishedTo, cancellationToken).ConfigureAwait(false);

        var foundModels = repositories.Values.SelectMany(r => r.Models).ToList();
        var modelIdsFoundOnlyViaReferencedModels = await search
            .ModelIdsFoundOnlyViaReferencedModelsAsync(context.Models, foundModels.Select(m => m.Id).ToList(), cancellationToken)
            .ConfigureAwait(false);
        foreach (var model in foundModels)
        {
            model.IsDependOnModelResult = modelIdsFoundOnlyViaReferencedModels.Contains(model.Id);
        }

        // Create repository tree
        foreach (var repository in repositories.Values)
        {
            repository.SubsidiarySites = repository.SubsidiarySites.Select(c => repositories[c.HostNameId]).ToHashSet();
        }

        RemoveModelsOutside(repositoryNames, repositories.Values);

        var root = repositories.Values.SingleOrDefault(r => r.ParentSites.Count == 0);
        if (root != null && PruneEmptyRepositories(root))
        {
            return root;
        }
        else
        {
            return null;
        }
    }

    /// <summary>
    /// Empties the models of every repository whose name is not one of the <paramref name="repositoryNames"/>,
    /// parent and subsidiary repositories of a named one included. Without names all models stay.
    /// </summary>
    private static void RemoveModelsOutside(string[]? repositoryNames, IEnumerable<Repository> repositories)
    {
        if (repositoryNames is null || repositoryNames.All(string.IsNullOrEmpty))
        {
            return;
        }

        foreach (var repository in repositories.Where(r => !repositoryNames.Contains(r.Name)))
        {
            repository.Models.Clear();
        }
    }

    /// <summary>
    /// Get search query suggestions based on <paramref name="query"/>.
    /// </summary>
    /// <param name="query" example="kgdm">The text to search for. Words separated by spaces must all match, in any order and in any of the searched fields; text in double quotes is searched as one phrase. Accents do not matter, so amenagement also finds aménagement, and ä, ö and ü also match ae, oe and ue, and the other way round. At most 10 words or phrases are used.</param>
    /// <param name="repositoryNames" example='["models.geo.admin.ch", "models.geo.bl.ch"]'>The names of the repositories in which to search. Only the models of these repositories are suggested, not those of their parent or subsidiary repositories.</param>
    /// <param name="issuers" example='["http://www.interlis.ch/models","http://www.geo.admin.ch", "http://models.geo.bl.ch/AfW"]'>The issuers to filter the found models by.</param>
    /// <param name="schemaLanguages" example='["ili1","ili2_2","ili2_3" "ili2_4"]'>The schemaLanguages to filter the found models by.</param>
    /// <param name="dependsOnModels" example='["CHAdminCodes_V1", "GeometryCHLV95_V1"]'>The dependsOnModels list to filter the found models by.</param>
    /// <param name="cancellationToken">Cancels the search when the client disconnects.</param>
    /// <returns>
    /// At most 10 distinct <see cref="Model.Name"/>s of the models matching the <paramref name="query"/>: names that start
    /// with the <paramref name="query"/> first, then the others in alphabetical order, both ignoring upper and lower case.
    /// </returns>
    [HttpGet("suggest")]
    [SwaggerResponse(StatusCodes.Status200OK, "At most 10 distinct names of INTERLIS models matching the search: names that start with the query first, then the others in alphabetical order, both ignoring upper and lower case.", typeof(IEnumerable<string>), ContentTypes = new[] { "application/json" })]
    [SwaggerResponse(StatusCodes.Status204NoContent, "No INTERLIS model matching the search query exists. Nothing returned.", ContentTypes = new[] { "application/json" })]
    [SwaggerResponse(StatusCodes.Status400BadRequest, "The server cannot process the request due to invalid or malformed request.", typeof(ProblemDetails), ContentTypes = new[] { "application/json" })]
    public async Task<IEnumerable<string>> GetSearchSuggestions([FromQuery] string? query, [FromQuery] string[]? repositoryNames = null, [FromQuery] string[]? issuers = null, [FromQuery] string[]? schemaLanguages = null, [FromQuery] string[]? dependsOnModels = null, CancellationToken cancellationToken = default)
    {
        if (logger.IsEnabled(LogLevel.Debug))
        {
            logger.LogDebug("Get search options for <{SearchQuery}>", query.EscapeNewLines());
        }

        var trimmedQuery = query?.Trim();
        if (string.IsNullOrEmpty(trimmedQuery))
        {
            return Enumerable.Empty<string>();
        }

        var search = await ModelSearch.CreateAsync(context, trimmedQuery, cancellationToken).ConfigureAwait(false);
        if (!search.HasTerms)
        {
            return Enumerable.Empty<string>();
        }

        var repositories = await SearchRepositories(search, issuers, schemaLanguages, dependsOnModels, cancellationToken: cancellationToken).ConfigureAwait(false);
        RemoveModelsOutside(repositoryNames, repositories.Values);

        return repositories
            .Values
            .SelectMany(r => r.Models)
            .Select(m => m.Name)
            .Distinct(StringComparer.Ordinal)
            .OrderByDescending(name => name.StartsWith(trimmedQuery, StringComparison.OrdinalIgnoreCase))
            .ThenBy(name => name, StringComparer.OrdinalIgnoreCase)
            .Take(MaxSuggestions)
            .ToList();
    }

    private Task<Dictionary<string, Repository>> SearchRepositories(ModelSearch search, string[]? issuers = null, string[]? schemaLanguages = null, string[]? dependsOnModels = null, DateOnly? publishedFrom = null, DateOnly? publishedTo = null, CancellationToken cancellationToken = default)
    {
        if (schemaLanguages != null && schemaLanguages.All(string.IsNullOrEmpty)) schemaLanguages = null;
        if (dependsOnModels != null && dependsOnModels.All(string.IsNullOrEmpty)) dependsOnModels = null;
        if (issuers != null && issuers.All(string.IsNullOrEmpty)) issuers = null;

        var matchingModelIds = search.MatchingModelIds(context.Models);

#pragma warning disable CS8604 // Possible null reference argument.
        return context.Repositories
            .Include(r => r.SubsidiarySites)
            .Include(r => r.ParentSites)
            .Include(r => r.Models
                .Where(m => schemaLanguages == null || schemaLanguages.Any(s => m.SchemaLanguage == s))
                .Where(m => dependsOnModels == null || dependsOnModels.Any(d => m.DependsOnModel.Contains(d)))
                .Where(m => issuers == null || issuers.Any(i => m.Issuer == i))
                .Where(m => m.PublishingDate == null || publishedFrom == null || DateOnly.FromDateTime(m.PublishingDate.Value) >= publishedFrom)
                .Where(m => m.PublishingDate == null || publishedTo == null || DateOnly.FromDateTime(m.PublishingDate.Value) <= publishedTo)
                .Where(m => !EF.Functions.ILike(m.File, "obsolete/%"))
                .Where(m => matchingModelIds.Contains(m.Id)))
            .AsNoTracking()
            .ToDictionaryAsync(r => r.HostNameId, cancellationToken);
#pragma warning restore CS8604 // Possible null reference argument.
    }

    /// <summary>
    /// Remove subsidiary repositories that contain no models.
    /// </summary>
    /// <returns><c>true</c> if the <paramref name="repository"/> or any subsidiary repository contains some models, <c>false</c> otherwise.</returns>
    private bool PruneEmptyRepositories(Repository repository)
    {
        repository.SubsidiarySites = repository.SubsidiarySites
            .Where(r => PruneEmptyRepositories(r))
            .ToHashSet();

        return repository.Models.Count > 0 || repository.SubsidiarySites.Count > 0;
    }
}
