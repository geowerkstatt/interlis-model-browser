using ModelRepoBrowser.Crawler.XmlModels;
using ModelRepoBrowser.Models;
using System.Collections.Concurrent;
using System.Security.Cryptography;

namespace ModelRepoBrowser.Crawler;

/// <inheritdoc />
public class RepositoryCrawler : IRepositoryCrawler
{
    private readonly ILogger<RepositoryCrawler> logger;
    private readonly HttpClient httpClient;
    private ConcurrentDictionary<string, Repository> modelRepositories;

    public RepositoryCrawler(ILogger<RepositoryCrawler> logger, IHttpClientFactory httpClientFactory)
    {
        this.logger = logger;
        httpClient = httpClientFactory.CreateClient(RepositoryCrawlerServiceCollectionExtensions.HttpClientName);
    }

    /// <inheritdoc />
    public async Task FetchInterlisFiles(IEnumerable<InterlisFile> existingFiles, IEnumerable<Repository> repositories, CancellationToken cancellationToken)
    {
        var allFiles = existingFiles.ToDictionary(f => f.MD5, StringComparer.OrdinalIgnoreCase);
        foreach (var repository in repositories)
        {
            foreach (var model in repository.Models)
            {
                InterlisFile? file;
                if (!string.IsNullOrEmpty(model.MD5) && allFiles.TryGetValue(model.MD5, out file))
                {
                    model.FileContent = file;
                    continue;
                }

                var modelFileUrl = model.ModelRepository.Uri.Append(model.File);
                file = await FetchInterlisFile(modelFileUrl, cancellationToken).ConfigureAwait(false);
                if (file != null)
                {
                    if (!allFiles.TryAdd(file.MD5, file))
                    {
                        file = allFiles[file.MD5];
                    }

                    model.FileContent = file;
                    if (string.IsNullOrEmpty(model.MD5))
                    {
                        model.MD5 = file.MD5;
                    }
                    else if (!model.MD5.Equals(file.MD5, StringComparison.OrdinalIgnoreCase))
                    {
                        logger.LogWarning("The MD5 Hash of Model <{Model}> ({MD5Model}) does not match that of the file <{URL}> ({MD5File}).", model.Name, model.MD5, modelFileUrl, file.MD5);
                    }
                }
            }
        }
    }

    /// <inheritdoc />
    public async Task<IDictionary<string, Repository>> CrawlModelRepositories(RepositoryCrawlerOptions options, CancellationToken cancellationToken)
    {
        modelRepositories = new ConcurrentDictionary<string, Repository>();

        if (!Uri.TryCreate(options.RootRepositoryUri, UriKind.Absolute, out var rootRepositoryUri))
        {
            logger.LogError($"Unable to parse configuration {RepositoryCrawlerOptions.SectionName}:{nameof(RepositoryCrawlerOptions.RootRepositoryUri)}.");
            return modelRepositories;
        }

        var ignoreList = new List<Uri>();
        foreach (var ignoredUrlString in options.RepositoryIgnoreList)
        {
            if (Uri.TryCreate(ignoredUrlString, UriKind.Absolute, out var ignoredUrl))
            {
                ignoreList.Add(ignoredUrl);
            }
            else
            {
                logger.LogWarning($"Unable to parse URL <{ignoredUrlString}> from {RepositoryCrawlerOptions.SectionName}:{nameof(RepositoryCrawlerOptions.RepositoryIgnoreList)}.");
            }
        }

        await CrawlRepositories(rootRepositoryUri, ignoreList, null, cancellationToken).ConfigureAwait(false);
        return modelRepositories;
    }

    private async Task<Repository?> CrawlRepositories(Uri rootRepositoryUri, List<Uri> ignoreList, Repository? parent, CancellationToken cancellationToken)
    {
        if (!rootRepositoryUri.IsHttpOrHttps())
        {
            logger.LogWarning("Repository <{RepositoryUri}> is skipped: only http and https are allowed.", rootRepositoryUri);
            return null;
        }

        if (IsIgnored(rootRepositoryUri, ignoreList))
        {
            if (logger.IsEnabled(LogLevel.Debug))
            {
                logger.LogDebug("Repository <{RepositoryUri}> is ignored", rootRepositoryUri);
            }

            return null;
        }

        rootRepositoryUri = await PreferHttpsIfAvailable(rootRepositoryUri, cancellationToken).ConfigureAwait(false);

        if (modelRepositories.TryGetValue(rootRepositoryUri.AbsoluteUri, out var existingRepository))
        {
            if (parent != null)
            {
                existingRepository.ParentSites.Add(parent);
            }

            return existingRepository;
        }

        var (root, subsidiarys) = await AnalyseRepository(rootRepositoryUri, parent, cancellationToken).ConfigureAwait(false);
        if (root is not null && modelRepositories.TryAdd(rootRepositoryUri.AbsoluteUri, root))
        {
            var subsidiarySites = new HashSet<Repository>();
            foreach (var subsidiary in subsidiarys)
            {
                var subsidiaryRepository = await CrawlRepositories(subsidiary, ignoreList, root, cancellationToken).ConfigureAwait(false);
                if (subsidiaryRepository != null)
                {
                    subsidiarySites.Add(subsidiaryRepository);
                }
            }

            root.SubsidiarySites = subsidiarySites;
        }

        return root;
    }

    private async Task<(Repository? Repository, IEnumerable<Uri> SubsidiaryRepositories)> AnalyseRepository(Uri repositoryUri, Repository? parent, CancellationToken cancellationToken)
    {
        try
        {
            var ilisiteTask = ParseIlisite(repositoryUri, cancellationToken);
            var modelsTask = CrawlIlimodels(repositoryUri, cancellationToken);
            var metadatasTask = CrawlIlidata(repositoryUri, cancellationToken);

            var ilisite = await ilisiteTask.ConfigureAwait(false);
            var models = await modelsTask.ConfigureAwait(false);
            var metadatas = await metadatasTask.ConfigureAwait(false);

            if (ilisite is null) return (null, Enumerable.Empty<Uri>());

            var repository = new Repository
            {
                HostNameId = repositoryUri.AbsoluteUri,
                Uri = repositoryUri,
                Name = ilisite.Name ?? repositoryUri.Host,
                Title = ilisite.Title,
                ShortDescription = ilisite.shortDescription,
                Owner = ilisite.Owner,
                TechnicalContact = ilisite.technicalContact,
                Models = models,
                Catalogs = metadatas,
            };

            if (parent != null)
            {
                repository.ParentSites.Add(parent);
            }

            foreach (var model in models)
            {
                model.ModelRepository = repository;
            }

            return (repository, GetSubsidiarySiteUris(ilisite, repositoryUri));
        }
        catch (Exception ex) when (ex is HttpRequestException || ex is InvalidOperationException || IsTimeout(ex, cancellationToken))
        {
            logger.LogError(ex, "Analysis of {Repository} failed.", repositoryUri);
            return (null, Enumerable.Empty<Uri>());
        }
    }

    private List<Uri> GetSubsidiarySiteUris(Site ilisite, Uri repositoryUri)
    {
        var subsidiarySiteUris = new List<Uri>();
        foreach (var location in ilisite.subsidiarySites ?? [])
        {
            if (location?.value is null) continue;

            if (Uri.TryCreate(location.value, UriKind.Absolute, out var subsidiarySiteUri))
            {
                subsidiarySiteUris.Add(subsidiarySiteUri);
            }
            else
            {
                logger.LogWarning("Subsidiary site <{SubsidiarySite}> of <{Repository}> is skipped: it is not an absolute URI.", location.value, repositoryUri);
            }
        }

        return subsidiarySiteUris;
    }

    private async Task<ISet<Catalog>> CrawlIlidata(Uri repositoryUri, CancellationToken cancellationToken)
    {
        var ilidataUri = GetIlidataUrl(repositoryUri);
        try
        {
            using (var ilidataStream = await GetStreamFromUrl(ilidataUri, cancellationToken).ConfigureAwait(false))
            {
                return RepositoryFilesDeserializer.ParseIliData(ilidataStream)
                    .Select(m => new Catalog
                    {
                        Identifier = m.id,
                        Version = m.version,
                        PublishingDate = DateTime.SpecifyKind(m.publishingDate.Date, DateTimeKind.Utc),
                        PrecursorVersion = m.precursorVersion,
                        Owner = m.owner,
                        Title = m.GetTitle(),
                        File = m.GetFiles().Select(f => repositoryUri.Append(f).AbsoluteUri).ToList(),
                        ReferencedModels = m.GetReferencedModels(),
                    })
                    .RemovePrecursorCatalogVersions()
                    .ToHashSet();
            }
        }
        catch (Exception ex) when (ex is HttpRequestException || IsTimeout(ex, cancellationToken))
        {
            logger.LogWarning(ex, "Could not analyse {IliDataUri}.", ilidataUri);
        }

        return new HashSet<Catalog>();
    }

    private async Task<ISet<Model>> CrawlIlimodels(Uri repositoryUri, CancellationToken cancellationToken)
    {
        var ilimodelsUri = GetIlimodelsUrl(repositoryUri);
        using (var ilimodelsStream = await GetStreamFromUrl(ilimodelsUri, cancellationToken).ConfigureAwait(false))
        {
            var models = RepositoryFilesDeserializer.ParseIliModels(ilimodelsStream)
                .Select(model => new Model
                {
                    Name = model.Name,
                    SchemaLanguage = model.SchemaLanguage,
                    File = model.File,
                    Version = model.Version,
                    PublishingDate = model.publishingDate?.ToUniversalTime(),
                    DependsOnModel = model.dependsOnModel.Where(s => !string.IsNullOrEmpty(s?.value)).Select(m => m.value!).ToList(),
                    ShortDescription = model.shortDescription,
                    Title = model.Title,
                    Issuer = model.Issuer,
                    TechnicalContact = model.technicalContact,
                    FurtherInformation = model.furtherInformation,
                    MD5 = model.md5,
                    Tags = model.Tags?.Split(',').Distinct().ToList() ?? new List<string>(),
                })
                .ToHashSet();

            return models;
        }
    }

    private async Task<Site?> ParseIlisite(Uri repositoryUri, CancellationToken cancellationToken)
    {
        var ilisiteUri = GetIlisiteUrl(repositoryUri);
        using (var ilisiteStream = await GetStreamFromUrl(ilisiteUri, cancellationToken).ConfigureAwait(false))
        {
            return RepositoryFilesDeserializer.ParseIliSite(ilisiteStream);
        }
    }

    private async Task<InterlisFile?> FetchInterlisFile(Uri fileUri, CancellationToken cancellationToken)
    {
        if (logger.IsEnabled(LogLevel.Debug))
        {
            logger.LogDebug("Download INTERLIS file <{URL}>", fileUri);
        }

        try
        {
            using var stream = await GetStreamFromUrl(fileUri, cancellationToken).ConfigureAwait(false);
            var md5 = await GetMD5FromStream(stream, cancellationToken).ConfigureAwait(false);
            stream.Seek(0, SeekOrigin.Begin);
            using var reader = new StreamReader(stream, leaveOpen: true);
            var content = await reader.ReadToEndAsync(cancellationToken).ConfigureAwait(false);
            return new InterlisFile
            {
                MD5 = md5,
                Content = content,
            };
        }
        catch (Exception ex) when (ex is HttpRequestException || IsTimeout(ex, cancellationToken))
        {
            logger.LogError(ex, "Failed to download INTERLIS file <{URL}>", fileUri);
            return null;
        }
    }

    private async Task<MemoryStream> GetStreamFromUrl(Uri url, CancellationToken cancellationToken)
    {
        // Reading the whole response before returning makes HttpClient.MaxResponseContentBufferSize limit its size.
        using var response = await httpClient.GetAsync(url, HttpCompletionOption.ResponseContentRead, cancellationToken).ConfigureAwait(false);
        response.EnsureSuccessStatusCode();
        var body = await response.Content.ReadAsByteArrayAsync(cancellationToken).ConfigureAwait(false);
        return new MemoryStream(body, writable: false);
    }

    internal async Task<string> GetMD5FromStream(Stream stream, CancellationToken cancellationToken)
    {
#pragma warning disable CA5351 // Do Not Use Broken Cryptographic Algorithms
        using var md5 = MD5.Create();
#pragma warning restore CA5351 // Do Not Use Broken Cryptographic Algorithms
        var hash = await md5.ComputeHashAsync(stream, cancellationToken).ConfigureAwait(false);
        return Convert.ToHexString(hash);
    }

    private async Task<Uri> PreferHttpsIfAvailable(Uri uri, CancellationToken cancellationToken)
    {
        if (Uri.UriSchemeHttps.Equals(uri.Scheme, StringComparison.OrdinalIgnoreCase))
            return uri;

        try
        {
            var httpsUri = new Uri(uri.OriginalString.Replace(Uri.UriSchemeHttp, Uri.UriSchemeHttps, StringComparison.OrdinalIgnoreCase));
            using (var request = new HttpRequestMessage(HttpMethod.Head, httpsUri))
            {
                using var response = await httpClient.SendAsync(request, cancellationToken).ConfigureAwait(false);
                return response.IsSuccessStatusCode ? httpsUri : uri;
            }
        }
        catch (Exception ex) when (ex is HttpRequestException || IsTimeout(ex, cancellationToken))
        {
            return uri;
        }
    }

    /// <summary>
    /// Whether <paramref name="exception"/> ended a single request rather than the crawl. An
    /// <see cref="OperationCanceledException"/> that was not requested through <paramref name="cancellationToken"/>
    /// comes from <see cref="HttpClient.Timeout"/>: the request failed, but the crawl goes on.
    /// </summary>
    private static bool IsTimeout(Exception exception, CancellationToken cancellationToken)
        => exception is OperationCanceledException && !cancellationToken.IsCancellationRequested;

    /// <summary>
    /// Check if the specified <paramref name="url"/> matches any of the URLs in the <paramref name="ignoreList"/>.
    /// </summary>
    private bool IsIgnored(Uri url, List<Uri> ignoreList)
        => ignoreList.Any(ignoredUri =>
            string.Equals(ignoredUri.Host, url.Host, StringComparison.OrdinalIgnoreCase)
            && AddUrlPathSeparator(url.AbsolutePath).StartsWith(AddUrlPathSeparator(ignoredUri.AbsolutePath), StringComparison.OrdinalIgnoreCase));

    private string AddUrlPathSeparator(string urlPath)
        => urlPath.EndsWith('/') ? urlPath : urlPath + '/';

    private static Uri GetIlisiteUrl(Uri baseUri) => baseUri.Append("/ilisite.xml");

    private static Uri GetIlimodelsUrl(Uri baseUri) => baseUri.Append("/ilimodels.xml");

    private static Uri GetIlidataUrl(Uri baseUri) => baseUri.Append("/ilidata.xml");
}
