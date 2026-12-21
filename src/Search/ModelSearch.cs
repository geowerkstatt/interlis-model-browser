using Microsoft.EntityFrameworkCore;
using ModelRepoBrowser.Models;
using System.Linq.Expressions;

namespace ModelRepoBrowser.Search;

/// <summary>
/// Decides which models a search input finds. A model is found when every term of the input matches one of its
/// fields, or when the whole input equals one of its tags or referenced models. All comparisons ignore case and
/// accents, apart from the umlaut spelling of a term, which ignores case only (see <see cref="SearchTerm.UmlautSpellings"/>).
/// </summary>
public sealed class ModelSearch
{
    // Every EF.Functions.ILike call passes it: without an escape character Npgsql emits ESCAPE '', which turns off the escaping of user input (%, _ and \ would act as wildcards).
    private const string EscapeCharacter = @"\";

    private readonly IReadOnlyList<TermMatch> terms;
    private readonly string wholeInputPattern;
    private readonly string wholeInputWithoutAccents;

    private ModelSearch(IReadOnlyList<TermMatch> terms, string wholeInputPattern, string wholeInput)
    {
        this.terms = terms;
        this.wholeInputPattern = wholeInputPattern;
        wholeInputWithoutAccents = Accents.Remove(wholeInput);
    }

    /// <summary>
    /// Gets a value indicating whether the input has at least one term.
    /// </summary>
    public bool HasTerms => terms.Count > 0;

    /// <summary>
    /// Parses <paramref name="input"/>, removes the accents of its spellings with the database's <c>unaccent</c>,
    /// and looks up, for each term, the models referenced by catalogs whose identifier or title contains the term.
    /// </summary>
    public static async Task<ModelSearch> CreateAsync(RepoBrowserContext context, string? input, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(context);

        var wholeInput = input?.Trim() ?? string.Empty;
        var parsedTerms = SearchTermParser.Parse(wholeInput);

        // An input without terms finds every model, so its whole-input pattern does not matter and needs no unaccent query.
        if (parsedTerms.Count == 0)
        {
            return new ModelSearch(Array.Empty<TermMatch>(), EscapeLikePattern(wholeInput), wholeInput);
        }

        var unaccented = await UnaccentAsync(context, parsedTerms.SelectMany(term => term.Spellings).Append(wholeInput), cancellationToken).ConfigureAwait(false);

        var terms = new List<TermMatch>();
        foreach (var term in parsedTerms)
        {
            var unaccentedPatterns = LikePatterns.For(term.Spellings.Select(spelling => unaccented[spelling]));
            var umlautPatterns = LikePatterns.For(term.UmlautSpellings);
            var catalogModelNames = await FindModelNamesOfMatchingCatalogsAsync(context, unaccentedPatterns.Contains, umlautPatterns.Contains, cancellationToken).ConfigureAwait(false);
            terms.Add(new TermMatch(term, unaccentedPatterns, umlautPatterns, catalogModelNames));
        }

        return new ModelSearch(terms, EscapeLikePattern(unaccented[wholeInput]), wholeInput);
    }

    /// <summary>
    /// Returns the ids of the <paramref name="models"/> the input finds. Without terms, all models are found.
    /// </summary>
    public IQueryable<int> MatchingModelIds(IQueryable<Model> models)
    {
        ArgumentNullException.ThrowIfNull(models);

        var modelsMatchingAllTerms = terms.Aggregate(models, (query, term) => query.Where(MatchesTerm(term)));

        var pattern = wholeInputPattern;
        var modelsMatchingWholeInput = models.Where(m =>
            m.Tags.Any(tag => EF.Functions.ILike(EF.Functions.Unaccent(tag), pattern, EscapeCharacter))
            || m.DependsOnModel.Any(reference => EF.Functions.ILike(EF.Functions.Unaccent(reference), pattern, EscapeCharacter)));

        return modelsMatchingAllTerms.Select(m => m.Id).Union(modelsMatchingWholeInput.Select(m => m.Id));
    }

    /// <summary>
    /// Returns <c>true</c> if <paramref name="model"/> is found only because of its referenced models: without matches
    /// on <see cref="Model.DependsOnModel"/>, <see cref="MatchingModelIds"/> would not find it.
    /// Applies the same rules as <see cref="MatchingModelIds"/>, in memory, to a model that search found.
    /// Accents are removed with <see cref="Accents"/>, which agrees with <c>unaccent</c> for German, French and Italian text.
    /// </summary>
    public bool IsFoundOnlyViaReferencedModels(Model model)
    {
        ArgumentNullException.ThrowIfNull(model);

        var text = ModelText.Of(model);
        var textWithoutAccents = text.WithoutAccents();
        var foundWithoutReferencedModels =
            terms.All(term => MatchesTermWithoutReferencedModels(term, model.Name, text, textWithoutAccents))
            || textWithoutAccents.HasTag(wholeInputWithoutAccents);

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

    // The spellings must lose their accents exactly as the columns they are compared to, so the database removes them.
    // It does so before they are escaped: unaccent turns the fullwidth ％, ＿ and ＼ into %, _ and \.
    private static async Task<Dictionary<string, string>> UnaccentAsync(RepoBrowserContext context, IEnumerable<string> texts, CancellationToken cancellationToken)
    {
        var distinctTexts = texts.Distinct(StringComparer.Ordinal).ToArray();
        var unaccentedTexts = await context.Database
            .SqlQuery<UnaccentedText>($"""SELECT input AS "Input", unaccent(input) AS "Unaccented" FROM unnest({distinctTexts}) AS t(input)""")
            .ToListAsync(cancellationToken)
            .ConfigureAwait(false);

        return unaccentedTexts.ToDictionary(text => text.Input, text => text.Unaccented, StringComparer.Ordinal);
    }

    private static async Task<List<string>> FindModelNamesOfMatchingCatalogsAsync(RepoBrowserContext context, string[] unaccentedPatterns, string[] umlautPatterns, CancellationToken cancellationToken)
    {
        var referencedModelLists = await context.Catalogs
            .Where(c => unaccentedPatterns.Any(p => EF.Functions.ILike(EF.Functions.Unaccent(c.Identifier), p, EscapeCharacter))
                || unaccentedPatterns.Any(p => EF.Functions.ILike(EF.Functions.Unaccent(c.Title ?? string.Empty), p, EscapeCharacter))
                || umlautPatterns.Any(p => EF.Functions.ILike(c.Identifier, p, EscapeCharacter))
                || umlautPatterns.Any(p => EF.Functions.ILike(c.Title ?? string.Empty, p, EscapeCharacter)))
            .Select(c => c.ReferencedModels)
            .ToListAsync(cancellationToken)
            .ConfigureAwait(false);

        return referencedModelLists.SelectMany(names => names).Distinct(StringComparer.Ordinal).ToList();
    }

    private static Expression<Func<Model, bool>> MatchesTerm(TermMatch term)
    {
        var patterns = term.UnaccentedPatterns.Contains;
        var exactPatterns = term.UnaccentedPatterns.Exact;
        var umlautPatterns = term.UmlautPatterns.Contains;
        var umlautExactPatterns = term.UmlautPatterns.Exact;
        var catalogModelNames = term.CatalogModelNames;

        return m =>
            patterns.Any(p => EF.Functions.ILike(EF.Functions.Unaccent(m.Name), p, EscapeCharacter))
            || patterns.Any(p => EF.Functions.ILike(EF.Functions.Unaccent(m.Version), p, EscapeCharacter))
            || patterns.Any(p => EF.Functions.ILike(EF.Functions.Unaccent(m.File), p, EscapeCharacter))
            || patterns.Any(p => EF.Functions.ILike(EF.Functions.Unaccent(m.Title ?? string.Empty), p, EscapeCharacter))
            || patterns.Any(p => EF.Functions.ILike(EF.Functions.Unaccent(m.ShortDescription ?? string.Empty), p, EscapeCharacter))
            || umlautPatterns.Any(p => EF.Functions.ILike(m.Name, p, EscapeCharacter))
            || umlautPatterns.Any(p => EF.Functions.ILike(m.Version, p, EscapeCharacter))
            || umlautPatterns.Any(p => EF.Functions.ILike(m.File, p, EscapeCharacter))
            || umlautPatterns.Any(p => EF.Functions.ILike(m.Title ?? string.Empty, p, EscapeCharacter))
            || umlautPatterns.Any(p => EF.Functions.ILike(m.ShortDescription ?? string.Empty, p, EscapeCharacter))
            || catalogModelNames.Contains(m.Name)
            || m.Tags.Any(tag => exactPatterns.Any(p => EF.Functions.ILike(EF.Functions.Unaccent(tag), p, EscapeCharacter))
                || umlautExactPatterns.Any(p => EF.Functions.ILike(tag, p, EscapeCharacter)))
            || m.DependsOnModel.Any(reference => exactPatterns.Any(p => EF.Functions.ILike(EF.Functions.Unaccent(reference), p, EscapeCharacter))
                || umlautExactPatterns.Any(p => EF.Functions.ILike(reference, p, EscapeCharacter)));
    }

    private static bool MatchesTermWithoutReferencedModels(TermMatch term, string modelName, ModelText text, ModelText textWithoutAccents)
    {
        return term.SpellingsWithoutAccents.Any(textWithoutAccents.Matches)
            || term.Term.UmlautSpellings.Any(text.Matches)
            || term.CatalogModelNames.Contains(modelName);
    }

    /// <summary>
    /// A text and the same text after <c>unaccent</c>.
    /// </summary>
    private sealed record UnaccentedText(string Input, string Unaccented);

    /// <summary>
    /// LIKE patterns for spellings, escaped so they never act as wildcards.
    /// </summary>
    /// <param name="Contains">Patterns for text that contains a spelling.</param>
    /// <param name="Exact">Patterns for text that equals a spelling.</param>
    private sealed record LikePatterns(string[] Contains, string[] Exact)
    {
        public static LikePatterns For(IEnumerable<string> spellings)
        {
            var escapedSpellings = spellings.Select(EscapeLikePattern).Distinct(StringComparer.Ordinal).ToArray();
            return new LikePatterns(escapedSpellings.Select(spelling => $"%{spelling}%").ToArray(), escapedSpellings);
        }
    }

    /// <summary>
    /// A term with its patterns for the database and the models it finds through catalogs.
    /// </summary>
    /// <param name="Term">The parsed term.</param>
    /// <param name="UnaccentedPatterns">Patterns for the <see cref="SearchTerm.Spellings"/>, without accents.</param>
    /// <param name="UmlautPatterns">Patterns for the <see cref="SearchTerm.UmlautSpellings"/>, accents kept.</param>
    /// <param name="CatalogModelNames">The models referenced by catalogs whose identifier or title contains the term.</param>
    private sealed record TermMatch(SearchTerm Term, LikePatterns UnaccentedPatterns, LikePatterns UmlautPatterns, List<string> CatalogModelNames)
    {
        public IReadOnlyList<string> SpellingsWithoutAccents { get; } = Term.Spellings.Select(Accents.Remove).ToList();
    }

    /// <summary>
    /// The text of a model that terms are searched in, apart from its referenced models.
    /// </summary>
    /// <param name="Fields">The fields a term may be part of.</param>
    /// <param name="Tags">The tags a term must equal.</param>
    private sealed record ModelText(IReadOnlyList<string> Fields, IReadOnlyList<string> Tags)
    {
        public static ModelText Of(Model model) =>
            new(new[] { model.Name, model.Version, model.File, model.Title ?? string.Empty, model.ShortDescription ?? string.Empty }, model.Tags);

        public ModelText WithoutAccents() =>
            new(Fields.Select(Accents.Remove).ToList(), Tags.Select(Accents.Remove).ToList());

        public bool Matches(string spelling) =>
            Fields.Any(field => field.Contains(spelling, StringComparison.OrdinalIgnoreCase)) || HasTag(spelling);

        public bool HasTag(string value) =>
            Tags.Any(tag => tag.Equals(value, StringComparison.OrdinalIgnoreCase));
    }
}
