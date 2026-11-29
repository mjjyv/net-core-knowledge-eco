using Ecosystem.Application.Common;
using Ecosystem.Application.DTOs;

namespace Ecosystem.UnitTests.Application;

public class YouTubeTranscriptFormatterTests
{
    [Theory]
    [InlineData("https://www.youtube.com/watch?v=dQw4w9WgXcQ", "dQw4w9WgXcQ")]
    [InlineData("https://youtu.be/dQw4w9WgXcQ?t=42", "dQw4w9WgXcQ")]
    [InlineData("https://www.youtube.com/shorts/abcDEF_12-9", "abcDEF_12-9")]
    [InlineData("https://m.youtube.com/embed/xyz98765432?rel=0", "xyz98765432")]
    [InlineData("dQw4w9WgXcQ", "dQw4w9WgXcQ")]
    public void TryExtractVideoId_ValidInputs_ReturnsExpectedId(string input, string expectedId)
    {
        var ok = YouTubeTranscriptFormatter.TryExtractVideoId(input, out var videoId);

        Assert.True(ok);
        Assert.Equal(expectedId, videoId);
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("https://example.com/watch?v=dQw4w9WgXcQ")]
    [InlineData("https://www.youtube.com/watch?v=short")]
    [InlineData("not-a-valid-url")]
    public void TryExtractVideoId_InvalidInputs_ReturnsFalse(string input)
    {
        var ok = YouTubeTranscriptFormatter.TryExtractVideoId(input, out var videoId);

        Assert.False(ok);
        Assert.Equal(string.Empty, videoId);
    }

    [Fact]
    public void CleanSubtitleText_RemovesXmlTagsAndDecodesEntities()
    {
        const string dirty = "  <font color=\"#E5E5E5\">Xin ch&amp;agrave;o &amp;#39;.NET 8&#39;</font>\n<c>  Clean Architecture  </c>  ";

        var cleaned = YouTubeTranscriptFormatter.CleanSubtitleText(dirty);

        Assert.Equal("Xin chào '.NET 8' Clean Architecture", cleaned);
    }

    [Fact]
    public void ParseTimedTextXml_ParsesStandardYouTubeXmlAndStripsMarkup()
    {
        const string xml = """
            <?xml version="1.0" encoding="utf-8" ?>
            <transcript>
              <text start="0.5" dur="4.2">Chào mừng bạn đến với &lt;b&gt;Phase 17B&lt;/b&gt;</text>
              <text start="65.0" dur="5.0">Tìm hiểu về System.Threading.Channels &amp;amp; ZipArchive</text>
            </transcript>
            """;

        var cues = YouTubeTranscriptFormatter.ParseTimedTextXml(xml);

        Assert.Equal(2, cues.Count);
        Assert.Equal(0.5, cues[0].StartSeconds, precision: 2);
        Assert.Equal("Chào mừng bạn đến với Phase 17B", cues[0].Text);
        Assert.Equal(65.0, cues[1].StartSeconds, precision: 2);
        Assert.Contains("System.Threading.Channels & ZipArchive", cues[1].Text);
    }

    [Fact]
    public void FormatAsMarkdown_GroupsByTimestampIntervalAndIncludesDeepLinks()
    {
        var transcript = new YouTubeTranscriptResultDto
        {
            VideoId = "dQw4w9WgXcQ",
            VideoTitle = "Kiến Trúc Channel & BackgroundService",
            LanguageCode = "vi",
            Cues = new[]
            {
                new YouTubeTranscriptCueDto(2.1, 4.0, "Giới thiệu bài học."),
                new YouTubeTranscriptCueDto(18.0, 5.0, "Khởi tạo BoundedChannel."),
                new YouTubeTranscriptCueDto(75.4, 6.0, "Tách Scope bằng IServiceScopeFactory.")
            }
        };

        var (title, summary, markdown) = YouTubeTranscriptFormatter.FormatAsMarkdown(
            transcript,
            customTitle: null,
            customSummary: null,
            timestampIntervalSeconds: 60);

        Assert.Equal("Kiến Trúc Channel & BackgroundService", title);
        Assert.False(string.IsNullOrWhiteSpace(summary));
        Assert.Contains("### [[00:02]](https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=2s)", markdown);
        Assert.Contains("Giới thiệu bài học. Khởi tạo BoundedChannel.", markdown);
        Assert.Contains("### [[01:15]](https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=75s)", markdown);
        Assert.Contains("Tách Scope bằng IServiceScopeFactory.", markdown);
    }
}
