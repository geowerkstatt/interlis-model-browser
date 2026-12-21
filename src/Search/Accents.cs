using System.Globalization;
using System.Text;

namespace ModelRepoBrowser.Search;

/// <summary>
/// Removes accents from text like the Postgres function <c>unaccent</c>, so checks in memory agree with
/// database queries that compare <c>unaccent</c> values.
/// </summary>
/// <remarks>
/// Letters lose their diacritics (é becomes e, ä becomes a), and the letters and punctuation of German, French and
/// Italian text that <c>unaccent</c> spells differently are replaced the same way (ß becomes ss, œ becomes oe, the
/// typographic apostrophe becomes '). Rarer characters that <c>unaccent</c> also replaces stay unchanged here:
/// ligatures such as ﬁ, fullwidth forms and symbols such as © or ½. The Cyrillic й loses its breve here, while
/// <c>unaccent</c> keeps it.
/// </remarks>
internal static class Accents
{
    private static readonly Dictionary<char, string> Replacements = new()
    {
        ['ß'] = "ss",
        ['ẞ'] = "SS",
        ['æ'] = "ae",
        ['Æ'] = "AE",
        ['œ'] = "oe",
        ['Œ'] = "OE",
        ['ø'] = "o",
        ['Ø'] = "O",
        ['đ'] = "d",
        ['Đ'] = "D",
        ['ł'] = "l",
        ['Ł'] = "L",
        ['ı'] = "i",
        ['ŀ'] = "l",
        ['Ŀ'] = "L",
        ['\u2018'] = "'", // left single quotation mark
        ['\u2019'] = "'", // right single quotation mark, the typographic apostrophe
        ['\u201A'] = ",", // single low quotation mark
        ['\u201B'] = "'", // single high reversed quotation mark
        ['\u201C'] = "\"", // left double quotation mark
        ['\u201D'] = "\"", // right double quotation mark
        ['\u201E'] = ",,", // double low quotation mark
        ['\u201F'] = "\"", // double high reversed quotation mark
        ['\u00AB'] = "<<", // left guillemet
        ['\u00BB'] = ">>", // right guillemet
        ['\u2039'] = "<", // single left guillemet
        ['\u203A'] = ">", // single right guillemet
        ['\u2010'] = "-", // hyphen
        ['\u2011'] = "-", // non-breaking hyphen
        ['\u2012'] = "-", // figure dash
        ['\u2013'] = "-", // en dash
        ['\u2014'] = "-", // em dash
        ['\u2015'] = "-", // horizontal bar
        ['\u2212'] = "-", // minus sign
    };

    /// <summary>
    /// Returns <paramref name="text"/> without accents.
    /// </summary>
    public static string Remove(string text)
    {
        ArgumentNullException.ThrowIfNull(text);

        if (Ascii.IsValid(text))
        {
            return text;
        }

        var result = new StringBuilder(text.Length);
        foreach (var character in text.Normalize(NormalizationForm.FormD))
        {
            if (Replacements.TryGetValue(character, out var replacement))
            {
                result.Append(replacement);
            }
            else if (CharUnicodeInfo.GetUnicodeCategory(character) != UnicodeCategory.NonSpacingMark)
            {
                result.Append(character);
            }
        }

        return result.ToString().Normalize(NormalizationForm.FormC);
    }
}
