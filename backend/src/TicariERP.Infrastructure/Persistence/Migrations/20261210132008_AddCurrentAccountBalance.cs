using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace TicariERP.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddCurrentAccountBalance : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<decimal>(
                name: "Balance",
                table: "CurrentAccounts",
                type: "numeric",
                nullable: false,
                defaultValue: 0m);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "Balance",
                table: "CurrentAccounts");
        }
    }
}
