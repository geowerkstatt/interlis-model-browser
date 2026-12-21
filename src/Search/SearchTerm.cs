namespace ModelRepoBrowser.Search;

/// <summary>
/// One word or quoted phrase of a search input, with every spelling it is searched in.
/// No two spellings, across both lists, are equal ignoring case.
/// </summary>
/// <param name="Text">The word or phrase as typed, trimmed.</param>
/// <param name="Spellings">
/// <paramref name="Text"/>, and <paramref name="Text"/> with ä, ö and ü written ae, oe and ue.
/// They are compared ignoring case and accents.
/// </param>
/// <param name="UmlautSpellings">
/// <paramref name="Text"/> with ae, oe and ue written ä, ö and ü, if that changes it. It is compared ignoring case only:
/// without its accents it would be a different word, "Aue" would be searched as "Au".
/// </param>
public sealed record SearchTerm(string Text, IReadOnlyList<string> Spellings, IReadOnlyList<string> UmlautSpellings);
