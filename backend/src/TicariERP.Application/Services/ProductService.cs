using TicariERP.Application.DTOs.Products;
using TicariERP.Application.Interfaces;
using TicariERP.Domain.Entities;

namespace TicariERP.Application.Services;

public class ProductService : IProductService
{
    private readonly IProductRepository _repository;

    public ProductService(IProductRepository repository)
    {
        _repository = repository;
    }

    public async Task<ProductResponseDto> CreateAsync(CreateProductDto dto)
    {
        var product = new Product
        {
            Name = dto.Name,
            Description = dto.Description,
            Barcode = string.IsNullOrWhiteSpace(dto.Barcode) ? null : dto.Barcode.Trim(),
            Unit = string.IsNullOrWhiteSpace(dto.Unit) ? "Adet" : dto.Unit.Trim(),
            Price = dto.Price,
            StockQuantity = dto.StockQuantity
        };

        await _repository.AddAsync(product);
        return MapToResponse(product);
    }

    public async Task<List<ProductResponseDto>> GetAllAsync()
    {
        var products = await _repository.GetAllAsync();
        return products.Select(MapToResponse).ToList();
    }

    public async Task<ProductResponseDto?> GetByIdAsync(Guid id)
    {
        var product = await _repository.GetByIdAsync(id);
        return product == null ? null : MapToResponse(product);
    }

    public async Task<bool> DeleteAsync(Guid id)
    {
        var product = await _repository.GetByIdAsync(id);
        if (product == null) return false;

        await _repository.DeleteAsync(product);
        return true;
    }

    public async Task<ProductResponseDto?> UpdateAsync(UpdateProductDto dto)
    {
        var product = await _repository.GetByIdAsync(dto.Id);
        if (product == null) return null;

        product.Name = dto.Name;
        product.Description = dto.Description;
        product.Barcode = string.IsNullOrWhiteSpace(dto.Barcode) ? null : dto.Barcode.Trim();
        product.Unit = string.IsNullOrWhiteSpace(dto.Unit) ? "Adet" : dto.Unit.Trim();
        product.Price = dto.Price;
        product.StockQuantity = dto.StockQuantity;

        await _repository.UpdateAsync(product);
        return MapToResponse(product);
    }

    private static ProductResponseDto MapToResponse(Product p) => new()
    {
        Id = p.Id,
        Name = p.Name,
        Description = p.Description,
        Barcode = p.Barcode,
        Unit = p.Unit,
        Price = p.Price,
        StockQuantity = p.StockQuantity,
        CreatedDate = p.CreatedDate
    };
}