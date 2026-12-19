namespace TicariERP.Application.DTOs.Orders;

public class CreateOrderDetailDto
{
    public Guid ProductId { get; set; }
    public int Quantity { get; set; }
    public decimal UnitPrice { get; set; }
    public decimal DiscountRate { get; set; } = 0;
    public decimal VatRate { get; set; } = 20;
}