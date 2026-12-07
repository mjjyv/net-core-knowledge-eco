using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Ecosystem.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddClassroomApprovalAndPlaylist : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "AdmissionStatus",
                table: "SessionParticipants",
                type: "INTEGER",
                nullable: false,
                defaultValue: 1);

            migrationBuilder.AddColumn<string>(
                name: "ArticleIdsJson",
                table: "ClassroomSessions",
                type: "TEXT",
                maxLength: 4000,
                nullable: false,
                defaultValue: "[]");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "AdmissionStatus",
                table: "SessionParticipants");

            migrationBuilder.DropColumn(
                name: "ArticleIdsJson",
                table: "ClassroomSessions");
        }
    }
}
