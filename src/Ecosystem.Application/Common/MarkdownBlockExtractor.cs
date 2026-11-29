using System.Text;
using Ecosystem.Domain.Entities;

namespace Ecosystem.Application.Common;

/// <summary>
/// Bộ phân tích cấu trúc khối ngữ nghĩa từ Markdown để tạo danh sách ArticleBlock bất biến (data-block-id - Phase 16).
/// </summary>
public static class MarkdownBlockExtractor
{
    public static List<ArticleBlock> ExtractBlocks(Guid articleId, string? markdown)
    {
        var blocks = new List<ArticleBlock>();
        if (string.IsNullOrWhiteSpace(markdown))
        {
            return blocks;
        }

        var normalized = markdown.Replace("\r\n", "\n");
        var lines = normalized.Split('\n');
        var seq = 0;
        var i = 0;

        while (i < lines.Length)
        {
            var line = lines[i];
            var trimmed = line.Trim();

            if (string.IsNullOrWhiteSpace(trimmed))
            {
                i++;
                continue;
            }

            // 1. Fenced Code / Mermaid Block (```...)
            if (trimmed.StartsWith("```", StringComparison.Ordinal))
            {
                var lang = trimmed.Length > 3 ? trimmed[3..].Trim().ToLowerInvariant() : string.Empty;
                var blockType = lang == "mermaid" ? "code:mermaid" : "code";
                var sb = new StringBuilder();
                sb.AppendLine(line);
                i++;

                while (i < lines.Length)
                {
                    sb.AppendLine(lines[i]);
                    if (lines[i].Trim().StartsWith("```", StringComparison.Ordinal))
                    {
                        i++;
                        break;
                    }
                    i++;
                }

                AddBlock(blocks, articleId, blockType, ++seq, sb.ToString());
                continue;
            }

            // 2. Display Math Block ($$ ... $$)
            if (trimmed.StartsWith("$$", StringComparison.Ordinal))
            {
                var sb = new StringBuilder();
                sb.AppendLine(line);
                var singleLineMath = trimmed.Length > 4 && trimmed.EndsWith("$$", StringComparison.Ordinal);
                i++;

                if (!singleLineMath)
                {
                    while (i < lines.Length)
                    {
                        sb.AppendLine(lines[i]);
                        if (lines[i].Trim().EndsWith("$$", StringComparison.Ordinal))
                        {
                            i++;
                            break;
                        }
                        i++;
                    }
                }

                AddBlock(blocks, articleId, "math", ++seq, sb.ToString());
                continue;
            }

            // 3. Heading (# .. ######)
            if (trimmed.StartsWith('#'))
            {
                AddBlock(blocks, articleId, "heading", ++seq, trimmed);
                i++;
                continue;
            }

            // 4. Image line (![alt](url))
            if (trimmed.StartsWith("![", StringComparison.Ordinal))
            {
                AddBlock(blocks, articleId, "image", ++seq, trimmed);
                i++;
                continue;
            }

            // 5. Markdown Table (| ... |)
            if (trimmed.StartsWith('|'))
            {
                var sb = new StringBuilder();
                while (i < lines.Length && lines[i].Trim().StartsWith('|'))
                {
                    sb.AppendLine(lines[i].Trim());
                    i++;
                }

                AddBlock(blocks, articleId, "table", ++seq, sb.ToString());
                continue;
            }

            // 6. Standard Paragraph / List block (until blank line or special block)
            var pBuilder = new StringBuilder();
            while (i < lines.Length)
            {
                var cur = lines[i].Trim();
                if (string.IsNullOrWhiteSpace(cur)
                    || cur.StartsWith('#')
                    || cur.StartsWith("```", StringComparison.Ordinal)
                    || cur.StartsWith("$$", StringComparison.Ordinal)
                    || cur.StartsWith("![", StringComparison.Ordinal)
                    || cur.StartsWith('|'))
                {
                    break;
                }

                pBuilder.AppendLine(cur);
                i++;
            }

            AddBlock(blocks, articleId, "paragraph", ++seq, pBuilder.ToString());
        }

        return blocks;
    }

    private static void AddBlock(
        List<ArticleBlock> blocks,
        Guid articleId,
        string blockType,
        int seq,
        string rawContent)
    {
        var clean = rawContent.Trim();
        var hashPrefix = HashHelper.ComputeSha256Hex($"{seq}:{blockType}:{clean}")[..8];
        var typePrefix = blockType.Replace(':', '_');
        var preview = clean.Length <= 160 ? clean : clean[..160];

        blocks.Add(new ArticleBlock
        {
            Id = Guid.NewGuid(),
            ArticleId = articleId,
            BlockId = $"blk_{typePrefix}_{seq:D3}_{hashPrefix}",
            BlockType = blockType,
            SequenceOrder = seq,
            ContentPreview = preview,
            CreatedAt = DateTime.UtcNow
        });
    }
}
