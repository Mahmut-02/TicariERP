import { useState, useEffect } from 'react';
import axios from 'axios';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

interface Warehouse {
  id: string;
  code: string;
  name: string;
  isDefault: boolean;
  isActive: boolean;
}

interface WarehouseStockBalance {
  productId: string;
  warehouseId: string;
  warehouseCode: string;
  warehouseName: string;
  quantity: number;
}

interface CartItem {
  productId: string;
  productName: string;
  unitPrice: number;
  quantity: number;
}

interface OrderDetail {
  id: string;
  productId: string;
  quantity: number;
  unitPrice: number;
  product?: {
    id: string;
    name: string;
  };
}

interface Order {
  id: string;
  orderNumber?: string;
  orderDate: string;
  totalAmount: number;
  currentAccount?: {
    id: string;
    name: string;
  };
  orderDetails?: OrderDetail[];
}

const API_BASE = 'http://localhost:5285/api';

// jsPDF varsayılan fontunda Türkçe karakterlerin bozulmasını önler
const trToAscii = (text: string) =>
  text
    .replace(/ğ/g, 'g').replace(/Ğ/g, 'G')
    .replace(/ü/g, 'u').replace(/Ü/g, 'U')
    .replace(/ş/g, 's').replace(/Ş/g, 'S')
    .replace(/ı/g, 'i').replace(/İ/g, 'I')
    .replace(/ö/g, 'o').replace(/Ö/g, 'O')
    .replace(/ç/g, 'c').replace(/Ç/g, 'C');

export default function OrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [accounts, setAccounts] = useState<any[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [balances, setBalances] = useState<WarehouseStockBalance[]>([]);

  const [currentAccountId, setCurrentAccountId] = useState('');
  const [warehouseId, setWarehouseId] = useState('');
  const [productId, setProductId] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [cart, setCart] = useState<CartItem[]>([]);

  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const getAuthHeaders = () => ({
    headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
  });

  const fetchData = () => {
    const auth = getAuthHeaders();

    axios.get<Order[]>(`${API_BASE}/Orders`, auth)
      .then(res => {
        const sortedOrders = [...res.data].sort(
          (a, b) => new Date(b.orderDate).getTime() - new Date(a.orderDate).getTime()
        );
        setOrders(sortedOrders);
      })
      .catch(err => console.error('Siparişler alınamadı:', err));

    axios.get(`${API_BASE}/Products`, auth)
      .then(res => setProducts(res.data))
      .catch(err => console.error('Ürünler alınamadı:', err));

    axios.get(`${API_BASE}/CurrentAccounts`, auth)
      .then(res => setAccounts(res.data))
      .catch(err => console.error('Cariler alınamadı:', err));

    axios.get<Warehouse[]>(`${API_BASE}/Warehouses`, auth)
      .then(res => {
        const activeWarehouses = res.data.filter(w => w.isActive);
        setWarehouses(activeWarehouses);
        if (!warehouseId && activeWarehouses.length > 0) {
          const defaultWh = activeWarehouses.find(w => w.isDefault) || activeWarehouses[0];
          setWarehouseId(defaultWh.id);
        }
      })
      .catch(err => console.error('Depolar alınamadı:', err));

    axios.get<WarehouseStockBalance[]>(`${API_BASE}/StockMovements/balances`, auth)
      .then(res => setBalances(res.data))
      .catch(err => console.error('Depo bakiyeleri alınamadı:', err));
  };

  useEffect(() => {
    fetchData();
  }, []);

  const getProductWarehouseStock = (pId: string): number => {
    if (!warehouseId) return 0;
    const record = balances.find(b => b.productId === pId && b.warehouseId === warehouseId);
    return record ? record.quantity : 0;
  };

  const handleAddToCart = () => {
    setError(null);
    setSuccess(null);

    if (!warehouseId || !productId) {
      setError('Sepete eklemek için depo ve ürün seçmelisiniz.');
      return;
    }

    const qty = Number(quantity);
    if (qty <= 0) {
      setError('Adet 0’dan büyük olmalıdır.');
      return;
    }

    const product = products.find(p => p.id === productId);
    if (!product) return;

    const availableStock = getProductWarehouseStock(productId);
    const existingItem = cart.find(item => item.productId === productId);
    const newTotalQty = (existingItem?.quantity || 0) + qty;

    if (newTotalQty > availableStock) {
      setError(`'${product.name}' için seçilen depoda yeterli stok yok. Kalan depo stoğu: ${availableStock}`);
      return;
    }

    if (existingItem) {
      setCart(cart.map(item =>
        item.productId === productId ? { ...item, quantity: newTotalQty } : item
      ));
    } else {
      setCart([
        ...cart,
        {
          productId: product.id,
          productName: product.name,
          unitPrice: product.price,
          quantity: qty
        }
      ]);
    }

    setProductId('');
    setQuantity('1');
  };

  const handleRemoveFromCart = (pId: string) => {
    setCart(cart.filter(item => item.productId !== pId));
  };

  const cartTotal = cart.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!currentAccountId || !warehouseId) {
      setError('Lütfen müşteri ve sevkiyat deposu seçin.');
      return;
    }

    if (cart.length === 0) {
      setError('Satışı tamamlamak için sepete en az bir ürün eklemelisiniz.');
      return;
    }

    const payload = {
      currentAccountId,
      warehouseId,
      orderDate: new Date().toISOString(),
      details: cart.map(item => ({
        productId: item.productId,
        quantity: item.quantity
      }))
    };

    axios.post(`${API_BASE}/Orders`, payload, getAuthHeaders())
      .then(res => {
        setSuccess(res.data?.message || 'Sipariş oluşturuldu ve depo stokları güncellendi.');
        setCart([]);
        setProductId('');
        setQuantity('1');
        fetchData();
      })
      .catch(err => {
        const msg = err.response?.data?.message || err.message || 'Sipariş oluşturulamadı.';
        setError(msg);
      });
  };

  const handleDelete = (id: string) => {
    if (window.confirm('Bu siparişi iptal etmek istediğinize emin misiniz? Düşülen stoklar depoya iade edilecektir.')) {
      setError(null);
      setSuccess(null);

      axios.delete(`${API_BASE}/Orders/${id}`, getAuthHeaders())
        .then(res => {
          setSuccess(res.data?.message || 'Sipariş iptal edildi ve stoklar iade edildi.');
          fetchData();
        })
        .catch(err => setError(err.response?.data?.message || 'Sipariş silinemedi.'));
    }
  };

  // DETAYLI PDF FATURA OLUŞTURMA
  const generateInvoice = (order: Order) => {
    const doc = new jsPDF();
    const orderNo = order.orderNumber || `SP-${order.id.substring(0, 8).toUpperCase()}`;
    const date = new Date(order.orderDate).toLocaleDateString('tr-TR');
    const customerName = trToAscii(order.currentAccount?.name || 'Bilinmeyen Musteri');

    doc.setFontSize(20);
    doc.setTextColor(15, 23, 42);
    doc.text('TICARI ERP', 14, 22);

    doc.setFontSize(10);
    doc.setTextColor(100, 116, 139);
    doc.text('Merkez Sube - Teknoloji A.S.', 14, 30);

    doc.setFontSize(16);
    doc.setTextColor(37, 99, 235);
    doc.text('SATIS FATURASI', 14, 45);

    doc.setFontSize(11);
    doc.setTextColor(51, 65, 85);
    doc.text(`Fatura No: ${orderNo}`, 14, 55);
    doc.text(`Tarih: ${date}`, 14, 62);
    doc.text(`Musteri: ${customerName}`, 14, 69);

    const rows =
      order.orderDetails && order.orderDetails.length > 0
        ? order.orderDetails.map(d => [
            trToAscii(d.product?.name || 'Urun'),
            d.quantity.toString(),
            `${d.unitPrice.toLocaleString('tr-TR')} TL`,
            `${(d.quantity * d.unitPrice).toLocaleString('tr-TR')} TL`
          ])
        : [['Siparis Bedeli', '1', `${order.totalAmount.toLocaleString('tr-TR')} TL`, `${order.totalAmount.toLocaleString('tr-TR')} TL`]];

    autoTable(doc, {
      startY: 78,
      head: [['Urun Adi', 'Adet', 'Birim Fiyat', 'Ara Toplam']],
      body: rows,
      theme: 'grid',
      headStyles: { fillColor: [37, 99, 235] },
      columnStyles: {
        1: { halign: 'center' },
        2: { halign: 'right' },
        3: { halign: 'right' }
      }
    });

    const finalY = (doc as any).lastAutoTable.finalY || 80;
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.text(`GENEL TOPLAM: ${order.totalAmount.toLocaleString('tr-TR')} TL`, 14, finalY + 14);

    doc.save(`Fatura_${orderNo}.pdf`);
  };

  const cardClasses =
    'bg-white p-6 rounded-2xl shadow-md shadow-slate-200/60 hover:shadow-2xl hover:shadow-slate-300/60 hover:-translate-y-2 transition-all duration-300 ease-out flex flex-col group';

  return (
    <div className="space-y-8 animate-fade-in">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-slate-800 tracking-tight">Siparişler ve Satışlar</h2>
      </div>

      {error && (
        <div className="p-4 bg-rose-50 border border-rose-200 text-rose-700 text-sm font-medium rounded-xl">
          {error}
        </div>
      )}

      {success && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm font-medium rounded-xl">
          {success}
        </div>
      )}

      {/* ÇOKLU SEPETLİ SATIŞ FORMU */}
      <div className="bg-white p-6 rounded-2xl shadow-md shadow-slate-200/60 hover:shadow-lg transition-all duration-300 space-y-6">
        <h3 className="text-lg font-bold text-slate-700">🛒 Yeni Sipariş / Sepet Oluştur</h3>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
            <div className="md:col-span-3">
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                Müşteri (Cari) Seç
              </label>
              <select
                required
                value={currentAccountId}
                onChange={e => setCurrentAccountId(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none transition-all text-slate-700 font-medium cursor-pointer"
              >
                <option value="">-- Müşteri Seçin --</option>
                {accounts.map(acc => (
                  <option key={acc.id} value={acc.id}>
                    {acc.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-3">
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                Sevkiyat Deposu
              </label>
              <select
                required
                value={warehouseId}
                onChange={e => {
                  setWarehouseId(e.target.value);
                  setProductId('');
                  setCart([]);
                }}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none transition-all text-slate-700 font-medium cursor-pointer"
              >
                <option value="">-- Depo Seçin --</option>
                {warehouses.map(w => (
                  <option key={w.id} value={w.id}>
                    {w.code} - {w.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-3">
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                Ürün Seç
              </label>
              <select
                value={productId}
                onChange={e => setProductId(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none transition-all text-slate-700 font-medium cursor-pointer"
              >
                <option value="">-- Ürün Seçin --</option>
                {products.map(p => {
                  const whStock = getProductWarehouseStock(p.id);
                  return (
                    <option key={p.id} value={p.id} disabled={whStock <= 0}>
                      {p.name} - {p.price} ₺ {whStock <= 0 ? '(Depoda Stok Yok)' : `(Depo: ${whStock})`}
                    </option>
                  );
                })}
              </select>
            </div>

            <div className="md:col-span-1">
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                Adet
              </label>
              <input
                type="number"
                min="1"
                value={quantity}
                onChange={e => setQuantity(e.target.value)}
                className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none transition-all text-slate-700 font-medium text-center"
              />
            </div>

            <div className="md:col-span-2">
              <button
                type="button"
                onClick={handleAddToCart}
                className="w-full px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl shadow-md shadow-blue-500/20 transition-all cursor-pointer"
              >
                + Sepete Ekle
              </button>
            </div>
          </div>

          {/* SEPET ÖZET TABLOSU */}
          {cart.length > 0 && (
            <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 space-y-4">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-bold text-slate-400 uppercase tracking-wider">
                      <th className="py-2 px-3">Ürün</th>
                      <th className="py-2 px-3 text-center">Adet</th>
                      <th className="py-2 px-3 text-right">Birim Fiyat</th>
                      <th className="py-2 px-3 text-right">Ara Toplam</th>
                      <th className="py-2 px-3 text-right">İşlem</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/60">
                    {cart.map(item => (
                      <tr key={item.productId}>
                        <td className="py-2.5 px-3 font-bold text-slate-700">{item.productName}</td>
                        <td className="py-2.5 px-3 text-center font-semibold text-slate-600">{item.quantity}</td>
                        <td className="py-2.5 px-3 text-right text-slate-600">
                          {item.unitPrice.toLocaleString('tr-TR')} ₺
                        </td>
                        <td className="py-2.5 px-3 text-right font-bold text-slate-800">
                          {(item.unitPrice * item.quantity).toLocaleString('tr-TR')} ₺
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => handleRemoveFromCart(item.productId)}
                            className="text-xs font-bold text-rose-500 hover:text-rose-700 cursor-pointer"
                          >
                            Çıkar
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-3 border-t border-slate-200">
                <div className="text-sm font-medium text-slate-600">
                  Sepet Toplamı ({cart.length} kalem):{' '}
                  <span className="text-xl font-bold text-emerald-600 ml-1">
                    {cartTotal.toLocaleString('tr-TR')} ₺
                  </span>
                </div>
                <button
                  type="submit"
                  className="w-full sm:w-auto px-8 py-2.5 bg-emerald-500 hover:bg-emerald-600 text-white font-bold rounded-xl shadow-md shadow-emerald-500/30 hover:shadow-lg transition-all cursor-pointer"
                >
                  Satışı Tamamla
                </button>
              </div>
            </div>
          )}
        </form>
      </div>

      {/* SİPARİŞ KARTLARI */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {orders.map(order => (
          <div key={order.id} className={cardClasses}>
            <div className="flex justify-between items-start mb-4 border-b border-slate-100 pb-4">
              <div>
                <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Fiş No</div>
                <div className="text-lg font-bold text-slate-800">
                  {order.orderNumber || `SP-${order.id.substring(0, 8).toUpperCase()}`}
                </div>
              </div>
              <div className="text-right">
                <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Tarih</div>
                <div className="text-sm font-medium text-slate-600">
                  {new Date(order.orderDate).toLocaleDateString('tr-TR')}
                </div>
              </div>
            </div>

            <div className="flex-1 mb-4">
              <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Müşteri</div>
              <div className="text-base font-bold text-slate-700 mb-3">
                {order.currentAccount?.name || 'Bilinmeyen Müşteri'}
              </div>

              {/* SİPARİŞ KALEMLERİ ÖZETİ */}
              {order.orderDetails && order.orderDetails.length > 0 && (
                <div className="mb-4 space-y-1">
                  {order.orderDetails.map(d => (
                    <div key={d.id} className="flex justify-between text-xs text-slate-600 bg-slate-50 px-2.5 py-1.5 rounded-lg">
                      <span className="font-medium truncate mr-2">
                        {d.product?.name || 'Ürün'} × {d.quantity}
                      </span>
                      <span className="font-bold text-slate-700 shrink-0">
                        {(d.quantity * d.unitPrice).toLocaleString('tr-TR')} ₺
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <div className="bg-slate-50 p-4 rounded-xl border border-slate-100">
                <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Tutar</div>
                <div className="text-2xl font-bold text-emerald-600">
                  {order.totalAmount.toLocaleString('tr-TR')} ₺
                </div>
              </div>
            </div>

            <div className="flex gap-2 pt-2 mt-auto">
              <button
                onClick={() => generateInvoice(order)}
                className="flex-1 py-2.5 bg-blue-50 hover:bg-blue-100 text-blue-600 text-sm font-bold rounded-lg transition-colors border border-blue-100 cursor-pointer"
              >
                📄 Fatura (PDF)
              </button>

              <button
                onClick={() => handleDelete(order.id)}
                className="flex-1 py-2.5 bg-slate-50 hover:bg-rose-50 text-slate-600 hover:text-rose-600 text-sm font-bold rounded-lg transition-colors border border-slate-100 cursor-pointer"
              >
                İptal Et / Sil
              </button>
            </div>
          </div>
        ))}
        {orders.length === 0 && (
          <div className="col-span-full py-10 text-center text-slate-400 font-medium">
            Henüz hiç sipariş / satış bulunmuyor.
          </div>
        )}
      </div>
    </div>
  );
}