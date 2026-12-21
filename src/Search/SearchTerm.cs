namespace ModelRepoBrowser.Search;

/// <summary>
/// One word or quoted phrase of a search input, with every spelling it is searched in.
/// </summary>
/// <param name="Text">The word or phrase as typed, trimmed.</param>
/// <param name="Variants">The spellings to search for, starting with <paramref name="Text"/>. No two are equal ignoring case.</param>
public sealed record SearchTerm(string Text, IReadOnlyList<string> Variants);
