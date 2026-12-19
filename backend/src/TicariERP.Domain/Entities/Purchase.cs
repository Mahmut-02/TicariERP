namespace TicariERP.Domain.Entities;

public class Purchase
{
    public Guid Id { get; set; }
    public string PurchaseNumber { get; set; } = string.Empty; // Örn: AL-20261217-XXXX
    public string? SupplierInvoiceNo { get; set; }               // Tedarikçi fatura no (opsiyonel)
    public DateTime PurchaseDate { get; set; } = DateTime.UtcNow;
    public Guid CurrentAccountId { get; set; }                   // Tedarikçi cari
    public Guid WarehouseId { get; set; }                        // Mal kabul deposu

    public DateTime? DueDate { get; set; }        // Belgeye özel vade tarihi
    public decimal SubTotal { get; set; }         // Brüt toplam
    public decimal DiscountTotal { get; set; }    // Toplam indirim
    public decimal VatTotal { get; set; }         // Toplam KDV
    public decimal TotalAmount { get; set; }
    public string? Description { get; set; }

    public CurrentAccount? CurrentAccount { get; set; }
    public Warehouse? Warehouse { get; set; }
    public ICollection<PurchaseDetail> PurchaseDetails { get; set; } = new List<PurchaseDetail>();
}