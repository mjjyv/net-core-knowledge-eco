using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Ecosystem.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddClassroomPasswordAndExpiry : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "DurationMinutes",
                table: "ClassroomSessions",
                type: "INTEGER",
                nullable: false,
                defaultValue: 60);

            migrationBuilder.AddColumn<DateTime>(
                name: "ExpiresAtUtc",
                table: "ClassroomSessions",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "LastActivityAtUtc",
                table: "ClassroomSessions",
                type: "TEXT",
                nullable: false,
                defaultValue: new DateTime(1, 1, 1, 0, 0, 0, 0, DateTimeKind.Unspecified));

            migrationBuilder.AddColumn<string>(
                name: "RoomPasscode",
                table: "ClassroomSessions",
                type: "TEXT",
                maxLength: 50,
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "DurationMinutes",
                table: "ClassroomSessions");

            migrationBuilder.DropColumn(
                name: "ExpiresAtUtc",
                table: "ClassroomSessions");

            migrationBuilder.DropColumn(
                name: "LastActivityAtUtc",
                table: "ClassroomSessions");

            migrationBuilder.DropColumn(
                name: "RoomPasscode",
                table: "ClassroomSessions");
        }
    }
}
