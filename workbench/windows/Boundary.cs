using System.Text.Json;

namespace PaymentGo;

/// Only a URL supplied by our fresh child process may identify the preview server.
internal static class Boundary
{
    internal const string OfflineOrigin = "https://workbench.paymentgo.invalid/";

    public static bool IsPinnedLoader(string rid, Stream dll)
    {
        string expected = rid switch
        {
            "win-x64" => "aab9cedc175f7c4173a864e4d8b5708ccde7a2bd5fd07ea7365e85944e6aaff3",
            "win-arm64" => "d5f5467191f52532241655de80558723eb6301c4bc6277cb3b4c5589eda9e8f6",
            _ => ""
        };
        return expected == Convert.ToHexStringLower(System.Security.Cryptography.SHA256.HashData(dll));
    }

    public static Uri ReadReady(string? message)
    {
        const string invalid = "本机运行服务没有返回合法的就绪地址。";
        if (string.IsNullOrEmpty(message) || message.Length > 2048)
            throw new InvalidDataException(invalid);
        using var notice = JsonDocument.Parse(message);
        var root = notice.RootElement;
        if (root.ValueKind != JsonValueKind.Object || root.EnumerateObject().Count() != 2 ||
            !root.TryGetProperty("type", out var kind) || kind.ValueKind != JsonValueKind.String || !kind.ValueEquals("ready") ||
            !root.TryGetProperty("url", out var field) || field.ValueKind != JsonValueKind.String ||
            !Uri.TryCreate(field.GetString(), UriKind.Absolute, out var uri) || uri.Port < 1024 ||
            field.GetString() != $"http://127.0.0.1:{uri.Port}/")
            throw new InvalidDataException(invalid);
        return uri;
    }

    public static bool Matches(Uri start, string raw, bool mainDocument)
    {
        if (!Uri.TryCreate(raw, UriKind.Absolute, out var target) ||
            !string.IsNullOrEmpty(target.UserInfo) ||
            target.Scheme != start.Scheme || target.Host != start.Host || target.Port != start.Port)
            return false;
        return !mainDocument || target.PathAndQuery == "/";
    }
}
