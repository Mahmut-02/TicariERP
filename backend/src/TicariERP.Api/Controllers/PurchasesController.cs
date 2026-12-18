using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using TicariERP.Application.DTOs.Purchases;
using TicariERP.Application.Interfaces;

namespace TicariERP.Api.Controllers;

[Authorize]
[Route("api/[controller]")]
[ApiController]
public class PurchasesController : ControllerBase
{
    private readonly IPurchaseService _purchaseService;

    public PurchasesController(IPurchaseService purchaseService)
    {
        _purchaseService = purchaseService;
    }

    [HttpGet]
    public async Task<IActionResult> GetAll()
    {
        var purchases = await _purchaseService.GetAllAsync();
        return Ok(purchases);
    }

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] CreatePurchaseDto dto)
    {
        await _purchaseService.AddAsync(dto);
        return Ok(new { message = "Satın alma faturası kaydedildi, depo stoğu ve cari bakiye güncellendi." });
    }

    [HttpDelete("{id}")]
    public async Task<IActionResult> Delete(Guid id)
    {
        await _purchaseService.DeleteAsync(id);
        return Ok(new { message = "Satın alma faturası iptal edildi, stok ve cari hareketleri geri alındı." });
    }
}