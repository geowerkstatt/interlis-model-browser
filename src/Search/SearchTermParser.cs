using System.Text.RegularExpressions;

namespace ModelRepoBrowser.Search;

/// <summary>
/// Splits a search input into the terms that must all match a model.
/// </summary>
public static partial class SearchTermParser
{
    /// <summary>
    /// The number of terms a search uses at most. Each term adds substring checks over all models,
    /// so the limit caps the database work a single request can cause.
    /// </summary>
    public const int MaxTerms = 10;

    // INTERLIS model names only allow ASCII letters, so names spell umlauts as ae, oe and ue
    // while titles and descriptions use real umlauts.
    private static readonly (string Umlaut, string Digraph)[] UmlautSpellings =
    {
        ("ä", "ae"),
        ("ö", "oe"),
        ("ü", "ue"),
    };

    [GeneratedRegex("\"(?<phrase>[^\"]*)\"|(?<word>[^\\s\"]+)")]
    private static partial Regex TermRegex();

    /// <summary>
    /// Splits <paramref name="input"/> at whitespace into words and keeps text in double quotes together as one phrase.
    /// Quotes without a partner and empty phrases are ignored, terms that differ only in case are merged,
    /// and terms after the first <see cref="MaxTerms"/> are dropped.
    /// </summary>
    public static IReadOnlyList<SearchTerm> Parse(string? input)
    {
        if (string.IsNullOrWhiteSpace(input))
        {
            return Array.Empty<SearchTerm>();
        }

        return TermRegex().Matches(input)
            .Select(match => match.Groups["phrase"].Success ? match.Groups["phrase"].Value : match.Groups["word"].Value)
            .Select(text => text.Trim())
            .Where(text => text.Length > 0)
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .Take(MaxTerms)
            .Select(CreateTerm)
            .ToList();
    }

    // The umlaut spelling is written with a lowercase umlaut, so a typed "Gewaesser" matches "Gewässer"
    // without relying on the database folding the case of non-ASCII letters.
    private static SearchTerm CreateTerm(string text)
    {
        var withDigraphs = UmlautSpellings.Aggregate(text, (current, spelling) =>
            current.Replace(spelling.Umlaut, spelling.Digraph, StringComparison.OrdinalIgnoreCase));
        var withUmlauts = UmlautSpellings.Aggregate(text, (current, spelling) =>
            current.Replace(spelling.Digraph, spelling.Umlaut, StringComparison.OrdinalIgnoreCase));

        var spellings = new[] { text, withDigraphs }.Distinct(StringComparer.OrdinalIgnoreCase).ToList();
        var umlautSpellings = new[] { withUmlauts }.Except(spellings, StringComparer.OrdinalIgnoreCase).ToList();

        return new SearchTerm(text, spellings, umlautSpellings);
    }
}
