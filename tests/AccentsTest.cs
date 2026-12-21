using Microsoft.EntityFrameworkCore;
using Microsoft.VisualStudio.TestTools.UnitTesting;

namespace ModelRepoBrowser.Search;

[TestClass]
public class AccentsTest
{
    [TestMethod]
    [DataRow("Gewässer Öl Zürich ÄÖÜ äöü")]
    [DataRow("aménagement à la française où ça ÀÂÇÉÈÊËÎÏÔÙÛŸ")]
    [DataRow("città perché più così Ì Ò")]
    [DataRow("Straße STRAẞE")]
    [DataRow("æ Æ œ Œ ø Ø å Å ñ ÿ")]
    [DataRow("đ Đ ł Ł ı ŀ Ŀ")]
    [DataRow("d’aménagement ‘a’ ‚b‛ “c” „d‟ «e» ‹f›")]
    [DataRow("a\u2010b\u2011c\u2012d\u2013e\u2014f\u2015g\u2212h")]
    [DataRow("Gewa\u0308sser")]
    [DataRow("VSADSS_2020_LV95")]
    public async Task RemoveAgreesWithPostgresUnaccent(string text)
    {
        await using var context = ContextFactory.CreateContext();
        var unaccented = await context.Database
            .SqlQuery<string>($"""SELECT unaccent({text}) AS "Value" """)
            .SingleAsync();

        Assert.AreEqual(unaccented, Accents.Remove(text), $"Text <{text}>");
    }
}
