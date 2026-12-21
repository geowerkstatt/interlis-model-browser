using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Logging.Testing;
using Microsoft.VisualStudio.TestTools.UnitTesting;
using ModelRepoBrowser.Controllers;
using ModelRepoBrowser.Models;

namespace ModelRepoBrowser;

/// <summary>
/// Search tests on a small hand-written database, so every case can name exactly which models it finds.
/// The models are modelled on real ones from the INTERLIS repositories.
/// </summary>
[TestClass]
public class SearchMatchingTest
{
    private const string DatabaseName = "search_matching";

    private RepoBrowserContext context;
    private SearchController controller;

    [ClassInitialize]
    public static async Task ClassInitialize(TestContext testContext)
    {
        await using var seedContext = ContextFactory.CreateContextForDatabase(DatabaseName);
        await seedContext.UpdateSchemaAsync(NullLogger.Instance, testContext.CancellationToken);
        seedContext.Repositories.Add(CreateRepository());
        await seedContext.SaveChangesAsync(testContext.CancellationToken);
    }

    [TestInitialize]
    public void TestInitialize()
    {
        context = ContextFactory.CreateContextForDatabase(DatabaseName);
        controller = new SearchController(new FakeLogger<SearchController>(), context);
    }

    [TestCleanup]
    public void TestCleanup()
    {
        context.Dispose();
    }

    [TestMethod]
    public async Task SearchFindsModelsContainingAllWords()
    {
        await AssertFoundModels("vsa dss", "VSADSS_2020_LV95");
    }

    [TestMethod]
    public async Task SearchMatchesWordsInDifferentFields()
    {
        await AssertFoundModels("Gewässerraum 2024", "Gewaesserraum_ohne_BE_V100");
    }

    [TestMethod]
    public async Task SearchFindsDigraphSpellingForUmlauts()
    {
        await AssertFoundModels("Gewässer", "Gewaesserraum_ohne_BE_V100", "Gewaesserschutz_V1", "Revitalisierung_V1");
    }

    [TestMethod]
    public async Task SearchFindsUmlautSpellingForDigraphs()
    {
        await AssertFoundModels("Gewaesser", "Gewaesserraum_ohne_BE_V100", "Gewaesserschutz_V1", "Revitalisierung_V1");
    }

    [TestMethod]
    public async Task SearchKeepsQuotedPhraseTogether()
    {
        await AssertFoundModels("amtliche Vermessung", "DMAV_Bodenbedeckung_V1_1", "Grenzen_V1");
        await AssertFoundModels("\"amtliche Vermessung\"", "DMAV_Bodenbedeckung_V1_1");
    }

    [TestMethod]
    public async Task SearchMatchesReferencedModelIgnoringCase()
    {
        await AssertFoundModels("geometrychlv95_v1", "DMAV_Bodenbedeckung_V1_1", "Gewaesserraum_ohne_BE_V100", "VSADSS_2020_LV95");
    }

    [TestMethod]
    public async Task SearchMatchesTagIgnoringCase()
    {
        await AssertFoundModels("GRUNDWASSER", "Gewaesserschutz_V1");
    }

    [TestMethod]
    public async Task SearchMatchesShortDescription()
    {
        await AssertFoundModels("Schutzareale", "Gewaesserschutz_V1");
    }

    [TestMethod]
    public async Task SearchMatchesCatalogTitle()
    {
        await AssertFoundModels("Bodenklassierung", "DMAV_Bodenbedeckung_V1_1");
    }

    [TestMethod]
    public async Task SearchIgnoresIssuer()
    {
        await AssertFoundModels("geo.lu");
    }

    [TestMethod]
    public async Task SearchAppliesFiltersToMatchedModels()
    {
        var result = await controller.Search("Gewässer", schemaLanguages: new[] { "ili2_4" });
        AssertModelNames(result, "Revitalisierung_V1");
    }

    [TestMethod]
    public async Task SearchIgnoresTermsAfterTheTenth()
    {
        await AssertFoundModels("vsa dss 2020 lv95 ili sad ads _lv 05 01 doesnotexist", "VSADSS_2020_LV95");
    }

    [TestMethod]
    public async Task SearchIgnoresAccentsInTitle()
    {
        await AssertFoundModels("amenagement", "PAL_NE_V2_0");
    }

    [TestMethod]
    public async Task SearchFindsUmlautsTypedWithoutDots()
    {
        // Gewaesserschutz_V1 has "Gewaesser" only in its name: without accents ä becomes a, not ae.
        await AssertFoundModels("Gewasser", "Gewaesserraum_ohne_BE_V100", "Revitalisierung_V1");
    }

    [TestMethod]
    public async Task SearchIgnoresAccentsTypedInTheInput()
    {
        await AssertFoundModels("Bâtiments", "Batiments_V1");
    }

    [TestMethod]
    public async Task SearchMatchesStraightApostropheToTypographicOne()
    {
        await AssertFoundModels("d'amenagement", "PAL_NE_V2_0");
    }

    [TestMethod]
    public async Task SearchIgnoresAccentsInCatalogTitle()
    {
        await AssertFoundModels("Categories", "PAL_NE_V2_0");
    }

    [TestMethod]
    public async Task SearchMatchesTagIgnoringAccents()
    {
        await AssertFoundModels("Gewasserschutz", "Gewaesserschutz_V1");
    }

    [TestMethod]
    public async Task SearchKeepsTheDotsOfTheUmlautSpelling()
    {
        // "Aue" is also searched as "Aü". Without its dots that would be "Au", which "Gewässerraums" contains.
        await AssertFoundModels("Au", "Gewaesserraum_ohne_BE_V100");
        await AssertFoundModels("Aue");
    }

    [TestMethod]
    public async Task SearchTreatsFullwidthWildcardsAsText()
    {
        // Removing accents turns the fullwidth ＿ and ％ into _ and %, which must still not act as wildcards.
        await AssertFoundModels("Vermessung", "DMAV_Bodenbedeckung_V1_1", "Grenzen_V1");
        await AssertFoundModels("Ver＿essung");
        await AssertFoundModels("Bo％ung");
    }

    [TestMethod]
    public async Task GetSearchSuggestionsMatchesAllWords()
    {
        var suggestions = await controller.GetSearchSuggestions("vsa dss");
        CollectionAssert.AreEqual(new[] { "VSADSS_2020_LV95" }, suggestions.ToArray());
    }

    [TestMethod]
    public async Task SearchMarksModelsFoundOnlyViaReferencedModels()
    {
        var result = await controller.Search("Units");
        AssertMarked(result, "VSADSS_2020_LV95", true);
        AssertMarked(result, "AdministrativeUnits_V1", false);
    }

    [TestMethod]
    public async Task SearchMarksEveryModelFoundOnlyThroughTheReference()
    {
        var result = await controller.Search("geometrychlv95_v1");
        AssertMarked(result, "VSADSS_2020_LV95", true);
        AssertMarked(result, "Gewaesserraum_ohne_BE_V100", true);
        AssertMarked(result, "DMAV_Bodenbedeckung_V1_1", true);
    }

    [TestMethod]
    public async Task SearchDoesNotMarkCatalogOrDirectMatches()
    {
        AssertMarked(await controller.Search("Bodenklassierung"), "DMAV_Bodenbedeckung_V1_1", false);
        AssertMarked(await controller.Search("vsa dss"), "VSADSS_2020_LV95", false);
    }

    [TestMethod]
    public async Task SearchMarksModelWhenOneTermMatchesOnlyAReference()
    {
        // "vsa" matches the name, "units" only the referenced model.
        AssertMarked(await controller.Search("vsa units"), "VSADSS_2020_LV95", true);
    }

    [TestMethod]
    public async Task SearchDoesNotMarkModelsFoundIgnoringAccents()
    {
        AssertMarked(await controller.Search("d'amenagement"), "PAL_NE_V2_0", false);
        AssertMarked(await controller.Search("Gewasser"), "Revitalisierung_V1", false);
        AssertMarked(await controller.Search("Gewasserschutz"), "Gewaesserschutz_V1", false);
        AssertMarked(await controller.Search("Bâtiments"), "Batiments_V1", false);
    }

    [TestMethod]
    public async Task SearchDoesNotMarkModelsFoundThroughLigatures()
    {
        // unaccent writes the ligature ﬂ as fl, so "Abfluss" finds the title "Oberﬂächenabﬂuss" directly.
        var result = await controller.Search("Abfluss");
        AssertModelNames(result, "Hydrologie_V1");
        AssertMarked(result, "Hydrologie_V1", false);
    }

    [TestMethod]
    public async Task SearchDoesNotMarkModelsFoundThroughTheUmlautSpelling()
    {
        // "Gewaesser" finds the title "Revitalisierung der Gewässer" only through its umlaut spelling "Gewässer".
        AssertMarked(await controller.Search("Gewaesser"), "Revitalisierung_V1", false);
    }

    private static void AssertMarked(Repository? result, string modelName, bool expectedMarked)
    {
        Assert.IsNotNull(result);
        var model = result.GetAllModels().Single(m => m.Name == modelName);
        Assert.AreEqual(expectedMarked, model.IsDependOnModelResult, $"Model <{modelName}>");
    }

    private static void AssertModelNames(Repository? result, params string[] expectedModelNames)
    {
        var foundNames = result?.GetAllModels().Select(m => m.Name).Order(StringComparer.Ordinal).ToArray() ?? Array.Empty<string>();
        CollectionAssert.AreEqual(expectedModelNames.Order(StringComparer.Ordinal).ToArray(), foundNames);
    }

    private static Repository CreateRepository()
    {
        var repository = new Repository
        {
            HostNameId = "https://models.example.ch/",
            Uri = new Uri("https://models.example.ch/"),
            Name = "models.example.ch",
            Title = "Example repository",
        };

        repository.Models.Add(CreateModel("VSADSS_2020_LV95", "VSA/VSADSS_2020_LV95.ili", "2020-05-01", dependsOnModel: new[] { "GeometryCHLV95_V1", "Units" }));
        repository.Models.Add(CreateModel(
            "Gewaesserraum_ohne_BE_V100",
            "E1_Raumplanung/Gewaesserraum_ohne_BE_V100.ili",
            "2024-08-08",
            title: "Dieses Datenmodell beschreibt jene Flächen innerhalb des Gewässerraums",
            issuer: "https://models.geo.lu.ch/E1_Raumplanung/",
            dependsOnModel: new[] { "GeometryCHLV95_V1" }));
        repository.Models.Add(CreateModel("Revitalisierung_V1", "BAFU/Revitalisierung_V1.ili", "2021-01-27", title: "Revitalisierung der Gewässer", schemaLanguage: "ili2_4"));
        repository.Models.Add(CreateModel(
            "Gewaesserschutz_V1",
            "BAFU/Gewaesserschutz_V1.ili",
            "2019-03-01",
            shortDescription: "Schutzzonen und Schutzareale",
            tags: new[] { "131.1", "Grundwasser", "Gewässerschutz" }));
        repository.Models.Add(CreateModel("AdministrativeUnits_V1", "AdministrativeUnits_V1.ili", "2020-04-24", dependsOnModel: new[] { "Units", "CHAdminCodes_V1" }));
        repository.Models.Add(CreateModel(
            "DMAV_Bodenbedeckung_V1_1",
            "DMAV/DMAV_Bodenbedeckung_V1_1.ili",
            "2024-04-01",
            title: "Amtliche Vermessung: Bodenbedeckung",
            dependsOnModel: new[] { "GeometryCHLV95_V1" }));
        repository.Models.Add(CreateModel("Grenzen_V1", "Grenzen_V1.ili", "2022-01-01", title: "Vermessung der amtlichen Grenzen"));
        repository.Models.Add(CreateModel("PAL_NE_V2_0", "NE/PAL_NE_V2_0.ili", "2023-06-01", title: "Plan d’aménagement local"));
        repository.Models.Add(CreateModel("Batiments_V1", "Batiments_V1.ili", "2021-09-01"));
        repository.Models.Add(CreateModel("Hydrologie_V1", "Hydrologie_V1.ili", "2022-05-01", title: "Oberﬂächenabﬂuss"));

        repository.Catalogs.Add(new Catalog
        {
            Identifier = "ch.example.catalogues.Klassierung_V1",
            Version = "2024-01-01",
            Title = "Katalog Bodenklassierung",
            File = new List<string> { "Klassierung_V1.xml" },
            ReferencedModels = new List<string> { "DMAV_Bodenbedeckung_V1_1" },
        });
        repository.Catalogs.Add(new Catalog
        {
            Identifier = "ch.ne.catalogues.Affectation_V1",
            Version = "2023-06-01",
            Title = "Catégories de zones d’affectation",
            File = new List<string> { "Affectation_V1.xml" },
            ReferencedModels = new List<string> { "PAL_NE_V2_0" },
        });

        return repository;
    }

    private static Model CreateModel(
        string name,
        string file,
        string version,
        string? title = null,
        string? shortDescription = null,
        string schemaLanguage = "ili2_3",
        string? issuer = null,
        string[]? tags = null,
        string[]? dependsOnModel = null)
    {
        return new Model
        {
            Name = name,
            File = file,
            Version = version,
            Title = title,
            ShortDescription = shortDescription,
            SchemaLanguage = schemaLanguage,
            Issuer = issuer,
            Tags = new List<string>(tags ?? Array.Empty<string>()),
            DependsOnModel = new List<string>(dependsOnModel ?? Array.Empty<string>()),
            PublishingDate = new DateTime(2024, 1, 1, 0, 0, 0, DateTimeKind.Utc),
        };
    }

    private async Task AssertFoundModels(string query, params string[] expectedModelNames)
    {
        AssertModelNames(await controller.Search(query), expectedModelNames);
    }
}
