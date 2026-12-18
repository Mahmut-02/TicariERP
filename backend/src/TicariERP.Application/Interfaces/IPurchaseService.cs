using TicariERP.Application.DTOs.Purchases;
using TicariERP.Domain.Entities;

namespace TicariERP.Application.Interfaces;

public interface IPurchaseService
{
    Task<IEnumerable<Purchase>> GetAllAsync();
    Task AddAsync(CreatePurchaseDto dto);
    Task DeleteAsync(Guid id);
}