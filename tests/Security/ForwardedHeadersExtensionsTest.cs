using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using Microsoft.VisualStudio.TestTools.UnitTesting;
using System.Net;

namespace ModelRepoBrowser.Security;

[TestClass]
public class ForwardedHeadersExtensionsTest
{
    private const string TraefikPod = "10.42.1.17";
    private const string LoadBalancer = "172.21.4.9";

    [TestMethod]
    [DataRow("203.0.113.7")]
    [DataRow("2001:db8:1234:5678::9")]
    public async Task UsesClientAddressAppendedByCloudflare(string client)
    {
        // Arrange
        var context = CreateContext(TraefikPod, $"{client}, {LoadBalancer}");

        // Act
        await ApplyForwardedHeaders(context);

        // Assert
        Assert.AreEqual(IPAddress.Parse(client), context.Connection.RemoteIpAddress);
    }

    [TestMethod]
    public async Task IgnoresEntriesSentByClient()
    {
        // Arrange: the client sent "198.51.100.23, 10.0.0.1", Cloudflare appended the real address.
        var context = CreateContext(TraefikPod, $"198.51.100.23, 10.0.0.1, 203.0.113.7, {LoadBalancer}");

        // Act
        await ApplyForwardedHeaders(context);

        // Assert
        Assert.AreEqual(IPAddress.Parse("203.0.113.7"), context.Connection.RemoteIpAddress);
    }

    [TestMethod]
    public async Task UsesClientAddressWithoutLoadBalancerHop()
    {
        // Arrange
        var context = CreateContext(TraefikPod, "198.51.100.23, 203.0.113.7");

        // Act
        await ApplyForwardedHeaders(context);

        // Assert
        Assert.AreEqual(IPAddress.Parse("203.0.113.7"), context.Connection.RemoteIpAddress);
    }

    [TestMethod]
    public async Task TrustsIPv4MappedProxyAddress()
    {
        // Arrange: Kestrel on a dual mode socket reports IPv4 peers as IPv4 mapped IPv6 addresses.
        var context = CreateContext($"::ffff:{TraefikPod}", $"203.0.113.7, {LoadBalancer}");

        // Act
        await ApplyForwardedHeaders(context);

        // Assert
        Assert.AreEqual(IPAddress.Parse("203.0.113.7"), context.Connection.RemoteIpAddress);
    }

    [TestMethod]
    [DataRow("100.64.12.3")]
    [DataRow("169.254.7.1")]
    [DataRow("fe80::1")]
    public async Task TrustsProxyInSharedOrLinkLocalNetwork(string proxy)
    {
        // Arrange: the pod network of the cluster is not documented and may use these ranges.
        var context = CreateContext(proxy, $"198.51.100.23, 203.0.113.7, {LoadBalancer}");

        // Act
        await ApplyForwardedHeaders(context);

        // Assert
        Assert.AreEqual(IPAddress.Parse("203.0.113.7"), context.Connection.RemoteIpAddress);
    }

    [TestMethod]
    public async Task IgnoresHeadersFromPublicPeer()
    {
        // Arrange: a client that connects directly cannot choose its address.
        var context = CreateContext("203.0.113.50", "198.51.100.23", "https");

        // Act
        await ApplyForwardedHeaders(context);

        // Assert
        Assert.AreEqual(IPAddress.Parse("203.0.113.50"), context.Connection.RemoteIpAddress);
        Assert.AreEqual("http", context.Request.Scheme);
    }

    [TestMethod]
    public async Task UsesSchemeFromTrustedProxy()
    {
        // Arrange
        var context = CreateContext(TraefikPod, $"203.0.113.7, {LoadBalancer}", "https");

        // Act
        await ApplyForwardedHeaders(context);

        // Assert
        Assert.AreEqual("https", context.Request.Scheme);
    }

    [TestMethod]
    public async Task ConfiguredNetworksReplaceDefaults()
    {
        // Arrange
        var configuration = new Dictionary<string, string?> { [$"{ForwardedHeadersExtensions.TrustedNetworksKey}:0"] = "198.51.100.0/24" };
        var fromConfiguredNetwork = CreateContext("198.51.100.10", "203.0.113.7");
        var fromDefaultNetwork = CreateContext(TraefikPod, "203.0.113.7");

        // Act
        await ApplyForwardedHeaders(fromConfiguredNetwork, configuration);
        await ApplyForwardedHeaders(fromDefaultNetwork, configuration);

        // Assert
        Assert.AreEqual(IPAddress.Parse("203.0.113.7"), fromConfiguredNetwork.Connection.RemoteIpAddress);
        Assert.AreEqual(IPAddress.Parse(TraefikPod), fromDefaultNetwork.Connection.RemoteIpAddress);
    }

    [TestMethod]
    [DataRow("10.0.0.0/33")]
    [DataRow("traefik")]
    public void InvalidNetworkThrows(string network)
    {
        // Arrange
        var configuration = BuildConfiguration(new Dictionary<string, string?> { [$"{ForwardedHeadersExtensions.TrustedNetworksKey}:0"] = network });

        // Act and Assert
        Assert.ThrowsExactly<InvalidOperationException>(() => new ServiceCollection().AddTrustedForwardedHeaders(configuration));
    }

    [TestMethod]
    [DataRow("0.0.0.0/0")]
    [DataRow("::/0")]
    public void NetworkWithEveryAddressThrows(string network)
    {
        // Arrange
        var configuration = BuildConfiguration(new Dictionary<string, string?>
        {
            [$"{ForwardedHeadersExtensions.TrustedNetworksKey}:0"] = "10.0.0.0/8",
            [$"{ForwardedHeadersExtensions.TrustedNetworksKey}:1"] = network,
        });

        // Act
        var exception = Assert.ThrowsExactly<InvalidOperationException>(() => new ServiceCollection().AddTrustedForwardedHeaders(configuration));

        // Assert
        StringAssert.Contains(exception.Message, network);
        StringAssert.Contains(exception.Message, "every address");
    }

    private static DefaultHttpContext CreateContext(string remoteAddress, string forwardedFor, string? forwardedProto = null)
    {
        var context = new DefaultHttpContext();
        context.Request.Scheme = "http";
        context.Connection.RemoteIpAddress = IPAddress.Parse(remoteAddress);
        context.Request.Headers[ForwardedHeadersDefaults.XForwardedForHeaderName] = forwardedFor;
        if (forwardedProto is not null) context.Request.Headers[ForwardedHeadersDefaults.XForwardedProtoHeaderName] = forwardedProto;
        return context;
    }

    private static Task ApplyForwardedHeaders(HttpContext context, Dictionary<string, string?>? configuration = null)
    {
        var options = new ServiceCollection()
            .AddTrustedForwardedHeaders(BuildConfiguration(configuration ?? []))
            .BuildServiceProvider()
            .GetRequiredService<IOptions<ForwardedHeadersOptions>>();
        var middleware = new ForwardedHeadersMiddleware(_ => Task.CompletedTask, NullLoggerFactory.Instance, options);
        return middleware.Invoke(context);
    }

    private static IConfiguration BuildConfiguration(Dictionary<string, string?> values) =>
        new ConfigurationBuilder().AddInMemoryCollection(values).Build();
}
