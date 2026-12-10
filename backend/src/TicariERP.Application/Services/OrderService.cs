using TicariERP.Application.DTOs.Orders;
using TicariERP.Application.DTOs.StockMovements;
using TicariERP.Application.Interfaces;
using TicariERP.Domain.Entities;
using TicariERP.Domain.Enums;

namespace TicariERP.Application.Services;

public class OrderService : IOrderService
{
    private readonly IOrderRepository _orderRepository;
    private readonly IProductRepository _productRepository;
    private readonly IStockMovementService _stockMovementService;
    private readonly ICurrentAccountRepository _currentAccountRepository;

    public OrderService(
        IOrderRepository orderRepository,
        IProductRepository productRepository,
        IStockMovementService stockMovementService,
        ICurrentAccountRepository currentAccountRepository)
    {
        _orderRepository = orderRepository;
        _productRepository = productRepository;
        _stockMovementService = stockMovementService;
        _currentAccountRepository = currentAccountRepository;
    }

    public async Task<IEnumerable<Order>> GetAllAsync()
    {
        return await _orderRepository.GetAllOrdersWithDetailsAsync();
    }

    public async Task AddAsync(CreateOrderDto dto)
    {
        if (dto.WarehouseId == Guid.Empty)
            throw new InvalidOperationException("Sevkiyat deposu seçilmelidir.");

        if (dto.Details == null || dto.Details.Count == 0)
            throw new InvalidOperationException("Siparişte en az bir ürün olmalıdır.");

        var orderId = Guid.NewGuid();
        var order = new Order
        {
            Id = orderId,
            CurrentAccountId = dto.CurrentAccountId,
            OrderDate = dto.OrderDate == default ? DateTime.UtcNow : dto.OrderDate,
            OrderNumber = $"SP-{DateTime.Now:yyyyMMdd}-{Guid.NewGuid().ToString().Substring(0, 4).ToUpper()}",
            TotalAmount = 0
        };

        decimal calculatedTotal = 0;

        // 1. Ön Doğrulama: Tüm ürünlerin depo stoklarını kontrol et
        foreach (var detailDto in dto.Details)
        {
            var product = await _productRepository.GetByIdAsync(detailDto.ProductId)
                ?? throw new InvalidOperationException("Siparişteki ürünlerden biri sistemde bulunamadı.");

            var balances = await _stockMovementService.GetWarehouseBalancesAsync(detailDto.ProductId);
            var warehouseBalance = balances
                .FirstOrDefault(b => b.WarehouseId == dto.WarehouseId)?.Quantity ?? 0;

            if (warehouseBalance < detailDto.Quantity)
                throw new InvalidOperationException(
                    $"'{product.Name}' için seçilen depoda yeterli stok yok. Depo stoğu: {warehouseBalance}");

            var unitPrice = product.Price;
            calculatedTotal += detailDto.Quantity * unitPrice;

            order.OrderDetails.Add(new OrderDetail
            {
                Id = Guid.NewGuid(),
                OrderId = orderId,
                ProductId = detailDto.ProductId,
                Quantity = detailDto.Quantity,
                UnitPrice = unitPrice
            });
        }

        order.TotalAmount = calculatedTotal;

        // 2. Ana siparişi kaydet
        await _orderRepository.AddAsync(order);

        // 3. Her kalem için seçilen depodan Satış Çıkışı (SalesOut) hareketi oluştur
        foreach (var detail in order.OrderDetails)
        {
            await _stockMovementService.CreateMovementAsync(new CreateStockMovementDto
            {
                ProductId = detail.ProductId,
                WarehouseId = dto.WarehouseId,
                MovementType = StockMovementType.SalesOut,
                Quantity = detail.Quantity,
                ReferenceNo = order.OrderNumber,
                Description = $"Sipariş sevkiyatı ({order.OrderNumber})"
            });
        }

        // 4. Müşterinin cari bakiyesini borçlandır ve ekstre hareketi oluştur
        var account = await _currentAccountRepository.GetByIdAsync(dto.CurrentAccountId);
        if (account != null)
        {
            account.Balance += order.TotalAmount;
            await _currentAccountRepository.UpdateAsync(account);

            await _currentAccountRepository.AddTransactionAsync(new CurrentAccountTransaction
            {
                Id = Guid.NewGuid(),
                CurrentAccountId = account.Id,
                TransactionDate = DateTime.UtcNow,
                TransactionType = "Satis",
                Debit = order.TotalAmount,
                Credit = 0,
                BalanceAfter = account.Balance,
                ReferenceNo = order.OrderNumber,
                Description = $"Satış faturası ({order.OrderNumber})"
            });
        }
    }

    public async Task DeleteAsync(Guid id)
    {
        var order = await _orderRepository.GetByIdAsync(id);
        if (order == null)
            throw new InvalidOperationException("Silinecek sipariş bulunamadı.");

        if (!string.IsNullOrWhiteSpace(order.OrderNumber))
        {
            await _stockMovementService.ReverseOrderMovementsAsync(order.OrderNumber);
        }

        // İptal edilen siparişin tutarını cari bakiyeden düş ve ekstreye işle
        var account = await _currentAccountRepository.GetByIdAsync(order.CurrentAccountId);
        if (account != null)
        {
            account.Balance -= order.TotalAmount;
            await _currentAccountRepository.UpdateAsync(account);

            await _currentAccountRepository.AddTransactionAsync(new CurrentAccountTransaction
            {
                Id = Guid.NewGuid(),
                CurrentAccountId = account.Id,
                TransactionDate = DateTime.UtcNow,
                TransactionType = "Iptal",
                Debit = 0,
                Credit = order.TotalAmount,
                BalanceAfter = account.Balance,
                ReferenceNo = order.OrderNumber,
                Description = $"Sipariş iptali ({order.OrderNumber})"
            });
        }
    }
}