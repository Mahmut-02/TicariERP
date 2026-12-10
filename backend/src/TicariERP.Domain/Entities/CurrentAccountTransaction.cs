using System.Text.Json.Serialization;

namespace TicariERP.Domain.Entities;

public class CurrentAccountTransaction
{
    public Guid Id { get; set; }
    public Guid CurrentAccountId { get; set; }
    public DateTime TransactionDate { get; set; } = DateTime.UtcNow;
    public string TransactionType { get; set; } = string.Empty; // "Satis", "Iptal", "Tahsilat", "Borclandirma"
    public decimal Debit { get; set; } = 0;        // Borç (+)
    public decimal Credit { get; set; } = 0;       // Alacak / Tahsilat (-)
    public decimal BalanceAfter { get; set; } = 0; // İşlem sonrası bakiye
    public string? ReferenceNo { get; set; }       // Örn: SP-20261210-XXXX
    public string Description { get; set; } = string.Empty;

    [JsonIgnore]
    public CurrentAccount? CurrentAccount { get; set; }
}