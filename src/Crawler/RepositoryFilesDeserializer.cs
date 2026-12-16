using ModelRepoBrowser.Crawler.XmlModels;
using System.Xml;
using System.Xml.Serialization;

namespace ModelRepoBrowser.Crawler;

public static class RepositoryFilesDeserializer
{
    private const string Interlis23Namespace = "http://www.interlis.ch/INTERLIS2.3";

    private static T? DeserializeDatasection<T>(Stream stream)
    {
        if (stream is null) return default(T);

        try
        {
            using var xmlReader = XmlReader.Create(stream, CreateReaderSettings());
            xmlReader.ReadToDescendant("DATASECTION");

            return (T?)GetSerializer<T>(xmlReader.NamespaceURI).Deserialize(xmlReader.ReadSubtree());
        }
        catch (Exception ex) when (ex is XmlException || ex is InvalidOperationException)
        {
            return default(T);
        }
    }

    /// <summary>
    /// Repository files are INTERLIS 2.3 transfers, with or without the INTERLIS namespace as default namespace. The XML
    /// models declare no namespace, so the namespace of DATASECTION is applied to all their elements.
    /// </summary>
    /// <remarks>
    /// .NET keeps the code it generates for a serializer with a default namespace for the life of the process. Only the
    /// known namespaces get a serializer of their own, so a repository cannot grow memory by inventing new namespaces.
    /// A file in any other namespace is read without one and fails to deserialize.
    /// </remarks>
    private static XmlSerializer GetSerializer<T>(string namespaceUri)
        => string.Equals(namespaceUri, Interlis23Namespace, StringComparison.Ordinal)
            ? Serializers<T>.Interlis23
            : Serializers<T>.WithoutNamespace;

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
    /// The serializers for <typeparamref name="T"/>, created once. <see cref="XmlSerializer"/> is thread safe.
    /// </summary>
    private static class Serializers<T>
    {
        public static readonly XmlSerializer WithoutNamespace = new(typeof(T));

        public static readonly XmlSerializer Interlis23 = new(typeof(T), Interlis23Namespace);
    }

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
