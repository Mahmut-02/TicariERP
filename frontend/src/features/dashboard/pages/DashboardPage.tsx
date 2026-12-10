import { useState, useEffect, useMemo } from 'react';
import axios from 'axios';

interface Order {
  id: string;
  orderNumber?: string;
  orderDate: string;
  totalAmount: number;
  currentAccount?: {
    id: string;
    name: string;
  };
}

interface CurrentAccount {
  id: string;
  name: string;
  balance: number;
}

interface Product {
  id: string;
  name: string;
  price: number;
  stockQuantity: number;
}

interface WarehouseStockBalance {
  productId: string;
  warehouseId: string;
  warehouseCode: string;
  warehouseName: string;
  quantity: number;
}

const API_BASE = 'http://localhost:5285/api';

export default function DashboardPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [accounts, setAccounts] = useState<CurrentAccount[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [balances, setBalances] = useState<WarehouseStockBalance[]>([]);

  const getAuthHeaders = () => ({
    headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
  });

  useEffect(() => {
    const auth = getAuthHeaders();

    axios.get<Order[]>(`${API_BASE}/Orders`, auth)
      .then(res => setOrders(Array.isArray(res.data) ? res.data : []))
      .catch(err => console.error('Siparişler alınamadı:', err));

    axios.get<CurrentAccount[]>(`${API_BASE}/CurrentAccounts`, auth)
      .then(res => setAccounts(Array.isArray(res.data) ? res.data : []))
      .catch(err => console.error('Cariler alınamadı:', err));

    axios.get<Product[]>(`${API_BASE}/Products`, auth)
      .then(res => setProducts(Array.isArray(res.data) ? res.data : []))
      .catch(err => console.error('Ürünler alınamadı:', err));

    axios.get<WarehouseStockBalance[]>(`${API_BASE}/StockMovements/balances`, auth)
      .then(res => setBalances(Array.isArray(res.data) ? res.data : []))
      .catch(err => console.error('Depo bakiyeleri alınamadı:', err));
  }, []);

  // Temel Metrikler
  const totalRevenue = useMemo(
    () => orders.reduce((sum, o) => sum + o.totalAmount, 0),
    [orders]
  );

  const totalReceivable = useMemo(
    () => accounts.reduce((sum, a) => sum + ((a.balance ?? 0) > 0 ? a.balance : 0), 0),
    [accounts]
  );

  const lowStockProducts = useMemo(
    () => products.filter(p => p.stockQuantity < 10),
    [products]
  );

  const recentOrders = useMemo(
    () =>
      [...orders]
        .sort((a, b) => new Date(b.orderDate).getTime() - new Date(a.orderDate).getTime())
        .slice(0, 5),
    [orders]
  );

  const topDebtors = useMemo(
    () =>
      accounts
        .filter(a => (a.balance ?? 0) > 0)
        .sort((a, b) => b.balance - a.balance)
        .slice(0, 5),
    [accounts]
  );

  // Son 6 Ay Satış Grafiği Verisi
  const monthlySales = useMemo(() => {
    const now = new Date();
    const months: { key: string; label: string; total: number }[] = [];

    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString('tr-TR', { month: 'short' });
      months.push({ key, label, total: 0 });
    }

    orders.forEach(order => {
      const d = new Date(order.orderDate);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const bucket = months.find(m => m.key === key);
      if (bucket) bucket.total += order.totalAmount;
    });

    const maxVal = Math.max(...months.map(m => m.total), 1);
    return months.map(m => ({
      ...m,
      heightPercent: Math.round((m.total / maxVal) * 100)
    }));
  }, [orders]);

  // Depo Bazlı Toplam Stok Dağılımı
  const warehouseSummary = useMemo(() => {
    const map = new Map<string, { code: string; name: string; totalQty: number }>();

    balances.forEach(b => {
      const existing = map.get(b.warehouseId);
      if (existing) {
        existing.totalQty += b.quantity;
      } else {
        map.set(b.warehouseId, {
          code: b.warehouseCode,
          name: b.warehouseName,
          totalQty: b.quantity
        });
      }
    });

    const list = Array.from(map.values()).sort((a, b) => b.totalQty - a.totalQty);
    const grandTotal = list.reduce((sum, w) => sum + w.totalQty, 0) || 1;

    return list.map(w => ({
      ...w,
      percent: Math.round((w.totalQty / grandTotal) * 100)
    }));
  }, [balances]);

  const cardClasses =
    'bg-white p-6 rounded-2xl shadow-md shadow-slate-200/60 hover:shadow-2xl hover:shadow-slate-300/60 hover:-translate-y-1.5 transition-all duration-300 ease-out flex flex-col gap-2 relative overflow-hidden group cursor-default';

  return (
    <div className="space-y-6 animate-fade-in">
      {/* BAŞLIK */}
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-slate-800 tracking-tight">Şirket Özeti</h2>
      </div>

      {/* 4'LÜ ÜST KPI KARTLARI */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className={cardClasses}>
          <div className="absolute top-0 left-0 w-1 h-full bg-blue-500 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
          <span className="text-slate-400 font-medium text-sm">Toplam Ciro</span>
          <strong className="text-3xl font-bold text-slate-800">
            {totalRevenue.toLocaleString('tr-TR')} ₺
          </strong>
          <span className="text-xs text-slate-400 font-medium">
            {orders.length} siparişten elde edildi
          </span>
        </div>

        <div className={cardClasses}>
          <div className="absolute top-0 left-0 w-1 h-full bg-amber-500 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
          <span className="text-slate-400 font-medium text-sm">Toplam Açık Alacak</span>
          <strong className={`text-3xl font-bold ${totalReceivable > 0 ? 'text-amber-600' : 'text-emerald-600'}`}>
            {totalReceivable.toLocaleString('tr-TR')} ₺
          </strong>
          <span className="text-xs text-slate-400 font-medium">
            {topDebtors.length} açık bakiyeli cari
          </span>
        </div>

        <div className={cardClasses}>
  <div className="absolute top-0 left-0 w-1 h-full bg-indigo-500 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
  <span className="text-slate-400 font-medium text-sm">Kayıtlı Kayıtlar</span>
  <div className="flex items-baseline gap-3">
    <strong className="text-2xl font-bold text-slate-800">{accounts.length} <span className="text-sm font-semibold text-slate-400">Cari</span></strong>
    <span className="text-slate-300">•</span>
    <strong className="text-2xl font-bold text-slate-800">{products.length} <span className="text-sm font-semibold text-slate-400">Ürün</span></strong>
  </div>
  <span className="text-xs text-slate-400 font-medium">
    Aktif müşteri ve ürün kartı
  </span>
</div>

        <div className={cardClasses}>
          <div className="absolute top-0 left-0 w-1 h-full bg-rose-500 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
          <span className="text-slate-400 font-medium text-sm">Kritik Stok Uyarısı</span>
          <strong className={`text-3xl font-bold ${lowStockProducts.length > 0 ? 'text-rose-500' : 'text-emerald-500'}`}>
            {lowStockProducts.length} Ürün
          </strong>
          <span className="text-xs text-slate-400 font-medium">
            10 adedin altındaki ürünler
          </span>
        </div>
      </div>

      {/* ORTA BÖLÜM: AYLIK SATIŞ GRAFİĞİ + DEPO DAĞILIMI */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Son 6 Ay Satış Grafiği */}
        <div className="bg-white p-6 rounded-2xl shadow-md shadow-slate-200/60 lg:col-span-2 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-slate-800 font-bold">Son 6 Ay Satış Performansı</h3>
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Aylık Ciro (₺)</span>
          </div>

          <div className="grid grid-cols-6 gap-3 items-end h-48 pt-4">
            {monthlySales.map(m => (
              <div key={m.key} className="flex flex-col items-center gap-2 h-full justify-end group">
                <span className="text-[11px] font-bold text-slate-600 opacity-80 group-hover:text-blue-600 transition-colors">
                  {m.total > 0 ? `${m.total.toLocaleString('tr-TR')} ₺` : '0 ₺'}
                </span>
                <div className="w-full max-w-[48px] bg-slate-100 rounded-t-xl h-32 flex items-end overflow-hidden">
                  <div
                    className="w-full bg-gradient-to-t from-blue-600 to-blue-400 rounded-t-xl transition-all duration-500 group-hover:from-blue-700 group-hover:to-blue-500"
                    style={{ height: `${m.total > 0 ? Math.max(m.heightPercent, 8) : 2}%` }}
                  />
                </div>
                <span className="text-xs font-bold text-slate-500 uppercase">{m.label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Depo Bazlı Stok Özeti */}
        <div className="bg-white p-6 rounded-2xl shadow-md shadow-slate-200/60">
          <h3 className="text-slate-800 font-bold mb-6">Depo Stok Dağılımı</h3>

          {warehouseSummary.length === 0 ? (
            <p className="text-sm text-slate-400 text-center py-8">Henüz depo stok hareketi yok.</p>
          ) : (
            <div className="space-y-4">
              {warehouseSummary.map(w => (
                <div key={w.code} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-bold text-slate-700 truncate mr-2">
                      {w.name}{' '}
                      <span className="text-xs font-medium text-slate-400">({w.code})</span>
                    </span>
                    <span className="font-bold text-blue-600 shrink-0">
                      {w.totalQty} Adet ({w.percent}%)
                    </span>
                  </div>
                  <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-blue-500 rounded-full transition-all duration-500"
                      style={{ width: `${w.percent}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ALT BÖLÜM: SON 5 SATIŞ + AÇIK ALACAKLAR & KRİTİK STOK */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Son Satışlar Tablosu */}
        <div className="bg-white p-6 rounded-2xl shadow-md shadow-slate-200/60 lg:col-span-2">
          <h3 className="text-slate-800 font-bold mb-6">Son 5 Satış Hareketi</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr>
                  <th className="text-xs font-semibold text-slate-400 uppercase tracking-wider border-b border-slate-100 pb-3">Tarih</th>
                  <th className="text-xs font-semibold text-slate-400 uppercase tracking-wider border-b border-slate-100 pb-3">Fiş No</th>
                  <th className="text-xs font-semibold text-slate-400 uppercase tracking-wider border-b border-slate-100 pb-3">Müşteri</th>
                  <th className="text-xs font-semibold text-slate-400 uppercase tracking-wider border-b border-slate-100 pb-3 text-right">Tutar</th>
                </tr>
              </thead>
              <tbody>
                {recentOrders.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-6 text-sm text-slate-400 text-center">
                      Henüz satış yapılmadı.
                    </td>
                  </tr>
                ) : (
                  recentOrders.map(order => (
                    <tr key={order.id} className="border-b border-slate-50 last:border-0 hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 text-sm text-slate-500">
                        {new Date(order.orderDate).toLocaleDateString('tr-TR')}
                      </td>
                      <td className="py-3.5 text-sm text-slate-700 font-bold">
                        {order.orderNumber || `SP-${order.id.substring(0, 8).toUpperCase()}`}
                      </td>
                      <td className="py-3.5 text-sm text-slate-600">
                        {order.currentAccount?.name || 'Bilinmiyor'}
                      </td>
                      <td className="py-3.5 text-sm font-bold text-emerald-600 text-right">
                        {order.totalAmount.toLocaleString('tr-TR')} ₺
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Sağ Sütun: Açık Alacaklar + Kritik Stok */}
        <div className="space-y-6">
          {/* Açık Bakiyeli Cariler */}
          <div className="bg-white p-6 rounded-2xl shadow-md shadow-slate-200/60">
            <h3 className="text-amber-600 font-bold mb-4">Açık Alacaklı Cariler</h3>
            {topDebtors.length === 0 ? (
              <p className="text-sm text-slate-400 text-center py-3">Açık borçlu müşteri bulunmuyor.</p>
            ) : (
              <div className="flex flex-col gap-3">
                {topDebtors.map(acc => (
                  <div
                    key={acc.id}
                    className="flex justify-between items-center p-3 bg-amber-50/60 rounded-xl border border-amber-100"
                  >
                    <span className="text-sm font-bold text-slate-700 truncate mr-2">{acc.name}</span>
                    <span className="text-sm font-bold text-amber-700 shrink-0">
                      {acc.balance.toLocaleString('tr-TR')} ₺
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Kritik Stok Uyarısı */}
          <div className="bg-white p-6 rounded-2xl shadow-md shadow-slate-200/60">
            <h3 className="text-rose-500 font-bold mb-4">Tükenmek Üzere Olanlar</h3>
            {lowStockProducts.length === 0 ? (
              <p className="text-sm text-slate-400 text-center py-3">Tüm ürünlerin stoğu yeterli seviyede.</p>
            ) : (
              <div className="flex flex-col gap-3">
                {lowStockProducts.map(product => (
                  <div
                    key={product.id}
                    className="flex justify-between items-center p-3 bg-slate-50 rounded-xl hover:bg-rose-50 transition-colors"
                  >
                    <div>
                      <div className="text-sm font-bold text-slate-800">{product.name}</div>
                      <div className="text-xs text-slate-500">Fiyat: {product.price} ₺</div>
                    </div>
                    <div className="bg-rose-100 text-rose-600 text-xs font-bold px-3 py-1.5 rounded-full">
                      {product.stockQuantity} Adet
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}