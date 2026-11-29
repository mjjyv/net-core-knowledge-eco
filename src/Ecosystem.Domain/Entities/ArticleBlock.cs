using Ecosystem.Domain.Common;

namespace Ecosystem.Domain.Entities;

/// <summary>
/// Khối ngữ nghĩa nguyên tử (DOM Anchor Block) được trích xuất từ nội dung Markdown của bài viết (Phase 16).
/// Phục vụ neo tọa độ con trỏ tương đối (data-block-id) và điều hướng Spotlight Mode.
/// </summary>
public class ArticleBlock : BaseEntity
{
    public Guid ArticleId { get; set; }
    public Article Article { get; set; } = null!;

    public string BlockId { get; set; } = string.Empty;
    public string BlockType { get; set; } = string.Empty;
    public int SequenceOrder { get; set; }
    public string ContentPreview { get; set; } = string.Empty;
}
