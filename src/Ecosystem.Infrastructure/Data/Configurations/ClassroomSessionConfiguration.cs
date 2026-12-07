using Ecosystem.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Ecosystem.Infrastructure.Data.Configurations;

/// <summary>
/// Cấu hình Fluent API cho bảng ClassroomSessions.
/// </summary>
public class ClassroomSessionConfiguration : IEntityTypeConfiguration<ClassroomSession>
{
    public void Configure(EntityTypeBuilder<ClassroomSession> builder)
    {
        builder.ToTable("ClassroomSessions");

        builder.HasKey(s => s.Id);

        builder.Property(s => s.RoomCode)
            .IsRequired()
            .HasMaxLength(50);

        builder.Property(s => s.RoomPasscode)
            .HasMaxLength(50);

        builder.Property(s => s.ArticleIdsJson)
            .IsRequired()
            .HasDefaultValue("[]")
            .HasMaxLength(4000);

        builder.HasIndex(s => s.RoomCode)
            .IsUnique()
            .HasDatabaseName("IX_ClassroomSessions_RoomCode");

        builder.Property(s => s.Title)
            .IsRequired()
            .HasMaxLength(200);

        builder.Property(s => s.Status)
            .IsRequired();

        builder.Property(s => s.IsSpotlightActive)
            .HasDefaultValue(false);

        builder.Property(s => s.ActiveBlockId)
            .HasMaxLength(100);

        builder.Property(s => s.DurationMinutes)
            .HasDefaultValue(60);

        builder.HasIndex(s => s.HostId)
            .HasDatabaseName("IX_ClassroomSessions_HostId");

        builder.HasIndex(s => s.ArticleId)
            .HasDatabaseName("IX_ClassroomSessions_ArticleId");

        builder.HasIndex(s => s.EndedAt)
            .HasDatabaseName("IX_ClassroomSessions_EndedAt");

        builder.HasOne(s => s.Host)
            .WithMany(u => u.HostedSessions)
            .HasForeignKey(s => s.HostId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(s => s.Article)
            .WithMany(a => a.ClassroomSessions)
            .HasForeignKey(s => s.ArticleId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
