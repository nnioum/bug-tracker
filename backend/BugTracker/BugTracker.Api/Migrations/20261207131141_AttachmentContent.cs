using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace BugTracker.Api.Migrations
{
    /// <inheritdoc />
    public partial class AttachmentContent : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.RenameColumn(
                name: "FilePath",
                table: "Attachments",
                newName: "ContentType");

            migrationBuilder.AddColumn<byte[]>(
                name: "Content",
                table: "Attachments",
                type: "bytea",
                nullable: false,
                defaultValue: new byte[0]);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "Content",
                table: "Attachments");

            migrationBuilder.RenameColumn(
                name: "ContentType",
                table: "Attachments",
                newName: "FilePath");
        }
    }
}
