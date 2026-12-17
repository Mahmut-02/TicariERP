namespace TicariERP.Domain.Entities;

public class Purchase
{
    public Guid Id { get; set; }
    public string PurchaseNumber { get; set; } = string.Empty; // Örn: AL-20261217-XXXX
    public string? SupplierInvoiceNo { get; set; }               // Tedarikçi fatura no (opsiyonel)
    public DateTime PurchaseDate { get; set; } = DateTime.UtcNow;
    public Guid CurrentAccountId { get; set; }                   // Tedarikçi cari
    public Guid WarehouseId { get; set; }                        // Mal kabul deposu
    public decimal TotalAmount { get; set; }
    public string? Description { get; set; }

    public CurrentAccount? CurrentAccount { get; set; }
    public Warehouse? Warehouse { get; set; }
    public ICollection<PurchaseDetail> PurchaseDetails { get; set; } = new List<PurchaseDetail>();
}