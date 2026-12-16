using Microsoft.VisualStudio.TestTools.UnitTesting;
using ModelRepoBrowser.Crawler;
using System.Text;

namespace ModelRepoBrowser;

[TestClass]
public class RepositoryFilesDeserializerTest
{
    [TestMethod]
    [DataRow("", DisplayName = "no namespace")]
    [DataRow(" xmlns=\"http://www.interlis.ch/INTERLIS2.3\"", DisplayName = "INTERLIS 2.3 namespace")]
    public void ParseIliSiteReadsKnownNamespaces(string namespaceDeclaration)
    {
        using var stream = CreateIliSite(namespaceDeclaration);

        var site = RepositoryFilesDeserializer.ParseIliSite(stream);

        Assert.IsNotNull(site);
        Assert.AreEqual("Namespace Test", site.Name);
    }

    [TestMethod]
    public void ParseIliSiteRejectsOtherNamespaces()
    {
        using var stream = CreateIliSite(" xmlns=\"http://example.com/other\"");

        Assert.IsNull(RepositoryFilesDeserializer.ParseIliSite(stream));
    }

    private static MemoryStream CreateIliSite(string namespaceDeclaration)
        => new(Encoding.UTF8.GetBytes($"""
            <?xml version="1.0" encoding="UTF-8"?>
            <TRANSFER{namespaceDeclaration}>
              <DATASECTION>
                <IliSite09.SiteMetadata BID="b0">
                  <IliSite09.SiteMetadata.Site TID="1">
                    <Name>Namespace Test</Name>
                  </IliSite09.SiteMetadata.Site>
                </IliSite09.SiteMetadata>
              </DATASECTION>
            </TRANSFER>
            """));
}
