using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Ecosystem.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class Phase16SchemaV2 : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "ActiveBlockId",
                table: "ClassroomSessions",
                type: "TEXT",
                maxLength: 100,
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "ArticleId",
                table: "ClassroomSessions",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "IsSpotlightActive",
                table: "ClassroomSessions",
                type: "INTEGER",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<Guid>(
                name: "ConcurrencyToken",
                table: "Articles",
                type: "TEXT",
                nullable: false,
                defaultValue: new Guid("00000000-0000-0000-0000-000000000000"));

            migrationBuilder.AddColumn<string>(
                name: "ContentSha256",
                table: "Articles",
                type: "TEXT",
                maxLength: 64,
                nullable: false,
                defaultValue: "");

            migrationBuilder.CreateTable(
                name: "ArticleBlocks",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    ArticleId = table.Column<Guid>(type: "TEXT", nullable: false),
                    BlockId = table.Column<string>(type: "TEXT", maxLength: 80, nullable: false),
                    BlockType = table.Column<string>(type: "TEXT", maxLength: 32, nullable: false),
                    SequenceOrder = table.Column<int>(type: "INTEGER", nullable: false),
                    ContentPreview = table.Column<string>(type: "TEXT", maxLength: 200, nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "TEXT", nullable: true),
                    IsDeleted = table.Column<bool>(type: "INTEGER", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ArticleBlocks", x => x.Id);
                    table.ForeignKey(
                        name: "FK_ArticleBlocks_Articles_ArticleId",
                        column: x => x.ArticleId,
                        principalTable: "Articles",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "SessionParticipants",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    SessionId = table.Column<Guid>(type: "TEXT", nullable: false),
                    UserId = table.Column<Guid>(type: "TEXT", nullable: false),
                    Role = table.Column<int>(type: "INTEGER", nullable: false),
                    CanInteract = table.Column<bool>(type: "INTEGER", nullable: false, defaultValue: false),
                    PermissionExpiresAtUtc = table.Column<DateTime>(type: "TEXT", nullable: true),
                    JoinedAtUtc = table.Column<DateTime>(type: "TEXT", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "TEXT", nullable: true),
                    IsDeleted = table.Column<bool>(type: "INTEGER", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_SessionParticipants", x => x.Id);
                    table.ForeignKey(
                        name: "FK_SessionParticipants_ClassroomSessions_SessionId",
                        column: x => x.SessionId,
                        principalTable: "ClassroomSessions",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_SessionParticipants_Users_UserId",
                        column: x => x.UserId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_ClassroomSessions_ArticleId",
                table: "ClassroomSessions",
                column: "ArticleId");

            migrationBuilder.CreateIndex(
                name: "IX_ClassroomSessions_EndedAt",
                table: "ClassroomSessions",
                column: "EndedAt");

            migrationBuilder.CreateIndex(
                name: "IX_ArticleBlocks_ArticleId_BlockId",
                table: "ArticleBlocks",
                columns: new[] { "ArticleId", "BlockId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_ArticleBlocks_ArticleId_SequenceOrder",
                table: "ArticleBlocks",
                columns: new[] { "ArticleId", "SequenceOrder" });

            migrationBuilder.CreateIndex(
                name: "IX_SessionParticipants_SessionId_UserId",
                table: "SessionParticipants",
                columns: new[] { "SessionId", "UserId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_SessionParticipants_UserId",
                table: "SessionParticipants",
                column: "UserId");

            migrationBuilder.AddForeignKey(
                name: "FK_ClassroomSessions_Articles_ArticleId",
                table: "ClassroomSessions",
                column: "ArticleId",
                principalTable: "Articles",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_ClassroomSessions_Articles_ArticleId",
                table: "ClassroomSessions");

            migrationBuilder.DropTable(
                name: "ArticleBlocks");

            migrationBuilder.DropTable(
                name: "SessionParticipants");

            migrationBuilder.DropIndex(
                name: "IX_ClassroomSessions_ArticleId",
                table: "ClassroomSessions");

            migrationBuilder.DropIndex(
                name: "IX_ClassroomSessions_EndedAt",
                table: "ClassroomSessions");

            migrationBuilder.DropColumn(
                name: "ActiveBlockId",
                table: "ClassroomSessions");

            migrationBuilder.DropColumn(
                name: "ArticleId",
                table: "ClassroomSessions");

            migrationBuilder.DropColumn(
                name: "IsSpotlightActive",
                table: "ClassroomSessions");

            migrationBuilder.DropColumn(
                name: "ConcurrencyToken",
                table: "Articles");

            migrationBuilder.DropColumn(
                name: "ContentSha256",
                table: "Articles");
        }
    }
}
