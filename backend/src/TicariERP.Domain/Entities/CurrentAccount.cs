namespace TicariERP.Domain.Entities;

public class CurrentAccount
{
    public Guid Id { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string Type { get; set; } = string.Empty;
    public string? TaxOffice { get; set; }
    public string? TaxNumber { get; set; }
    public string? Address { get; set; }
    public decimal Balance { get; set; } = 0;
    public int PaymentTermDays { get; set; } = 0; // Varsayılan vade günü (0 = Peşin)

}