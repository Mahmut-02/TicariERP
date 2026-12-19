using System.Text.Json.Serialization;

namespace TicariERP.Domain.Entities;

public class PurchaseDetail
{
    public Guid Id { get; set; }
    public Guid PurchaseId { get; set; }
    public Guid ProductId { get; set; }
    public int Quantity { get; set; }
    public decimal UnitPrice { get; set; } // Alış birim fiyatı

    public decimal DiscountRate { get; set; } = 0;
    public decimal DiscountAmount { get; set; } = 0;
    public decimal VatRate { get; set; } = 20;
    public decimal VatAmount { get; set; } = 0;
    public decimal LineTotal { get; set; } = 0;

    [JsonIgnore]
    public Purchase? Purchase { get; set; }
    public Product? Product { get; set; }
}