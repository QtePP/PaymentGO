using System.Text.Json;
using PaymentGo;

static void Check(bool ok, string reason)
{
    if (!ok) throw new InvalidOperationException(reason);
}

const string address = "http://127.0.0.1:54290/";
string Ready(string url) => JsonSerializer.Serialize(new { type = "ready", url });
var start = Boundary.ReadReady(Ready(address));
Check(start.AbsoluteUri == address, "bad readiness");
Check(Boundary.Matches(start, address + "#tab", true), "same-page transition");
Check(Boundary.Matches(start, address + "api/events", false), "same server API");
Check(!Boundary.Matches(start, address + "api/events", true), "cannot navigate to API");
Check(!Boundary.Matches(new Uri(Boundary.OfflineOrigin), address, false), "SDK origin in offline page");
foreach (var url in new[] {
    "http://127.0.0.1:19000/", "http://localhost:54290/", "http://127.0.0.1:90/",
    "http://name@127.0.0.1:54290/", "https://127.0.0.1:54290/", "https://service.invalid/",
    "file:///tmp/workbench", "about:blank", "http://[::1]:54290/"
}) Check(!Boundary.Matches(start, url, false), "unexpected resource " + url);
foreach (var invalid in new[] {
    null, "", "hello", "{}", "[]", Ready(address + "?who=123"), Ready(address + "#other"),
    Ready("http://127.0.0.1/"), Ready("http://127.0.0.1:443/"), Ready("http://[::1]:1052/"),
    Ready("http://127.0.0.1:54290"), Ready("http://user@127.0.0.1:54290/"), Ready("http://localhost:5454/"),
    Ready("https://127.0.0.1:54290/"), Ready("file:///tmp/PaymentGo.html"), Ready("https://workbench.paymentgo.invalid/"),
    Ready(address).Replace("ready","failed")
})
{
    try { Boundary.ReadReady(invalid); }
    catch (InvalidDataException) { continue; }
    catch (JsonException) { continue; }
    throw new InvalidOperationException("Unexpected ready message");
}
foreach (var arch in new[] { "win-x64", "win-arm64" })
{
    using var loader = File.OpenRead(Path.Combine(args[0], "runtimes", arch, "native", "WebView2Loader.dll"));
    Check(Boundary.IsPinnedLoader(arch, loader), "loader mismatch");
    Check(!Boundary.IsPinnedLoader(arch, new MemoryStream([1,2,3])), "accepted missing loader");
}
Console.WriteLine("OK: single-origin routing, readiness and two loader architectures checked.");
