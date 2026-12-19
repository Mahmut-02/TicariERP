namespace TicariERP.Application.DTOs.Orders;

public class CreateOrderDto
{
    public Guid CurrentAccountId { get; set; }
    public Guid WarehouseId { get; set; }
    public DateTime OrderDate { get; set; }
    public DateTime? DueDate { get; set; }
    public List<CreateOrderDetailDto> Details { get; set; } = new();
}