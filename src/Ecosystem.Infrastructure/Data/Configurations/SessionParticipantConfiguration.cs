using Ecosystem.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Ecosystem.Infrastructure.Data.Configurations;

/// <summary>
/// Cấu hình Fluent API cho bảng SessionParticipants (Thành viên phiên lớp học - Phase 16).
/// </summary>
public class SessionParticipantConfiguration : IEntityTypeConfiguration<SessionParticipant>
{
    public void Configure(EntityTypeBuilder<SessionParticipant> builder)
    {
        builder.ToTable("SessionParticipants");

        builder.HasKey(p => p.Id);

        builder.Property(p => p.Role)
            .IsRequired();

        builder.Property(p => p.AdmissionStatus)
            .IsRequired()
            .HasDefaultValue(Ecosystem.Domain.Enums.ParticipantAdmissionStatus.Approved)
            .HasSentinel((Ecosystem.Domain.Enums.ParticipantAdmissionStatus)(-1));

        builder.Property(p => p.CanInteract)
            .HasDefaultValue(false);

        builder.HasIndex(p => new { p.SessionId, p.UserId })
            .IsUnique()
            .HasDatabaseName("IX_SessionParticipants_SessionId_UserId");

        builder.HasOne(p => p.Session)
            .WithMany(s => s.Participants)
            .HasForeignKey(p => p.SessionId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(p => p.User)
            .WithMany(u => u.SessionParticipations)
            .HasForeignKey(p => p.UserId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
