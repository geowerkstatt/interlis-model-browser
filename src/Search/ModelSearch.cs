using Microsoft.EntityFrameworkCore;
using ModelRepoBrowser.Models;
using System.Linq.Expressions;

namespace ModelRepoBrowser.Search;

/// <summary>
/// Decides which models a search input finds. A model is found when every term of the input matches one of its
/// fields, or when the whole input equals one of its tags or referenced models. All comparisons ignore case.
/// </summary>
public sealed class ModelSearch
{
    // Every EF.Functions.ILike call passes it: without an escape character Npgsql emits ESCAPE '', which turns off the escaping of user input (%, _ and \ would act as wildcards).
    private const string EscapeCharacter = @"\";

    private readonly IReadOnlyList<TermMatch> terms;
    private readonly string wholeInput;

    private ModelSearch(IReadOnlyList<TermMatch> terms, string wholeInput)
    {
        this.terms = terms;
        this.wholeInput = wholeInput;
    }

    /// <summary>
    /// Gets a value indicating whether the input has at least one term.
    /// </summary>
    public bool HasTerms => terms.Count > 0;

    /// <summary>
    /// Parses <paramref name="input"/> and looks up, for each term, the models referenced by catalogs
    /// whose identifier or title contains the term.
    /// </summary>
    public static async Task<ModelSearch> CreateAsync(RepoBrowserContext context, string? input, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(context);

        var terms = new List<TermMatch>();
        foreach (var term in SearchTermParser.Parse(input))
        {
            var containsPatterns = term.Variants.Select(variant => $"%{EscapeLikePattern(variant)}%").ToArray();
            var exactPatterns = term.Variants.Select(EscapeLikePattern).ToArray();
            var catalogModelNames = await FindModelNamesOfMatchingCatalogsAsync(context, containsPatterns, cancellationToken).ConfigureAwait(false);
            terms.Add(new TermMatch(term, containsPatterns, exactPatterns, catalogModelNames));
        }

        return new ModelSearch(terms, input?.Trim() ?? string.Empty);
    }

    /// <summary>
    /// Returns the ids of the <paramref name="models"/> the input finds. Without terms, all models are found.
    /// </summary>
    public IQueryable<int> MatchingModelIds(IQueryable<Model> models)
    {
        ArgumentNullException.ThrowIfNull(models);

        var modelsMatchingAllTerms = terms.Aggregate(models, (query, term) => query.Where(MatchesTerm(term)));

        var wholeInputPattern = EscapeLikePattern(wholeInput);
        var modelsMatchingWholeInput = models.Where(m =>
            m.Tags.Any(tag => EF.Functions.ILike(tag, wholeInputPattern, EscapeCharacter))
            || m.DependsOnModel.Any(reference => EF.Functions.ILike(reference, wholeInputPattern, EscapeCharacter)));

        return modelsMatchingAllTerms.Select(m => m.Id).Union(modelsMatchingWholeInput.Select(m => m.Id));
    }

    /// <summary>
    /// Returns <c>true</c> if <paramref name="model"/> is found only because of its referenced models: without matches
    /// on <see cref="Model.DependsOnModel"/>, <see cref="MatchingModelIds"/> would not find it.
    /// Applies the same rules as <see cref="MatchingModelIds"/>, in memory, to a model that search found.
    /// </summary>
    public bool IsFoundOnlyViaReferencedModels(Model model)
    {
        ArgumentNullException.ThrowIfNull(model);

        var foundWithoutReferencedModels =
            terms.All(term => MatchesTermWithoutReferencedModels(term, model))
            || model.Tags.Any(tag => tag.Equals(wholeInput, StringComparison.OrdinalIgnoreCase));

        return !foundWithoutReferencedModels;
    }

    /// <summary>
    /// Escapes the LIKE wildcards in <paramref name="pattern"/>, so user input never acts as a wildcard.
    /// </summary>
    internal static string EscapeLikePattern(string pattern)
    {
        return pattern
            .Replace(@"\", @"\\", StringComparison.Ordinal)
            .Replace("_", @"\_", StringComparison.Ordinal)
            .Replace("%", @"\%", StringComparison.Ordinal);
    }

    private static async Task<List<string>> FindModelNamesOfMatchingCatalogsAsync(RepoBrowserContext context, string[] containsPatterns, CancellationToken cancellationToken)
    {
        var referencedModelLists = await context.Catalogs
            .Where(c => containsPatterns.Any(p => EF.Functions.ILike(c.Identifier, p, EscapeCharacter))
                || containsPatterns.Any(p => EF.Functions.ILike(c.Title ?? string.Empty, p, EscapeCharacter)))
            .Select(c => c.ReferencedModels)
            .ToListAsync(cancellationToken)
            .ConfigureAwait(false);

        return referencedModelLists.SelectMany(names => names).Distinct(StringComparer.Ordinal).ToList();
    }

    private static Expression<Func<Model, bool>> MatchesTerm(TermMatch term)
    {
        var patterns = term.ContainsPatterns;
        var exactPatterns = term.ExactPatterns;
        var catalogModelNames = term.CatalogModelNames;

        return m =>
            patterns.Any(p => EF.Functions.ILike(m.Name, p, EscapeCharacter))
            || patterns.Any(p => EF.Functions.ILike(m.Version, p, EscapeCharacter))
            || patterns.Any(p => EF.Functions.ILike(m.File, p, EscapeCharacter))
            || patterns.Any(p => EF.Functions.ILike(m.Title ?? string.Empty, p, EscapeCharacter))
            || patterns.Any(p => EF.Functions.ILike(m.ShortDescription ?? string.Empty, p, EscapeCharacter))
            || catalogModelNames.Contains(m.Name)
            || m.Tags.Any(tag => exactPatterns.Any(p => EF.Functions.ILike(tag, p, EscapeCharacter)))
            || m.DependsOnModel.Any(reference => exactPatterns.Any(p => EF.Functions.ILike(reference, p, EscapeCharacter)));
    }

    private static bool MatchesTermWithoutReferencedModels(TermMatch term, Model model)
    {
        return term.Term.Variants.Any(variant =>
                ContainsIgnoringCase(model.Name, variant)
                || ContainsIgnoringCase(model.Version, variant)
                || ContainsIgnoringCase(model.File, variant)
                || ContainsIgnoringCase(model.Title, variant)
                || ContainsIgnoringCase(model.ShortDescription, variant)
                || model.Tags.Any(tag => tag.Equals(variant, StringComparison.OrdinalIgnoreCase)))
            || term.CatalogModelNames.Contains(model.Name);
    }

    private static bool ContainsIgnoringCase(string? text, string value)
    {
        return text is not null && text.Contains(value, StringComparison.OrdinalIgnoreCase);
    }

    private sealed record TermMatch(SearchTerm Term, string[] ContainsPatterns, string[] ExactPatterns, List<string> CatalogModelNames);
}
