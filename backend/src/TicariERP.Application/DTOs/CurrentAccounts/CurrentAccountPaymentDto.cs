namespace TicariERP.Application.DTOs.CurrentAccounts;

public class CurrentAccountPaymentDto
{
    public decimal Amount { get; set; }
    public string TransactionType { get; set; } = "Tahsilat"; // "Tahsilat" (-) veya "Borclandirma" (+)
}