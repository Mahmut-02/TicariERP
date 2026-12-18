using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace TicariERP.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddPaymentTermDaysToCurrentAccount : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "PaymentTermDays",
                table: "CurrentAccounts",
                type: "integer",
                nullable: false,
                defaultValue: 0);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "PaymentTermDays",
                table: "CurrentAccounts");
        }
    }
}
