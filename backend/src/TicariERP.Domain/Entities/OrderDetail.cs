namespace TicariERP.Domain.Entities;

// Bu sınıf, sipariş fişimin "Kalemler" (Satırlar) kısmını temsil ediyor.
public class OrderDetail
{
    public Guid Id { get; set; }

    // İlişki 1: Bu kalem hangi Sipariş fişine ait?
    public Guid OrderId { get; set; }
    public Order? Order { get; set; }

    // İlişki 2: Bu satırda hangi Ürün satılıyor?
    public Guid ProductId { get; set; }
    public Product? Product { get; set; }

    // Satış anındaki miktar
    public int Quantity { get; set; }

    // Satış anındaki birim fiyat. 
    // (Bunu Product tablosundan alsak da buraya kopyalamak zorundayız. Çünkü ürünün fiyatı yarın değişse bile, geçmiş siparişteki fiyat sabit kalmalıdır.)
    public decimal UnitPrice { get; set; }

    public decimal DiscountRate { get; set; } = 0;    // İndirim oranı (%)
    public decimal DiscountAmount { get; set; } = 0;  // Satır indirim tutarı
    public decimal VatRate { get; set; } = 20;        // KDV oranı (%)
    public decimal VatAmount { get; set; } = 0;       // Satır KDV tutarı
    public decimal LineTotal { get; set; } = 0;       // KDV dahil satır toplamı
}