using System.Text.Json.Serialization;

namespace TicariERP.Domain.Entities;

public class PurchaseDetail
{
    public Guid Id { get; set; }
    public Guid PurchaseId { get; set; }
    public Guid ProductId { get; set; }
    public int Quantity { get; set; }
    public decimal UnitPrice { get; set; } // Alış birim fiyatı

    [JsonIgnore]
    public Purchase? Purchase { get; set; }
    public Product? Product { get; set; }
}