using Ecosystem.Application.Common;

namespace Ecosystem.UnitTests.Application;

public class MarkdownBlockExtractorTests
{
    [Fact]
    public void ComputeSha256Hex_NormalizesLineEndingsAndReturns64HexChars()
    {
        var unixHash = HashHelper.ComputeSha256Hex("# Title\n\nParagraph");
        var windowsHash = HashHelper.ComputeSha256Hex("# Title\r\n\r\nParagraph");

        Assert.Equal(64, unixHash.Length);
        Assert.Equal(unixHash, windowsHash);
        Assert.All(unixHash, c => Assert.True(char.IsDigit(c) || (c >= 'a' && c <= 'f')));
    }

    [Fact]
    public void ExtractBlocks_ParsesHeadingsMermaidCodeMathTableImageAndParagraphDeterministically()
    {
        var articleId = Guid.NewGuid();
        var markdown = """
            # Kiến Trúc Hệ Thống

            Đoạn văn mở đầu giải thích tổng quan.

            ```mermaid
            flowchart LR
                A --> B
            ```

            ```csharp
            var x = 42;
            ```

            $$E = mc^2$$

            | Cột 1 | Cột 2 |
            | --- | --- |
            | Giá trị 1 | Giá trị 2 |

            ![Diagram](/api/v1/files/arch.png)
            """;

        var blocks1 = MarkdownBlockExtractor.ExtractBlocks(articleId, markdown);
        var blocks2 = MarkdownBlockExtractor.ExtractBlocks(articleId, markdown);

        Assert.Equal(7, blocks1.Count);
        Assert.Equal(new[] { "heading", "paragraph", "code:mermaid", "code", "math", "table", "image" },
            blocks1.Select(b => b.BlockType).ToArray());
        Assert.Equal(Enumerable.Range(1, 7), blocks1.Select(b => b.SequenceOrder));
        Assert.Equal(blocks1.Select(b => b.BlockId), blocks2.Select(b => b.BlockId));
        Assert.All(blocks1, b => Assert.StartsWith("blk_", b.BlockId));
    }

    [Fact]
    public void ExtractBlocks_WhenEmptyOrWhitespace_ReturnsEmptyList()
    {
        Assert.Empty(MarkdownBlockExtractor.ExtractBlocks(Guid.NewGuid(), null));
        Assert.Empty(MarkdownBlockExtractor.ExtractBlocks(Guid.NewGuid(), "   \n  "));
    }
}
