using TicariERP.Domain.Entities;

namespace TicariERP.Application.Interfaces;

public interface IPurchaseRepository
{
    Task<IEnumerable<Purchase>> GetAllWithDetailsAsync();
    Task<Purchase?> GetByIdWithDetailsAsync(Guid id);
    Task AddAsync(Purchase purchase);
    Task DeleteAsync(Guid id);
}