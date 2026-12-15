using System.Net;
using System.Net.Sockets;

namespace ModelRepoBrowser.Security;

/// <summary>
/// Groups requests by client, so that each client has its own rate limit.
/// </summary>
internal static class ClientPartitionKey
{
    /// <summary>
    /// An IPv6 client usually gets a whole /64 network and can choose any address in it.
    /// </summary>
    private const int IPv6ClientNetworkBytes = 8;

    /// <summary>
    /// Returns the IPv4 address, or the /64 network of an IPv6 address, of the client.
    /// </summary>
    public static string From(IPAddress? clientAddress)
    {
        if (clientAddress is null) return "unknown";
        if (clientAddress.IsIPv4MappedToIPv6) clientAddress = clientAddress.MapToIPv4();
        if (clientAddress.AddressFamily != AddressFamily.InterNetworkV6) return clientAddress.ToString();

        var bytes = clientAddress.GetAddressBytes();
        Array.Clear(bytes, IPv6ClientNetworkBytes, bytes.Length - IPv6ClientNetworkBytes);
        return $"{new IPAddress(bytes)}/64";
    }
}
