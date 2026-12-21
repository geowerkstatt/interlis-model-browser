using Microsoft.VisualStudio.TestTools.UnitTesting;

namespace ModelRepoBrowser.Search;

[TestClass]
public class SearchTermParserTest
{
    [TestMethod]
    public void ParseReturnsNoTermsForEmptyInput()
    {
        Assert.AreEqual(0, SearchTermParser.Parse(null).Count);
        Assert.AreEqual(0, SearchTermParser.Parse(string.Empty).Count);
        Assert.AreEqual(0, SearchTermParser.Parse("   ").Count);
        Assert.AreEqual(0, SearchTermParser.Parse("\"\"").Count);
    }

    [TestMethod]
    public void ParseSplitsAtWhitespace()
    {
        AssertTerms("  vsa   dss ", "vsa", "dss");
    }

    [TestMethod]
    public void ParseKeepsQuotedTextAsOnePhrase()
    {
        AssertTerms("\"amtliche Vermessung\" dmav", "amtliche Vermessung", "dmav");
    }

    [TestMethod]
    public void ParseIgnoresQuoteWithoutPartner()
    {
        AssertTerms("\"vsa dss", "vsa", "dss");
    }

    [TestMethod]
    public void ParseDropsEmptyPhrases()
    {
        AssertTerms("\"\" vsa \"  \"", "vsa");
    }

    [TestMethod]
    public void ParseKeepsUnderscoresInsideWord()
    {
        AssertTerms("DMAV_Bodenbedeckung", "DMAV_Bodenbedeckung");
    }

    [TestMethod]
    public void ParseMergesTermsThatDifferOnlyInCase()
    {
        AssertTerms("vsa VSA Vsa dss", "vsa", "dss");
    }

    [TestMethod]
    public void ParseUsesTheFirstTenTerms()
    {
        AssertTerms("a b c d e f g h i j k", "a", "b", "c", "d", "e", "f", "g", "h", "i", "j");
    }

    [TestMethod]
    public void ParseAddsDigraphSpellingForUmlauts()
    {
        AssertSpellings("Gewässer", new[] { "Gewässer", "Gewaesser" });
        AssertSpellings("Zürich", new[] { "Zürich", "Zuerich" });
        AssertSpellings("Öl", new[] { "Öl", "oel" });
        AssertSpellings("GEWÄSSER", new[] { "GEWÄSSER", "GEWaeSSER" });
    }

    [TestMethod]
    public void ParseAddsUmlautSpellingForDigraphs()
    {
        AssertSpellings("Gewaesser", new[] { "Gewaesser" }, "Gewässer");
        AssertSpellings("Zuerich", new[] { "Zuerich" }, "Zürich");
        AssertSpellings("Oel", new[] { "Oel" }, "öl");
    }

    [TestMethod]
    public void ParseAddsBothSpellingsForMixedWords()
    {
        AssertSpellings("Gewässerraeume", new[] { "Gewässerraeume", "Gewaesserraeume" }, "Gewässerräume");
    }

    [TestMethod]
    public void ParseAddsNoSpellingForPlainWords()
    {
        AssertSpellings("vsa", new[] { "vsa" });
    }

    private static void AssertTerms(string input, params string[] expectedTexts)
    {
        var texts = SearchTermParser.Parse(input).Select(term => term.Text).ToArray();
        CollectionAssert.AreEqual(expectedTexts, texts, $"Input <{input}>");
    }

    private static void AssertSpellings(string input, string[] expectedSpellings, params string[] expectedUmlautSpellings)
    {
        var term = SearchTermParser.Parse(input).Single();
        CollectionAssert.AreEqual(expectedSpellings, term.Spellings.ToArray(), $"Spellings of <{input}>");
        CollectionAssert.AreEqual(expectedUmlautSpellings, term.UmlautSpellings.ToArray(), $"Umlaut spellings of <{input}>");
    }
}
