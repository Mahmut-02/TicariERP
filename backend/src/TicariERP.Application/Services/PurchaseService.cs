using TicariERP.Application.DTOs.Purchases;
using TicariERP.Application.DTOs.StockMovements;
using TicariERP.Application.Interfaces;
using TicariERP.Domain.Entities;
using TicariERP.Domain.Enums;

namespace TicariERP.Application.Services;

public class PurchaseService : IPurchaseService
{
    private readonly IPurchaseRepository _purchaseRepository;
    private readonly IProductRepository _productRepository;
    private readonly IStockMovementService _stockMovementService;
    private readonly ICurrentAccountRepository _currentAccountRepository;

    public PurchaseService(
        IPurchaseRepository purchaseRepository,
        IProductRepository productRepository,
        IStockMovementService stockMovementService,
        ICurrentAccountRepository currentAccountRepository)
    {
        _purchaseRepository = purchaseRepository;
        _productRepository = productRepository;
        _stockMovementService = stockMovementService;
        _currentAccountRepository = currentAccountRepository;
    }

    public async Task<IEnumerable<Purchase>> GetAllAsync()
    {
        return await _purchaseRepository.GetAllWithDetailsAsync();
    }

    public async Task AddAsync(CreatePurchaseDto dto)
    {
        if (dto.CurrentAccountId == Guid.Empty)
            throw new InvalidOperationException("Tedarikçi cari seçilmelidir.");

        if (dto.WarehouseId == Guid.Empty)
            throw new InvalidOperationException("Mal kabul deposu seçilmelidir.");

        if (dto.Details == null || dto.Details.Count == 0)
            throw new InvalidOperationException("Satın alma faturasında en az bir ürün olmalıdır.");

        var supplier = await _currentAccountRepository.GetByIdAsync(dto.CurrentAccountId)
            ?? throw new InvalidOperationException("Seçilen tedarikçi cari bulunamadı.");

        var purchaseDate = dto.PurchaseDate == default ? DateTime.UtcNow : dto.PurchaseDate.ToUniversalTime();
        var dueDate = dto.DueDate.HasValue
            ? dto.DueDate.Value.ToUniversalTime()
            : purchaseDate.AddDays(supplier.PaymentTermDays);

        var purchaseId = Guid.NewGuid();
        var purchase = new Purchase
        {
            Id = purchaseId,
            PurchaseNumber = $"AL-{DateTime.Now:yyyyMMdd}-{Guid.NewGuid().ToString().Substring(0, 4).ToUpper()}",
            SupplierInvoiceNo = string.IsNullOrWhiteSpace(dto.SupplierInvoiceNo) ? null : dto.SupplierInvoiceNo.Trim(),
            PurchaseDate = purchaseDate,
            DueDate = dueDate,
            CurrentAccountId = dto.CurrentAccountId,
            WarehouseId = dto.WarehouseId,
            Description = string.IsNullOrWhiteSpace(dto.Description) ? null : dto.Description.Trim(),
            SubTotal = 0,
            DiscountTotal = 0,
            VatTotal = 0,
            TotalAmount = 0
        };

        decimal subTotal = 0;
        decimal discountTotal = 0;
        decimal vatTotal = 0;
        decimal grandTotal = 0;

        // 1. Kalemleri doğrula ve Brüt / İndirim / KDV / Genel Toplam hesapla
        foreach (var detailDto in dto.Details)
        {
            if (detailDto.Quantity <= 0)
                throw new InvalidOperationException("Ürün miktarı 0'dan büyük olmalıdır.");

            if (detailDto.UnitPrice < 0)
                throw new InvalidOperationException("Alış birim fiyatı negatif olamaz.");

            if (detailDto.DiscountRate < 0 || detailDto.DiscountRate > 100)
                throw new InvalidOperationException("İndirim oranı %0 ile %100 arasında olmalıdır.");

            if (detailDto.VatRate < 0 || detailDto.VatRate > 100)
                throw new InvalidOperationException("KDV oranı %0 ile %100 arasında olmalıdır.");

            _ = await _productRepository.GetByIdAsync(detailDto.ProductId)
                ?? throw new InvalidOperationException("Faturadaki ürünlerden biri sistemde bulunamadı.");

            var lineGross = detailDto.Quantity * detailDto.UnitPrice;
            var lineDiscount = Math.Round(lineGross * (detailDto.DiscountRate / 100m), 2);
            var lineNet = lineGross - lineDiscount;
            var lineVat = Math.Round(lineNet * (detailDto.VatRate / 100m), 2);
            var lineTotal = lineNet + lineVat;

            subTotal += lineGross;
            discountTotal += lineDiscount;
            vatTotal += lineVat;
            grandTotal += lineTotal;

            purchase.PurchaseDetails.Add(new PurchaseDetail
            {
                Id = Guid.NewGuid(),
                PurchaseId = purchaseId,
                ProductId = detailDto.ProductId,
                Quantity = detailDto.Quantity,
                UnitPrice = detailDto.UnitPrice,
                DiscountRate = detailDto.DiscountRate,
                DiscountAmount = lineDiscount,
                VatRate = detailDto.VatRate,
                VatAmount = lineVat,
                LineTotal = lineTotal
            });
        }

        purchase.SubTotal = subTotal;
        purchase.DiscountTotal = discountTotal;
        purchase.VatTotal = vatTotal;
        purchase.TotalAmount = grandTotal;

        // 2. Satın alma kaydını oluştur
        await _purchaseRepository.AddAsync(purchase);

        // 3. Her kalem için seçilen depoya Mal Kabul (PurchaseIn) stok girişi yap
        foreach (var detail in purchase.PurchaseDetails)
        {
            await _stockMovementService.CreateMovementAsync(new CreateStockMovementDto
            {
                ProductId = detail.ProductId,
                WarehouseId = dto.WarehouseId,
                MovementType = StockMovementType.PurchaseIn,
                Quantity = detail.Quantity,
                ReferenceNo = purchase.PurchaseNumber,
                Description = $"Satın alma mal kabulü ({purchase.PurchaseNumber})"
            });
        }

        // 4. Tedarikçi carisini KDV dahil genel toplamla alacaklandır ve ekstreye işle
        supplier.Balance -= purchase.TotalAmount;
        await _currentAccountRepository.UpdateAsync(supplier);

        var invoiceSuffix = string.IsNullOrWhiteSpace(purchase.SupplierInvoiceNo)
            ? purchase.PurchaseNumber
            : $"{purchase.PurchaseNumber} / Fat: {purchase.SupplierInvoiceNo}";

        await _currentAccountRepository.AddTransactionAsync(new CurrentAccountTransaction
        {
            Id = Guid.NewGuid(),
            CurrentAccountId = supplier.Id,
            TransactionDate = DateTime.UtcNow,
            TransactionType = "Alis",
            Debit = 0,
            Credit = purchase.TotalAmount,
            BalanceAfter = supplier.Balance,
            ReferenceNo = purchase.PurchaseNumber,
            Description = $"Alış faturası ({invoiceSuffix}) - Vade: {dueDate:dd.MM.yyyy}"
        });
    }
    public async Task DeleteAsync(Guid id)
    {
        var purchase = await _purchaseRepository.GetByIdWithDetailsAsync(id)
            ?? throw new InvalidOperationException("İptal edilecek satın alma kaydı bulunamadı.");

        // 1. Önce depodaki stokların iade çıkışı için yeterli olduğunu kontrol et
        foreach (var detail in purchase.PurchaseDetails)
        {
            var balances = await _stockMovementService.GetWarehouseBalancesAsync(detail.ProductId);
            var warehouseBalance = balances
                .FirstOrDefault(b => b.WarehouseId == purchase.WarehouseId)?.Quantity ?? 0;

            if (warehouseBalance < detail.Quantity)
                throw new InvalidOperationException(
                    $"'{detail.Product?.Name ?? "Ürün"}' için depoda iade edilecek yeterli stok yok (Mevcut: {warehouseBalance}).");
        }

        // 2. Her kalem için Tedarikçiye İade (ReturnOut) stok çıkışı oluştur
        foreach (var detail in purchase.PurchaseDetails)
        {
            await _stockMovementService.CreateMovementAsync(new CreateStockMovementDto
            {
                ProductId = detail.ProductId,
                WarehouseId = purchase.WarehouseId,
                MovementType = StockMovementType.ReturnOut,
                Quantity = detail.Quantity,
                ReferenceNo = purchase.PurchaseNumber,
                Description = $"Satın alma iptali / İade ({purchase.PurchaseNumber})"
            });
        }

        // 3. Tedarikçi bakiyesini geri al ve ekstreye iptal satırı işle
        var supplier = await _currentAccountRepository.GetByIdAsync(purchase.CurrentAccountId);
        if (supplier != null)
        {
            supplier.Balance += purchase.TotalAmount;
            await _currentAccountRepository.UpdateAsync(supplier);

            await _currentAccountRepository.AddTransactionAsync(new CurrentAccountTransaction
            {
                Id = Guid.NewGuid(),
                CurrentAccountId = supplier.Id,
                TransactionDate = DateTime.UtcNow,
                TransactionType = "AlisIptal",
                Debit = purchase.TotalAmount,
                Credit = 0,
                BalanceAfter = supplier.Balance,
                ReferenceNo = purchase.PurchaseNumber,
                Description = $"Alış faturası iptali ({purchase.PurchaseNumber})"
            });
        }

        // 4. Satın alma kaydını sil
        await _purchaseRepository.DeleteAsync(id);
    }
}