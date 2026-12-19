namespace TicariERP.Application.DTOs.Purchases;

public class CreatePurchaseDetailDto
{
    public Guid ProductId { get; set; }
    public int Quantity { get; set; }
    public decimal UnitPrice { get; set; }
    public decimal DiscountRate { get; set; } = 0;
    public decimal VatRate { get; set; } = 20;
}

public class CreatePurchaseDto
{
    public Guid CurrentAccountId { get; set; }
    public Guid WarehouseId { get; set; }
    public string? SupplierInvoiceNo { get; set; }
    public DateTime PurchaseDate { get; set; } = DateTime.UtcNow;
    public DateTime? DueDate { get; set; }
    public string? Description { get; set; }
    public List<CreatePurchaseDetailDto> Details { get; set; } = new();
}