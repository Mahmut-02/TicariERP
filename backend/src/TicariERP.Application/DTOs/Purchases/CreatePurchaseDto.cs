namespace TicariERP.Application.DTOs.Purchases;

public class CreatePurchaseDetailDto
{
    public Guid ProductId { get; set; }
    public int Quantity { get; set; }
    public decimal UnitPrice { get; set; }
}

public class CreatePurchaseDto
{
    public Guid CurrentAccountId { get; set; }
    public Guid WarehouseId { get; set; }
    public string? SupplierInvoiceNo { get; set; }
    public DateTime PurchaseDate { get; set; } = DateTime.UtcNow;
    public string? Description { get; set; }
    public List<CreatePurchaseDetailDto> Details { get; set; } = new();
}