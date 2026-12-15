using Microsoft.VisualStudio.TestTools.UnitTesting;
using System.Net;

namespace ModelRepoBrowser.Security;

[TestClass]
public class ClientPartitionKeyTest
{
    [TestMethod]
    [DataRow("203.0.113.7", "203.0.113.7")]
    [DataRow("::ffff:203.0.113.7", "203.0.113.7")]
    [DataRow("2001:db8:1234:5678::9", "2001:db8:1234:5678::/64")]
    [DataRow("2001:db8:1234:5678:ffff:ffff:ffff:ffff", "2001:db8:1234:5678::/64")]
    public void FromReturnsClientAddressOrItsIPv6Network(string clientAddress, string expected)
    {
        // Act
        var key = ClientPartitionKey.From(IPAddress.Parse(clientAddress));

        // Assert
        Assert.AreEqual(expected, key);
    }

    [TestMethod]
    public void FromSeparatesIPv6Networks()
    {
        // Act
        var first = ClientPartitionKey.From(IPAddress.Parse("2001:db8:1234:5678::9"));
        var second = ClientPartitionKey.From(IPAddress.Parse("2001:db8:1234:5679::9"));

        // Assert
        Assert.AreNotEqual(first, second);
    }

    [TestMethod]
    public void FromWithoutAddressReturnsSharedKey()
    {
        // Act
        var key = ClientPartitionKey.From(null);

        // Assert
        Assert.AreEqual("unknown", key);
    }
}
