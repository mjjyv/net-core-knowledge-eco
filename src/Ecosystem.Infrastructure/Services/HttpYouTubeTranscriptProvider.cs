using System.Text.Json;
using System.Text.RegularExpressions;
using Ecosystem.Application.Common;
using Ecosystem.Application.DTOs;
using Ecosystem.Application.Interfaces;
using Microsoft.Extensions.Logging;

namespace Ecosystem.Infrastructure.Services;

/// <summary>
/// Trình trích xuất phụ đề YouTube thuần .NET qua HttpClient (đọc player captionTracks &amp; timedtext JSON3/XML).
/// </summary>
public sealed partial class HttpYouTubeTranscriptProvider : IYouTubeTranscriptProvider
{
    private readonly HttpClient _httpClient;
    private readonly ILogger<HttpYouTubeTranscriptProvider> _logger;

    [GeneratedRegex(@"ytInitialPlayerResponse\s*=\s*(\{.+?\});\s*(?:var|const|let|</script>)", RegexOptions.Singleline | RegexOptions.Compiled)]
    private static partial Regex PlayerResponseRegex();

    public HttpYouTubeTranscriptProvider(
        HttpClient httpClient,
        ILogger<HttpYouTubeTranscriptProvider> logger)
    {
        _httpClient = httpClient;
        _logger = logger;
    }

    public async Task<YouTubeTranscriptResultDto> FetchTranscriptAsync(
        string videoId,
        string preferredLanguage = "vi",
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(videoId))
        {
            throw new ArgumentException("VideoId YouTube không hợp lệ.", nameof(videoId));
        }

        var lang = string.IsNullOrWhiteSpace(preferredLanguage) ? "vi" : preferredLanguage.Trim();
        var watchUrl = $"https://www.youtube.com/watch?v={Uri.EscapeDataString(videoId)}&hl={Uri.EscapeDataString(lang)}";

        using var request = new HttpRequestMessage(HttpMethod.Get, watchUrl);
        request.Headers.TryAddWithoutValidation("User-Agent", "Mozilla/5.0 (compatible; TheEcosystemBot/1.0; +https://ecosystem.local)");
        request.Headers.TryAddWithoutValidation("Accept-Language", $"{lang},en;q=0.9");

        using var response = await _httpClient.SendAsync(request, cancellationToken);
        if (!response.IsSuccessStatusCode)
        {
            throw new InvalidOperationException(
                $"Không thể truy cập trang video YouTube '{videoId}' (HTTP {(int)response.StatusCode}).");
        }

        var html = await response.Content.ReadAsStringAsync(cancellationToken);
        var match = PlayerResponseRegex().Match(html);
        if (!match.Success)
        {
            throw new InvalidOperationException(
                $"Không tìm thấy siêu dữ liệu phụ đề (ytInitialPlayerResponse) cho video '{videoId}'. Hãy thử cung cấp phụ đề thủ công qua RawSubtitleContent.");
        }

        using var playerDoc = JsonDocument.Parse(match.Groups[1].Value);
        var videoTitle = ExtractVideoTitle(playerDoc.RootElement) ?? $"Ghi chú YouTube ({videoId})";
        var selectedTrack = SelectCaptionTrack(playerDoc.RootElement, lang);
        if (selectedTrack == null)
        {
            throw new InvalidOperationException(
                $"Video '{videoId}' không có track phụ đề công khai nào khả dụng.");
        }

        var captionUrl = selectedTrack.Value.BaseUrl;
        if (!IsAllowedCaptionUri(captionUrl))
        {
            throw new InvalidOperationException(
                "URL phụ đề trích xuất không thuộc danh sách tên miền HTTPS hợp lệ của YouTube (bị chặn bởi chính sách chống SSRF).");
        }

        var json3Url = captionUrl.Contains("fmt=", StringComparison.OrdinalIgnoreCase)
            ? captionUrl
            : (captionUrl.Contains('?', StringComparison.Ordinal) ? $"{captionUrl}&fmt=json3" : $"{captionUrl}?fmt=json3");

        IReadOnlyList<YouTubeTranscriptCueDto> cues = Array.Empty<YouTubeTranscriptCueDto>();
        try
        {
            var json3Body = await _httpClient.GetStringAsync(json3Url, cancellationToken);
            cues = YouTubeTranscriptFormatter.ParseJson3(json3Body);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            _logger.LogDebug(ex, "Tải phụ đề fmt=json3 cho video {VideoId} không thành công, thử fallback XML.", videoId);
        }

        if (cues.Count == 0)
        {
            var xmlBody = await _httpClient.GetStringAsync(captionUrl, cancellationToken);
            cues = YouTubeTranscriptFormatter.ParseTimedTextXml(xmlBody);
        }

        if (cues.Count == 0)
        {
            throw new InvalidOperationException(
                $"Phụ đề của video '{videoId}' rỗng hoặc không ở định dạng JSON3/XML hợp lệ.");
        }

        return new YouTubeTranscriptResultDto
        {
            VideoId = videoId,
            VideoTitle = videoTitle,
            LanguageCode = selectedTrack.Value.LanguageCode,
            Cues = cues
        };
    }

    private static string? ExtractVideoTitle(JsonElement root)
    {
        if (root.TryGetProperty("videoDetails", out var details) &&
            details.TryGetProperty("title", out var titleEl) &&
            titleEl.ValueKind == JsonValueKind.String)
        {
            return titleEl.GetString();
        }

        return null;
    }

    private static (string BaseUrl, string LanguageCode)? SelectCaptionTrack(JsonElement root, string preferredLanguage)
    {
        if (!root.TryGetProperty("captions", out var captions) ||
            !captions.TryGetProperty("playerCaptionsTracklistRenderer", out var renderer) ||
            !renderer.TryGetProperty("captionTracks", out var tracksEl) ||
            tracksEl.ValueKind != JsonValueKind.Array)
        {
            return null;
        }

        var tracks = new List<(string BaseUrl, string LanguageCode, bool IsAutoGenerated)>();
        foreach (var track in tracksEl.EnumerateArray())
        {
            if (!track.TryGetProperty("baseUrl", out var urlEl) || urlEl.ValueKind != JsonValueKind.String)
            {
                continue;
            }

            var url = urlEl.GetString();
            if (string.IsNullOrWhiteSpace(url))
            {
                continue;
            }

            var lang = track.TryGetProperty("languageCode", out var langEl) && langEl.ValueKind == JsonValueKind.String
                ? langEl.GetString() ?? "und"
                : "und";

            var kind = track.TryGetProperty("kind", out var kindEl) && kindEl.ValueKind == JsonValueKind.String
                ? kindEl.GetString()
                : null;

            tracks.Add((url, lang, string.Equals(kind, "asr", StringComparison.OrdinalIgnoreCase)));
        }

        if (tracks.Count == 0)
        {
            return null;
        }

        var exact = tracks
            .Where(t => string.Equals(t.LanguageCode, preferredLanguage, StringComparison.OrdinalIgnoreCase))
            .OrderBy(t => t.IsAutoGenerated)
            .FirstOrDefault();
        if (!string.IsNullOrEmpty(exact.BaseUrl))
        {
            return (exact.BaseUrl, exact.LanguageCode);
        }

        var prefix = tracks
            .Where(t => t.LanguageCode.StartsWith(preferredLanguage, StringComparison.OrdinalIgnoreCase))
            .OrderBy(t => t.IsAutoGenerated)
            .FirstOrDefault();
        if (!string.IsNullOrEmpty(prefix.BaseUrl))
        {
            return (prefix.BaseUrl, prefix.LanguageCode);
        }

        var fallbackEnglish = tracks
            .Where(t => t.LanguageCode.StartsWith("en", StringComparison.OrdinalIgnoreCase))
            .OrderBy(t => t.IsAutoGenerated)
            .FirstOrDefault();
        if (!string.IsNullOrEmpty(fallbackEnglish.BaseUrl))
        {
            return (fallbackEnglish.BaseUrl, fallbackEnglish.LanguageCode);
        }

        var first = tracks.OrderBy(t => t.IsAutoGenerated).First();
        return (first.BaseUrl, first.LanguageCode);
    }

    /// <summary>
    /// Kiểm tra danh sách trắng tên miền HTTPS của YouTube/Google để ngăn chặn SSRF trước khi gọi HttpClient.
    /// </summary>
    public static bool IsAllowedCaptionUri(string? url)
    {
        if (string.IsNullOrWhiteSpace(url) || !Uri.TryCreate(url, UriKind.Absolute, out var uri))
        {
            return false;
        }

        if (!string.Equals(uri.Scheme, Uri.UriSchemeHttps, StringComparison.OrdinalIgnoreCase))
        {
            return false;
        }

        if (uri.IsLoopback || uri.HostNameType is UriHostNameType.IPv4 or UriHostNameType.IPv6)
        {
            return false;
        }

        var host = uri.Host.ToLowerInvariant();
        return host == "youtube.com"
               || host.EndsWith(".youtube.com", StringComparison.Ordinal)
               || host == "googlevideo.com"
               || host.EndsWith(".googlevideo.com", StringComparison.Ordinal)
               || host == "video.google.com";
    }
}
