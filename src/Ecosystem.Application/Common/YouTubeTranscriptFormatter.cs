using System.Globalization;
using System.Net;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using System.Xml.Linq;
using Ecosystem.Application.DTOs;

namespace Ecosystem.Application.Common;

/// <summary>
/// Bộ xử lý thuần túy phân tích YouTube Video URL/ID, làm sạch phụ đề HTML/XML/JSON3
/// và định dạng thành bài viết Markdown có mốc thời gian [mm:ss] (Phase 17B).
/// </summary>
public static partial class YouTubeTranscriptFormatter
{
    private const int DefaultIntervalSeconds = 60;

    [GeneratedRegex("^[a-zA-Z0-9_-]{11}$", RegexOptions.Compiled)]
    private static partial Regex VideoIdRegex();

    [GeneratedRegex("<[^>]+>", RegexOptions.Compiled)]
    private static partial Regex HtmlXmlTagRegex();

    [GeneratedRegex(@"\s+", RegexOptions.Compiled)]
    private static partial Regex MultiWhitespaceRegex();

    [GeneratedRegex(@"^(\d{1,2}:)?\d{2}:\d{2}([.,]\d{1,3})?\s*-->", RegexOptions.Compiled)]
    private static partial Regex VttSrtTimestampLineRegex();

    /// <summary>
    /// Trích xuất Video ID 11 ký tự từ đường dẫn YouTube hợp lệ (watch?v=, youtu.be/, shorts/, embed/, live/) hoặc ID trực tiếp.
    /// </summary>
    public static bool TryExtractVideoId(string? input, out string videoId)
    {
        videoId = string.Empty;
        if (string.IsNullOrWhiteSpace(input))
        {
            return false;
        }

        var trimmed = input.Trim();
        if (VideoIdRegex().IsMatch(trimmed))
        {
            videoId = trimmed;
            return true;
        }

        if (!Uri.TryCreate(trimmed, UriKind.Absolute, out var uri))
        {
            return false;
        }

        var host = uri.Host.ToLowerInvariant();
        if (host.StartsWith("www.", StringComparison.Ordinal))
        {
            host = host[4..];
        }
        else if (host.StartsWith("m.", StringComparison.Ordinal))
        {
            host = host[2..];
        }

        if (host == "youtu.be")
        {
            var candidate = uri.AbsolutePath.Trim('/').Split('/', StringSplitOptions.RemoveEmptyEntries).FirstOrDefault();
            if (!string.IsNullOrEmpty(candidate) && VideoIdRegex().IsMatch(candidate))
            {
                videoId = candidate;
                return true;
            }

            return false;
        }

        if (host is not ("youtube.com" or "youtube-nocookie.com"))
        {
            return false;
        }

        var query = uri.Query.TrimStart('?');
        if (!string.IsNullOrEmpty(query))
        {
            foreach (var pair in query.Split('&', StringSplitOptions.RemoveEmptyEntries))
            {
                var eqIndex = pair.IndexOf('=');
                if (eqIndex <= 0)
                {
                    continue;
                }

                var key = Uri.UnescapeDataString(pair[..eqIndex]);
                if (!string.Equals(key, "v", StringComparison.OrdinalIgnoreCase))
                {
                    continue;
                }

                var val = Uri.UnescapeDataString(pair[(eqIndex + 1)..]);
                if (VideoIdRegex().IsMatch(val))
                {
                    videoId = val;
                    return true;
                }
            }
        }

        var segments = uri.AbsolutePath.Trim('/').Split('/', StringSplitOptions.RemoveEmptyEntries);
        if (segments.Length >= 2 &&
            segments[0].ToLowerInvariant() is "embed" or "shorts" or "live" or "v" &&
            VideoIdRegex().IsMatch(segments[1]))
        {
            videoId = segments[1];
            return true;
        }

        return false;
    }

    /// <summary>
    /// Làm sạch thẻ XML/HTML/VTT dư thừa, giải mã HTML entities và chuẩn hóa khoảng trắng.
    /// </summary>
    public static string CleanSubtitleText(string? rawText)
    {
        if (string.IsNullOrWhiteSpace(rawText))
        {
            return string.Empty;
        }

        var decoded = WebUtility.HtmlDecode(rawText);
        // Decode hai lần nếu chuỗi XML/JSON escape kép (ví dụ &amp;amp;#39;)
        decoded = WebUtility.HtmlDecode(decoded);

        var withoutTags = HtmlXmlTagRegex().Replace(decoded, " ");
        return MultiWhitespaceRegex().Replace(withoutTags, " ").Trim();
    }

    /// <summary>
    /// Phân tích chuỗi phụ đề thô (XML timedtext, JSON3, hoặc văn bản/SRT/VTT thuần) thành danh sách cue chuẩn hóa.
    /// </summary>
    public static IReadOnlyList<YouTubeTranscriptCueDto> ParseRawTranscriptContent(string? rawContent)
    {
        if (string.IsNullOrWhiteSpace(rawContent))
        {
            return Array.Empty<YouTubeTranscriptCueDto>();
        }

        var trimmed = rawContent.TrimStart();
        if (trimmed.StartsWith('{'))
        {
            var jsonCues = ParseJson3(trimmed);
            if (jsonCues.Count > 0)
            {
                return jsonCues;
            }
        }

        if (trimmed.StartsWith('<'))
        {
            var xmlCues = ParseTimedTextXml(trimmed);
            if (xmlCues.Count > 0)
            {
                return xmlCues;
            }
        }

        return ParsePlainOrVttTranscript(rawContent);
    }

    /// <summary>
    /// Phân tích phản hồi YouTube TimedText XML (&lt;transcript&gt;&lt;text start=".." dur=".."&gt;..&lt;/text&gt;&lt;/transcript&gt; hoặc &lt;timedtext&gt;&lt;body&gt;&lt;p t=".." d=".."&gt;).
    /// </summary>
    public static IReadOnlyList<YouTubeTranscriptCueDto> ParseTimedTextXml(string xmlContent)
    {
        if (string.IsNullOrWhiteSpace(xmlContent))
        {
            return Array.Empty<YouTubeTranscriptCueDto>();
        }

        var result = new List<YouTubeTranscriptCueDto>();
        try
        {
            var doc = XDocument.Parse(xmlContent);
            if (doc.Root == null)
            {
                return result;
            }

            foreach (var textElement in doc.Descendants("text"))
            {
                var startAttr = textElement.Attribute("start")?.Value;
                var durAttr = textElement.Attribute("dur")?.Value;

                double.TryParse(startAttr, NumberStyles.Float, CultureInfo.InvariantCulture, out var startSeconds);
                double.TryParse(durAttr, NumberStyles.Float, CultureInfo.InvariantCulture, out var durationSeconds);

                var cleaned = CleanSubtitleText(textElement.Value);
                if (!string.IsNullOrEmpty(cleaned))
                {
                    result.Add(new YouTubeTranscriptCueDto(Math.Max(0, startSeconds), Math.Max(0, durationSeconds), cleaned));
                }
            }

            if (result.Count > 0)
            {
                return result;
            }

            foreach (var pElement in doc.Descendants("p"))
            {
                var tAttr = pElement.Attribute("t")?.Value;
                var dAttr = pElement.Attribute("d")?.Value;

                double.TryParse(tAttr, NumberStyles.Float, CultureInfo.InvariantCulture, out var startMs);
                double.TryParse(dAttr, NumberStyles.Float, CultureInfo.InvariantCulture, out var durMs);

                var cleaned = CleanSubtitleText(pElement.Value);
                if (!string.IsNullOrEmpty(cleaned))
                {
                    result.Add(new YouTubeTranscriptCueDto(Math.Max(0, startMs / 1000.0), Math.Max(0, durMs / 1000.0), cleaned));
                }
            }
        }
        catch
        {
            return Array.Empty<YouTubeTranscriptCueDto>();
        }

        return result;
    }

    /// <summary>
    /// Phân tích phản hồi YouTube JSON3 (fmt=json3) chứa mảng events[].
    /// </summary>
    public static IReadOnlyList<YouTubeTranscriptCueDto> ParseJson3(string jsonContent)
    {
        if (string.IsNullOrWhiteSpace(jsonContent))
        {
            return Array.Empty<YouTubeTranscriptCueDto>();
        }

        var result = new List<YouTubeTranscriptCueDto>();
        try
        {
            using var doc = JsonDocument.Parse(jsonContent);
            if (!doc.RootElement.TryGetProperty("events", out var eventsEl) || eventsEl.ValueKind != JsonValueKind.Array)
            {
                return result;
            }

            foreach (var ev in eventsEl.EnumerateArray())
            {
                if (!ev.TryGetProperty("segs", out var segsEl) || segsEl.ValueKind != JsonValueKind.Array)
                {
                    continue;
                }

                var sb = new StringBuilder();
                foreach (var seg in segsEl.EnumerateArray())
                {
                    if (seg.TryGetProperty("utf8", out var utf8El) && utf8El.ValueKind == JsonValueKind.String)
                    {
                        sb.Append(utf8El.GetString());
                    }
                }

                var cleaned = CleanSubtitleText(sb.ToString());
                if (string.IsNullOrEmpty(cleaned))
                {
                    continue;
                }

                var startMs = ev.TryGetProperty("tStartMs", out var startEl) && startEl.TryGetDouble(out var s) ? s : 0;
                var durMs = ev.TryGetProperty("dDurationMs", out var durEl) && durEl.TryGetDouble(out var d) ? d : 0;

                result.Add(new YouTubeTranscriptCueDto(Math.Max(0, startMs / 1000.0), Math.Max(0, durMs / 1000.0), cleaned));
            }
        }
        catch
        {
            return Array.Empty<YouTubeTranscriptCueDto>();
        }

        return result;
    }

    /// <summary>
    /// Định dạng danh sách cue phụ đề thành bài viết Markdown chuẩn hóa có mục lục thời gian [mm:ss] và liên kết video nguồn.
    /// </summary>
    public static (string Title, string Summary, string MarkdownContent) FormatAsMarkdown(
        YouTubeTranscriptResultDto transcript,
        string? customTitle = null,
        string? customSummary = null,
        int timestampIntervalSeconds = DefaultIntervalSeconds)
    {
        ArgumentNullException.ThrowIfNull(transcript);

        var interval = Math.Clamp(timestampIntervalSeconds, 15, 600);
        var videoId = string.IsNullOrWhiteSpace(transcript.VideoId) ? "unknown" : transcript.VideoId.Trim();
        var watchUrl = $"https://www.youtube.com/watch?v={videoId}";

        var resolvedTitle = !string.IsNullOrWhiteSpace(customTitle)
            ? customTitle.Trim()
            : (!string.IsNullOrWhiteSpace(transcript.VideoTitle)
                ? transcript.VideoTitle.Trim()
                : $"Ghi chú bài giảng YouTube ({videoId})");

        if (resolvedTitle.Length < 5)
        {
            resolvedTitle = $"{resolvedTitle} - YouTube Notes";
        }
        else if (resolvedTitle.Length > 250)
        {
            resolvedTitle = resolvedTitle[..250].TrimEnd();
        }

        var normalizedCues = transcript.Cues
            .Where(c => !string.IsNullOrWhiteSpace(c.Text))
            .OrderBy(c => c.StartSeconds)
            .Select(c => new YouTubeTranscriptCueDto(c.StartSeconds, c.DurationSeconds, CleanSubtitleText(c.Text)))
            .Where(c => !string.IsNullOrEmpty(c.Text))
            .ToList();

        var sb = new StringBuilder();
        sb.AppendLine($"# {resolvedTitle}");
        sb.AppendLine();
        sb.AppendLine($"> Nguồn video: [{watchUrl}]({watchUrl})");
        sb.AppendLine($"> Ngôn ngữ phụ đề: `{transcript.LanguageCode}`");
        sb.AppendLine();
        sb.AppendLine("## Nội dung chi tiết theo mốc thời gian");
        sb.AppendLine();

        if (normalizedCues.Count == 0)
        {
            sb.AppendLine("_Không trích xuất được nội dung phụ đề khả dụng từ video này._");
        }
        else
        {
            var bucketLines = new List<string>();
            var bucketStartSeconds = normalizedCues[0].StartSeconds;

            void FlushBucket()
            {
                if (bucketLines.Count == 0)
                {
                    return;
                }

                var wholeSeconds = Math.Max(0, (int)Math.Floor(bucketStartSeconds));
                var timestampLabel = FormatTimestamp(wholeSeconds);
                var deepLink = $"{watchUrl}&t={wholeSeconds}s";
                sb.AppendLine($"### [[{timestampLabel}]]({deepLink})");
                sb.AppendLine();
                sb.AppendLine(string.Join(" ", bucketLines));
                sb.AppendLine();
                bucketLines.Clear();
            }

            foreach (var cue in normalizedCues)
            {
                if (bucketLines.Count > 0 && cue.StartSeconds - bucketStartSeconds >= interval)
                {
                    FlushBucket();
                    bucketStartSeconds = cue.StartSeconds;
                }

                bucketLines.Add(cue.Text);
            }

            FlushBucket();
        }

        var markdown = sb.ToString().TrimEnd();
        var summary = !string.IsNullOrWhiteSpace(customSummary)
            ? customSummary.Trim()
            : BuildDefaultSummary(resolvedTitle, normalizedCues);

        return (resolvedTitle, summary, markdown);
    }

    public static string FormatTimestamp(int totalSeconds)
    {
        var span = TimeSpan.FromSeconds(Math.Max(0, totalSeconds));
        return span.TotalHours >= 1
            ? $"{(int)span.TotalHours:D2}:{span.Minutes:D2}:{span.Seconds:D2}"
            : $"{span.Minutes:D2}:{span.Seconds:D2}";
    }

    private static List<YouTubeTranscriptCueDto> ParsePlainOrVttTranscript(string rawContent)
    {
        var cues = new List<YouTubeTranscriptCueDto>();
        var lines = rawContent.Replace("\r\n", "\n", StringComparison.Ordinal).Split('\n');
        double currentTimestamp = 0;

        foreach (var rawLine in lines)
        {
            var trimmed = rawLine.Trim();
            if (string.IsNullOrEmpty(trimmed) ||
                string.Equals(trimmed, "WEBVTT", StringComparison.OrdinalIgnoreCase) ||
                int.TryParse(trimmed, out _))
            {
                continue;
            }

            if (VttSrtTimestampLineRegex().IsMatch(trimmed))
            {
                var arrowIndex = trimmed.IndexOf("-->", StringComparison.Ordinal);
                if (arrowIndex > 0 && TryParseClockTimestamp(trimmed[..arrowIndex].Trim(), out var parsedSeconds))
                {
                    currentTimestamp = parsedSeconds;
                }

                continue;
            }

            var cleaned = CleanSubtitleText(trimmed);
            if (!string.IsNullOrEmpty(cleaned))
            {
                cues.Add(new YouTubeTranscriptCueDto(currentTimestamp, 5, cleaned));
                currentTimestamp += 5;
            }
        }

        return cues;
    }

    private static bool TryParseClockTimestamp(string token, out double seconds)
    {
        seconds = 0;
        var normalized = token.Replace(',', '.');
        var parts = normalized.Split(':');
        if (parts.Length == 2 &&
            int.TryParse(parts[0], out var mins) &&
            double.TryParse(parts[1], NumberStyles.Float, CultureInfo.InvariantCulture, out var secs))
        {
            seconds = mins * 60 + secs;
            return true;
        }

        if (parts.Length == 3 &&
            int.TryParse(parts[0], out var hrs) &&
            int.TryParse(parts[1], out var m) &&
            double.TryParse(parts[2], NumberStyles.Float, CultureInfo.InvariantCulture, out var s))
        {
            seconds = hrs * 3600 + m * 60 + s;
            return true;
        }

        return false;
    }

    private static string BuildDefaultSummary(string title, List<YouTubeTranscriptCueDto> cues)
    {
        if (cues.Count == 0)
        {
            return $"Tài liệu tổng hợp tự động từ video: {title}.";
        }

        var preview = string.Join(" ", cues.Take(4).Select(c => c.Text));
        if (preview.Length > 240)
        {
            preview = preview[..237].TrimEnd() + "...";
        }

        return preview;
    }
}
