using ModelRepoBrowser.Crawler.XmlModels;
using System.Xml;
using System.Xml.Serialization;

namespace ModelRepoBrowser.Crawler;

public static class RepositoryFilesDeserializer
{
    private static T? DeserializeDatasection<T>(Stream stream)
    {
        if (stream is null) return default(T);

        try
        {
            using var xmlReader = XmlReader.Create(stream, CreateReaderSettings());
            xmlReader.ReadToDescendant("DATASECTION");

            // Repository files are INTERLIS 2.3 transfers, with or without the INTERLIS namespace as default namespace.
            // The XML models declare no namespace, so the namespace of DATASECTION is applied to all their elements.
            var serializer = new XmlSerializer(typeof(T), xmlReader.NamespaceURI);
            return (T?)serializer.Deserialize(xmlReader.ReadSubtree());
        }
        catch (Exception ex) when (ex is XmlException || ex is InvalidOperationException)
        {
            return default(T);
        }
    }

    /// <summary>
    /// Repository files come from any repository in the tree. A file with a DTD is rejected, so it can neither expand
    /// entities nor make the reader fetch external resources.
    /// </summary>
    private static XmlReaderSettings CreateReaderSettings() => new()
    {
        DtdProcessing = DtdProcessing.Prohibit,
        XmlResolver = null,
    };

    /// <summary>
    /// Parse an ilisite.xml from an <paramref name="xmlStream"/>.
    /// </summary>
    /// <param name="xmlStream">The XML-<see cref="Stream"/> that contains an ilisite.xml.</param>
    /// <returns>The parsed <see cref="Site"/> object of the ilisite.xml.</returns>
    /// <exception cref="InvalidOperationException">Could not deserialize the provided XML.</exception>
    internal static Site? ParseIliSite(Stream xmlStream)
    {
        var dataSection = DeserializeDatasection<IliSitesDataSection>(xmlStream);
        return dataSection?.SiteMetadata?.Site;
    }

    /// <summary>
    /// Parse an ilimodels.xml from an <paramref name="xmlStream"/>.
    /// </summary>
    /// <param name="xmlStream">The XML-<see cref="Stream"/> that contains an ilimodels.xml.</param>
    /// <returns>Flat list of all parsed ModelsMetadata contained in ilimodels.xml.</returns>
    /// <exception cref="InvalidOperationException">Could not deserialize the provided XML.</exception>
    internal static IEnumerable<ModelMetadata> ParseIliModels(Stream xmlStream)
    {
        var dataSection = DeserializeDatasection<IliModelsDatasection>(xmlStream);
        var result = dataSection?.Items?
                            .Where(x => x?.ModelMetadata is not null)
                            .SelectMany(x => x.ModelMetadata);

        return result ?? Enumerable.Empty<ModelMetadata>();
    }

    /// <summary>
    /// Parse an ilidata.xml from an <paramref name="xmlStream"/>.
    /// </summary>
    /// <param name="xmlStream">The XML-<see cref="Stream"/> that contains an ilidata.xml.</param>
    /// <returns>Flat list of all parsed Catalog-DatasetMetadata contained in ilidata.xml.</returns>
    /// <exception cref="InvalidOperationException">Could not deserialize the provided XML.</exception>
    internal static IEnumerable<DatasetMetadata> ParseIliData(Stream xmlStream)
    {
        var dataSection = DeserializeDatasection<IliDataDatasection>(xmlStream);

        var result = dataSection?.DatasetIdx16DataIndex?
                            .Where(x => x?.DatasetMetadata is not null)
                            .SelectMany(x => x.DatasetMetadata)
                            .Where(CrawlerHelperExtensions.IsCatalog);

        return result ?? Enumerable.Empty<DatasetMetadata>();
    }
}
