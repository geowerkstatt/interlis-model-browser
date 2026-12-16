using Microsoft.AspNetCore.HttpOverrides;
using IPNetwork = System.Net.IPNetwork;

namespace ModelRepoBrowser.Security;

/// <summary>
/// Takes the client address and scheme of a request from the <c>X-Forwarded-For</c> and
/// <c>X-Forwarded-Proto</c> headers that trusted reverse proxies add.
/// </summary>
/// <remarks>
/// In production a request passes Cloudflare, a load balancer and Traefik. Cloudflare appends the address
/// of the client to <c>X-Forwarded-For</c>, after any entries the client sent itself. The middleware reads
/// the header from the right, skips the hops from trusted networks and stops at the first address outside
/// them. So the entries a client puts in front of its own address are never used.
/// </remarks>
public static class ForwardedHeadersExtensions
{
    public const string TrustedNetworksKey = "ForwardedHeaders:TrustedNetworks";

    /// <summary>
    /// Private, shared address space (100.64.0.0/10), link-local and loopback networks. A client on the
    /// internet never has such an address, and only the reverse proxy may connect to the app in the cluster.
    /// The pod network of the cluster is not documented, and the network policy of the deployment treats
    /// 100.64.0.0/10 and 169.254.0.0/16 as private too.
    /// </summary>
    internal static readonly IReadOnlyList<string> DefaultTrustedNetworks =
    [
        "10.0.0.0/8",
        "172.16.0.0/12",
        "192.168.0.0/16",
        "100.64.0.0/10",
        "169.254.0.0/16",
        "127.0.0.0/8",
        "::1/128",
        "fc00::/7",
        "fe80::/10",
    ];

    /// <summary>
    /// Configures the forwarded headers middleware to trust the proxies in the networks of
    /// <see cref="TrustedNetworksKey"/>, or in <see cref="DefaultTrustedNetworks"/> if none are configured.
    /// </summary>
    /// <exception cref="InvalidOperationException">
    /// A configured network is not in CIDR notation, or has prefix length 0 and so would trust every address.
    /// </exception>
    public static IServiceCollection AddTrustedForwardedHeaders(this IServiceCollection services, IConfiguration configuration)
    {
        var configuredNetworks = configuration.GetSection(TrustedNetworksKey).Get<string[]>();
        var trustedNetworks = (configuredNetworks ?? DefaultTrustedNetworks).Select(ParseNetwork).ToList();

        return services.Configure<ForwardedHeadersOptions>(options =>
        {
            options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;

            // No hop limit: the walk ends at the first address outside the trusted networks.
            options.ForwardLimit = null;
            options.KnownProxies.Clear();
            options.KnownIPNetworks.Clear();
            trustedNetworks.ForEach(options.KnownIPNetworks.Add);
        });
    }

    private static IPNetwork ParseNetwork(string network)
    {
        if (!IPNetwork.TryParse(network, out var parsed))
        {
            throw new InvalidOperationException($"'{network}' in {TrustedNetworksKey} is not a network in CIDR notation, for example 10.0.0.0/8.");
        }

        if (parsed.PrefixLength == 0)
        {
            throw new InvalidOperationException($"'{network}' in {TrustedNetworksKey} contains every address, so every client could choose its own address in X-Forwarded-For.");
        }

        return parsed;
    }
}
