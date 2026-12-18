using Microsoft.EntityFrameworkCore;
using TicariERP.Application.Interfaces;
using TicariERP.Domain.Entities;
using TicariERP.Infrastructure.Persistence;

namespace TicariERP.Infrastructure.Repositories;

public class PurchaseRepository : IPurchaseRepository
{
    private readonly ErpDbContext _context;

    public PurchaseRepository(ErpDbContext context)
    {
        _context = context;
    }

    public async Task<IEnumerable<Purchase>> GetAllWithDetailsAsync()
    {
        return await _context.Purchases
            .Include(p => p.CurrentAccount)
            .Include(p => p.Warehouse)
            .Include(p => p.PurchaseDetails)
                .ThenInclude(d => d.Product)
            .OrderByDescending(p => p.PurchaseDate)
            .ToListAsync();
    }

    public async Task<Purchase?> GetByIdWithDetailsAsync(Guid id)
    {
        return await _context.Purchases
            .Include(p => p.PurchaseDetails)
                .ThenInclude(d => d.Product)
            .FirstOrDefaultAsync(p => p.Id == id);
    }

    public async Task AddAsync(Purchase purchase)
    {
        await _context.Purchases.AddAsync(purchase);
        await _context.SaveChangesAsync();
    }

    public async Task DeleteAsync(Guid id)
    {
        var entity = await _context.Purchases.FindAsync(id);
        if (entity != null)
        {
            _context.Purchases.Remove(entity);
            await _context.SaveChangesAsync();
        }
    }
}