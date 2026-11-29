using Ecosystem.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Ecosystem.Infrastructure.Data.Configurations;

/// <summary>
/// Cấu hình Fluent API cho bảng ArticleBlocks (Khối ngữ nghĩa DOM bất biến - Phase 16).
/// </summary>
public class ArticleBlockConfiguration : IEntityTypeConfiguration<ArticleBlock>
{
    public void Configure(EntityTypeBuilder<ArticleBlock> builder)
    {
        builder.ToTable("ArticleBlocks");

        builder.HasKey(b => b.Id);

        builder.Property(b => b.BlockId)
            .IsRequired()
            .HasMaxLength(80);

        builder.Property(b => b.BlockType)
            .IsRequired()
            .HasMaxLength(32);

        builder.Property(b => b.SequenceOrder)
            .IsRequired();

        builder.Property(b => b.ContentPreview)
            .HasMaxLength(200);

        builder.HasIndex(b => new { b.ArticleId, b.BlockId })
            .IsUnique()
            .HasDatabaseName("IX_ArticleBlocks_ArticleId_BlockId");

        builder.HasIndex(b => new { b.ArticleId, b.SequenceOrder })
            .HasDatabaseName("IX_ArticleBlocks_ArticleId_SequenceOrder");

        builder.HasOne(b => b.Article)
            .WithMany(a => a.Blocks)
            .HasForeignKey(b => b.ArticleId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
