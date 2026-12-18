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
        AssertVariants("Gewässer", "Gewässer", "Gewaesser");
        AssertVariants("Zürich", "Zürich", "Zuerich");
        AssertVariants("Öl", "Öl", "oel");
        AssertVariants("GEWÄSSER", "GEWÄSSER", "GEWaeSSER");
    }

    [TestMethod]
    public void ParseAddsUmlautSpellingForDigraphs()
    {
        AssertVariants("Gewaesser", "Gewaesser", "Gewässer");
        AssertVariants("Zuerich", "Zuerich", "Zürich");
        AssertVariants("Oel", "Oel", "öl");
    }

    [TestMethod]
    public void ParseAddsNoVariantForPlainWords()
    {
        AssertVariants("vsa", "vsa");
    }

    private static void AssertTerms(string input, params string[] expectedTexts)
    {
        var texts = SearchTermParser.Parse(input).Select(term => term.Text).ToArray();
        CollectionAssert.AreEqual(expectedTexts, texts, $"Input <{input}>");
    }

    private static void AssertVariants(string input, params string[] expectedVariants)
    {
        var term = SearchTermParser.Parse(input).Single();
        CollectionAssert.AreEqual(expectedVariants, term.Variants.ToArray(), $"Input <{input}>");
    }
}
