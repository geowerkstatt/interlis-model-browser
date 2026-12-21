using Microsoft.Extensions.Logging.Testing;
using Microsoft.VisualStudio.TestTools.UnitTesting;
using ModelRepoBrowser.Controllers;
using ModelRepoBrowser.Search;
using ModelRepoBrowser.TestHelpers;

namespace ModelRepoBrowser;

[TestClass]
public class SearchControllerTest
{
    private RepoBrowserContext context;
    private SearchController controller;

    [TestInitialize]
    public void TestInitialize()
    {
        context = ContextFactory.CreateContext();
        controller = new SearchController(new FakeLogger<SearchController>(), context);
    }

    [TestCleanup]
    public void TestCleanup()
    {
        context.Dispose();
    }

    [TestMethod]
    public void EscapeLikePattern()
    {
        Assert.AreEqual(string.Empty, ModelSearch.EscapeLikePattern(string.Empty));
        Assert.AreEqual("HOTRANGE", ModelSearch.EscapeLikePattern("HOTRANGE"));
        Assert.AreEqual(@"H\_OT\%AN\\GE", ModelSearch.EscapeLikePattern(@"H_OT%AN\GE"));
    }

    [TestMethod]
    public async Task SearchNullOrEmpty()
    {
        var searchResult = await controller.Search("");
        Assert.IsNotNull(searchResult);
        searchResult.GetAllModels().AssertCount(88); // gets all non obsolete Models.

        searchResult = await controller.Search(null);
        Assert.IsNotNull(searchResult);
        searchResult.GetAllModels().AssertCount(88);
    }

    [TestMethod]
    public async Task SearchOneWhitespace()
    {
        var searchResult = await controller.Search(" "); // gets all non obsolete Models.
        Assert.IsNotNull(searchResult);
        searchResult.GetAllModels().AssertCount(88);
    }

    [TestMethod]
    public async Task SearchName()
    {
        var searchResult = await controller.Search("entUCK");
        Assert.IsNotNull(searchResult);
        searchResult
            .GetAllModels()
            .AssertCount(3)
            .AssertSingleItem(m => m.Id == 22, m => Assert.AreEqual("Kentucky", m.Name));
    }

    [TestMethod]
    public async Task SearchVersion()
    {
        var searchResult = await controller.Search("021-02-2");
        Assert.IsNotNull(searchResult);
        searchResult
            .GetAllModels()
            .AssertCount(2)
            .AssertSingleItem(m => m.Id == 89, m => Assert.AreEqual("2021-02-24", m.Version));
    }

    [TestMethod]
    public async Task SearchFilepath()
    {
        var searchResult = await controller.Search("spool/FANtastic");
        Assert.IsNotNull(searchResult);
        searchResult
            .GetAllModels()
            .AssertCount(1)
            .AssertSingleItem(m => m.Id == 6, m => Assert.AreEqual("var/spool/fantastic.aab", m.File));
    }

    [TestMethod]
    public async Task SearchCatalog()
    {
        var searchResult = await controller.Search("open system");
        Assert.IsNotNull(searchResult);
        searchResult
            .GetAllModels()
            .AssertCount(3)
            .AssertSingleItem(m => m.Id == 86, m => Assert.AreEqual("Handcrafted Granite Ball_Associate_haptic_Money Market Account_Beauty", m.Name))
            .AssertSingleItem(m => m.Id == 99, m => Assert.AreEqual("Bedfordshire", m.Name))
            .AssertSingleItem(m => m.Id == 43, m => Assert.AreEqual("Handcrafted Rubber Tuna_Sudanese Pound_syndicate", m.Name));
    }

    [TestMethod]
    public async Task SearchTag()
    {
        var searchResult = await controller.Search("Specialist");
        Assert.IsNotNull(searchResult);
        searchResult
            .GetAllModels()
            .AssertCount(4)
            .AssertSingleItem(m => m.Id == 23, m => m.Tags.AssertContains("Specialist"));

        // Tags must match as a whole, but case is ignored.
        searchResult = await controller.Search("pecialist");
        Assert.IsNotNull(searchResult);
        searchResult.GetAllModels().AssertCount(3);

        var differentCase = await controller.Search("SpecialiST");
        Assert.IsNotNull(differentCase);
        differentCase.GetAllModels().AssertSingleItem(m => m.Id == 23, m => m.Tags.AssertContains("Specialist"));

        var exactCase = await controller.Search("Specialist");
        CollectionAssert.AreEquivalent(
            exactCase!.GetAllModels().Select(m => m.Id).ToArray(),
            differentCase.GetAllModels().Select(m => m.Id).ToArray());
    }

    [TestMethod]
    public async Task SearchDependsOnModel()
    {
        var searchResult = await controller.Search("Home Loan Account");
        Assert.IsNotNull(searchResult);
        var models = searchResult.GetAllModels();
        models.Where(m => m.IsDependOnModelResult == true).AssertCount(3);
        models.Where(m => m.IsDependOnModelResult == false).AssertCount(4);
        models.AssertSingleItem(m => m.Id == 86, m => m.DependsOnModel.AssertContains("Home Loan Account"));

        // The whole input still matches a referenced model containing spaces, ignoring case.
        var expectedIds = models.Select(m => m.Id).ToArray();
        searchResult = await controller.Search("home loan account");
        Assert.IsNotNull(searchResult);
        searchResult.GetAllModels().AssertSingleItem(m => m.Id == 86, m => m.DependsOnModel.AssertContains("Home Loan Account"));
        CollectionAssert.AreEquivalent(expectedIds, searchResult.GetAllModels().Select(m => m.Id).ToArray());

        searchResult = await controller.Search("HOme Loan Account");
        Assert.IsNotNull(searchResult);
        searchResult.GetAllModels().AssertSingleItem(m => m.Id == 86, m => m.DependsOnModel.AssertContains("Home Loan Account"));
        CollectionAssert.AreEquivalent(expectedIds, searchResult.GetAllModels().Select(m => m.Id).ToArray());
    }

    [TestMethod]
    public async Task SearchOmitsObsolete()
    {
        context.Models
            .Where(m => m.File.StartsWith("obsolete"))
            .ToList()
            .AssertCount(12, "Precondition: the testdata contains obsolete models.");

        var searchResult = await controller.Search("obsolete");
        Assert.AreEqual(null, searchResult);
    }

    [TestMethod]
    public async Task SearchWithWildcardsDisabled()
    {
        var searchResult = await controller.Search("Kentucky");
        Assert.IsNotNull(searchResult);
        searchResult.GetAllModels().AssertCount(3);

        searchResult = await controller.Search("Kent_cky");
        Assert.AreEqual(null, searchResult);

        searchResult = await controller.Search("Ken%cky");
        Assert.AreEqual(null, searchResult);
    }

    [TestMethod]
    public async Task SearchQueryWithSpaceFindsModelsContainingBothWords()
    {
        var wholeWord = await controller.Search("Kentucky");
        var splitWord = await controller.Search("ken tucky");
        Assert.IsNotNull(wholeWord);
        Assert.IsNotNull(splitWord);

        // Every model that contains "Kentucky" contains both "ken" and "tucky".
        CollectionAssert.IsSubsetOf(
            wholeWord.GetAllModels().Select(m => m.Id).ToList(),
            splitWord.GetAllModels().Select(m => m.Id).ToList());
    }

    [TestMethod]
    public async Task SearchQueryWrittenToDatabase()
    {
        await controller.Search("reinvent_maroon_Washington_connect_clear-thinking");

        context.SearchQueries.Select(s => s.Query).AssertContains("reinvent_maroon_Washington_connect_clear-thinking");
    }

    [TestMethod]
    public async Task SearchRepositoryTreeResult()
    {
        var searchResult = await controller.Search("ga");

        Assert.IsNotNull(searchResult);
        searchResult.GetAllModels().AssertCount(22);
        Assert.AreEqual("delores.com", searchResult.HostNameId);
        Assert.AreEqual(1, searchResult.Models.Count);

        searchResult.SubsidiarySites
            .AssertCount(5)
            .AssertSingleItem("eldora.net", 2)
            .AssertSingleItem("geovany.org", 2)
            .AssertSingleItem("valentine.net", 0, r => r
                .AssertCount(7)
                .AssertSingleItem("arvel.name", 1)
                .AssertSingleItem("breana.com", 2)
                .AssertSingleItem("jaquelin.com", 3)
                .AssertSingleItem("lenny.net", 3)
                .AssertSingleItem("mack.info", 1));
    }

    [TestMethod]
    public async Task SearchNameFilterByRepositoryName()
    {
        var searchResult = await controller.Search("entUCK", new string[] { "relationships" });
        Assert.IsNotNull(searchResult);
        Assert.AreEqual("relationships", searchResult.SubsidiarySites.Single().SubsidiarySites.Single().Name);
        searchResult.GetAllModels().AssertCount(1)
        .AssertSingleItem(m => m.Id == 27, m => Assert.AreEqual("deposit", m.Name))
        .AssertSingleItem(m => m.Id == 27, m => Assert.AreEqual("Daniela.Hand26@hotmail.com", m.Issuer))
        .AssertSingleItem(m => m.Id == 27, m => Assert.AreEqual("opt/include/specialist_down_sized_kentucky.teicorpus", m.File))
        .AssertSingleItem(m => m.Id == 27, m => Assert.AreEqual("Berkshire hack Georgia", m.ShortDescription));
    }

    [TestMethod]
    public async Task SearchFilterByRepositoryNameOmitsModelsOfParentAndSubsidiaryRepositories()
    {
        const string parentHostNameId = "delores.com";
        const string filteredHostNameId = "valentine.net";
        var repositoryName = context.Repositories.Single(r => r.HostNameId == filteredHostNameId).Name;
        context.Models
            .Where(m => m.ModelRepository.HostNameId == parentHostNameId && !m.File.StartsWith("obsolete"))
            .ToList()
            .AssertCount(7, "Precondition: the parent repository has models.");
        context.Models
            .Where(m => m.ModelRepository.ParentSites.Any(p => p.HostNameId == filteredHostNameId) && !m.File.StartsWith("obsolete"))
            .ToList()
            .AssertCount(44, "Precondition: the subsidiary repositories have models.");
        var expectedModelIds = context.Models
            .Where(m => m.ModelRepository.HostNameId == filteredHostNameId && !m.File.StartsWith("obsolete"))
            .Select(m => m.Id)
            .ToList()
            .AssertCount(2, "Precondition: the filtered repository has models.");

        var searchResult = await controller.Search(string.Empty, new[] { repositoryName });

        Assert.IsNotNull(searchResult);
        Assert.AreEqual(parentHostNameId, searchResult.HostNameId);
        Assert.AreEqual(0, searchResult.Models.Count);
        searchResult.SubsidiarySites
            .AssertCount(1)
            .AssertSingleItem(filteredHostNameId, 2, subsidiarySites => subsidiarySites.AssertCount(0));
        CollectionAssert.AreEquivalent(expectedModelIds.ToList(), searchResult.GetAllModels().Select(m => m.Id).ToList());
    }

    [TestMethod]
    public async Task SearchFilterByUnknownRepositoryNameFindsNothing()
    {
        var searchResult = await controller.Search(string.Empty, new[] { "no-such-repository" });

        Assert.AreEqual(null, searchResult);
    }

    [TestMethod]
    public async Task SearchFilterByBlankRepositoryNamesKeepsAllModels()
    {
        var searchResult = await controller.Search(string.Empty, new[] { string.Empty });

        Assert.IsNotNull(searchResult);
        searchResult.GetAllModels().AssertCount(88);
    }

    [TestMethod]
    public async Task SearchNameFilterByIssuer()
    {
        var searchResult = await controller.Search("entUCK", null, new string[] { "Alysa_Bahringer@hotmail.com" });
        Assert.IsNotNull(searchResult);
        searchResult.GetAllModels().AssertCount(1)
        .AssertSingleItem(m => m.Id == 22, m => Assert.AreEqual("Kentucky", m.Name))
        .AssertSingleItem(m => m.Id == 22, m => Assert.AreEqual("Alysa_Bahringer@hotmail.com", m.Issuer));
    }

    [TestMethod]
    public async Task SearchNameFilterSchemaLanguage()
    {
        var searchResult = await controller.Search("entUCK", null, null, new string[] { "ili2_3" });
        Assert.IsNotNull(searchResult);
        searchResult.GetAllModels().AssertCount(1)
        .AssertSingleItem(m => m.Id == 27, m => Assert.AreEqual("deposit", m.Name))
        .AssertSingleItem(m => m.Id == 27, m => Assert.AreEqual("Daniela.Hand26@hotmail.com", m.Issuer))
        .AssertSingleItem(m => m.Id == 27, m => Assert.AreEqual("opt/include/specialist_down_sized_kentucky.teicorpus", m.File))
        .AssertSingleItem(m => m.Id == 27, m => Assert.AreEqual("Berkshire hack Georgia", m.ShortDescription));
    }

    [TestMethod]
    public async Task SearchNameFilterByDependsOnModels()
    {
        var searchResult = await controller.Search("ent", null, null, null, new string[] { "synthesizing" });
        Assert.IsNotNull(searchResult);
        searchResult.GetAllModels().AssertCount(1)
        .AssertSingleItem(m => m.Id == 53, m => Assert.AreEqual("capability_Unbranded Granite Table_Intelligent Cotton Table_static", m.Name))
        .AssertSingleItem(m => m.Id == 53, m => Assert.AreEqual("Reverse-engineered Lead orchid", m.ShortDescription))
        .AssertSingleItem(m => m.Id == 53, m => Assert.AreEqual("synthesizing", m.DependsOnModel[1]));
    }

    [TestMethod]
    public async Task SearchPublishedFrom()
    {
        var fromDate = new DateOnly(2021, 8, 2);

        context.Models
            .Where(m => m.PublishingDate.HasValue && DateOnly.FromDateTime(m.PublishingDate.Value) < fromDate)
            .ToList()
            .AssertCount(56, $"Precondition: the testdata contains models published before {fromDate}");

        var searchResult = await controller.Search(string.Empty, publishedFrom: fromDate);
        Assert.IsNotNull(searchResult);
        searchResult
            .GetAllModels()
            .AssertCount(38)
            .AssertSingleItem(m => m.Id == 56, m =>
            {
                Assert.AreEqual("reinvent_maroon_Washington_connect_clear-thinking", m.Name);
                Assert.AreEqual(new DateTime(fromDate, new TimeOnly(1, 9, 54, 868, 377)), m.PublishingDate);
            })
            .AssertSingleItem(m => m.Id == 29, m =>
            {
                Assert.AreEqual("application_Games_hardware_input_Rufiyaa", m.Name);
                Assert.AreEqual(new DateTime(2021, 12, 4, 21, 56, 41, 498, 344), m.PublishingDate);
            });
    }

    [TestMethod]
    public async Task SearchPublishedTo()
    {
        var toDate = new DateOnly(2021, 8, 2);

        context.Models
            .Where(m => m.PublishingDate.HasValue && DateOnly.FromDateTime(m.PublishingDate.Value) > toDate)
            .ToList()
            .AssertCount(43, $"Precondition: the testdata contains models published after {toDate}");

        var searchResult = await controller.Search(string.Empty, publishedTo: toDate);
        Assert.IsNotNull(searchResult);
        searchResult
            .GetAllModels()
            .AssertCount(51)
            .AssertSingleItem(m => m.Id == 56, m =>
            {
                Assert.AreEqual("reinvent_maroon_Washington_connect_clear-thinking", m.Name);
                Assert.AreEqual(new DateTime(toDate, new TimeOnly(1, 9, 54, 868, 377)), m.PublishingDate);
            })
            .AssertSingleItem(m => m.Id == 80, m =>
            {
                Assert.AreEqual("Planner_Focused_Lead", m.Name);
                Assert.AreEqual(new DateTime(2021, 1, 25, 10, 15, 47, 298, 184), m.PublishingDate);
            });
    }

    [TestMethod]
    public async Task SearchPublishedInRange()
    {
        var searchResult = await controller.Search(string.Empty, publishedFrom: new DateOnly(2021, 6, 6), publishedTo: new DateOnly(2021, 6, 27));
        Assert.IsNotNull(searchResult);
        searchResult.GetAllModels().AssertCount(8);
    }

    [TestMethod]
    public async Task SearchPublishedInRangeFromAfterTo()
    {
        var searchResult = await controller.Search(string.Empty, publishedFrom: new DateOnly(2021, 6, 27), publishedTo: new DateOnly(2021, 6, 6));
        Assert.AreEqual(null, searchResult);
    }

    [TestMethod]
    public async Task GetSearchSuggestions()
    {
        const string query = "and";
        var suggestions = await controller.GetSearchSuggestions(query);
        var search = await controller.Search(query);
        Assert.IsNotNull(search);

        CollectionAssert.AreEquivalent(new[]
            {
                "back-end_grey_JBOD",
                "transition_vortals",
                "Iceland Krona_New Israeli Sheqel_matrix_Oklahoma",
                "Handcrafted Fresh Hat_metrics_invoice",
                "Handcrafted Rubber Tuna_Sudanese Pound_syndicate",
                "Iowa_Junctions",
                "Handcrafted Granite Ball_Associate_haptic_Money Market Account_Beauty",
                "bandwidth_auxiliary_Incredible",
                "violet_Metal_calculating",
                "maroon_synthesizing_Awesome",
                "index_transmitting_generate_24/7_Run",
                "Virgin Islands, U.S._withdrawal_CFA Franc BCEAO_THX",
                "capability_Unbranded Granite Table_Intelligent Cotton Table_static",
                "circuit_impactful_Organic",
                "SSL_cutting-edge_Global_platforms",
                "Interactions_convergence_static",
                "Via_West Virginia_withdrawal",
                "deposit",
                "Soft_Health_facilitate_Cotton",
                "bandwidth_Refined Fresh Shoes",
                "back-end_benchmark_Legacy_Future_Crescent",
                "North Dakota_bypass_Gorgeous Steel Keyboard",
                "full-range_Kenyan Shilling_experiences_Money Market Account_Officer",
                "connecting_Distributed_Florida_mission-critical_Awesome Wooden Bacon",
                "Global_Licensed",
                "Generic Plastic Cheese_Infrastructure_Intelligent_quantify",
                "IB_Health_sky blue",
                "Small_withdrawal_transition_Response_Response",
                "initiatives_Customer_neural_Bedfordshire_integrate",
                "Configurable_Division_Underpass",
                "reinvent_maroon_Washington_connect_clear-thinking",
                "Beauty, Industrial & Garden_enhance_Executive_Unions",
                "Home, Music & Toys_User-centric_Dominican Peso_Lights_Savings Account",
                "Bedfordshire",
                "attitude_primary_compress_reboot",
                "relationships_Coordinator",
                "Business-focused_payment_application",
                "homogeneous_Customizable_SSL_lavender",
            },
            suggestions.ToArray());

        CollectionAssert.AreEquivalent(search.GetAllModels().Select(x => x.Name).ToList(), suggestions.ToList());
    }

    [TestMethod]
    public async Task GetSearchSuggestionsWithSchemaLanguageFilter()
    {
        const string query = "and";
        var suggestions = await controller.GetSearchSuggestions(query, null, null, new string[] { "ili2_3" });
        var search = await controller.Search(query);
        Assert.IsNotNull(search);

        CollectionAssert.AreEquivalent(new[]
            {
            "back-end_benchmark_Legacy_Future_Crescent",
            "deposit",
            "Global_Licensed",
            "bandwidth_Refined Fresh Shoes",
            "Home, Music & Toys_User-centric_Dominican Peso_Lights_Savings Account",
            "homogeneous_Customizable_SSL_lavender",
            },
            suggestions.ToArray());
    }

    [TestMethod]
    public async Task GetSearchSuggestionsWithRepositoryNameFilter()
    {
        const string query = "a";
        var repositoryNames = new[] { context.Repositories.Single(r => r.HostNameId == "valentine.net").Name };
        (await controller.GetSearchSuggestions(query))
            .AssertCount(88, "Precondition: models of other repositories match the query too.");

        var suggestions = await controller.GetSearchSuggestions(query, repositoryNames);

        CollectionAssert.AreEquivalent(new[] { "Borders_innovate_mobile", "attitude_primary_compress_reboot" }, suggestions.ToArray());
    }

    [TestMethod]
    public async Task GetSearchSuggestionsNull()
    {
        var suggestions = await controller.GetSearchSuggestions(null);
        suggestions.AssertCount(0);
    }

    [TestMethod]
    public async Task GetSearchSuggestionsEmptyString()
    {
        var suggestions = await controller.GetSearchSuggestions(string.Empty);
        suggestions.AssertCount(0);
    }

    [TestMethod]
    public async Task GetSearchSuggestionsWhitespace()
    {
        var suggestions = await controller.GetSearchSuggestions(" ");
        suggestions.AssertCount(0);
    }

    [TestMethod]
    public async Task GetSearchSuggestionsOnlyQuotes()
    {
        foreach (var query in new[] { "\"", "\"\"", "\" \"" })
        {
            var suggestions = await controller.GetSearchSuggestions(query);
            suggestions.AssertCount(0);
        }
    }
}
