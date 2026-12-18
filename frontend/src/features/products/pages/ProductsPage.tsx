import { useState, useEffect } from 'react';
import axios from 'axios';

interface Product {
  id: string;
  name: string;
  barcode?: string;
  unit?: string;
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
const UNIT_OPTIONS = ['Adet', 'Koli', 'Paket', 'Kg', 'Litre', 'Metre', 'Takım'];

export default function ProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [balances, setBalances] = useState<WarehouseStockBalance[]>([]);
  const [name, setName] = useState('');
  const [barcode, setBarcode] = useState('');
  const [unit, setUnit] = useState('Adet');
  const [price, setPrice] = useState('');
  const [stockQuantity, setStockQuantity] = useState('');
  const [search, setSearch] = useState('');
  const [editId, setEditId] = useState<string | null>(null);

  const getAuthHeaders = () => ({
    headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
  });

  const fetchData = () => {
    axios.get<Product[]>(`${API_BASE}/Products`, getAuthHeaders())
      .then(res => setProducts(res.data))
      .catch(err => console.error('Ürünler alınamadı:', err));

    axios.get<WarehouseStockBalance[]>(`${API_BASE}/StockMovements/balances`, getAuthHeaders())
      .then(res => setBalances(res.data))
      .catch(err => console.error('Depo bakiyeleri alınamadı:', err));
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      name,
      barcode: barcode.trim() || null,
      unit: unit || 'Adet',
      price: Number(price),
      stockQuantity: Number(stockQuantity)
    };

    if (editId) {
      axios.put(`${API_BASE}/Products/${editId}`, { id: editId, ...payload }, getAuthHeaders())
        .then(() => {
          fetchData();
          resetForm();
        });
    } else {
      axios.post(`${API_BASE}/Products`, payload, getAuthHeaders())
        .then(() => {
          fetchData();
          resetForm();
        });
    }
  };

  const handleEdit = (p: Product) => {
    setEditId(p.id);
    setName(p.name);
    setBarcode(p.barcode || '');
    setUnit(p.unit || 'Adet');
    setPrice(p.price.toString());
    setStockQuantity(p.stockQuantity.toString());
  };

  const handleDelete = (id: string) => {
    if (window.confirm('Bu ürünü silmek istediğinize emin misiniz?')) {
      axios.delete(`${API_BASE}/Products/${id}`, getAuthHeaders())
        .then(() => fetchData());
    }
  };

  const resetForm = () => {
    setName('');
    setBarcode('');
    setUnit('Adet');
    setPrice('');
    setStockQuantity('');
    setEditId(null);
  };

  const filteredProducts = products.filter(p => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      p.name.toLowerCase().includes(q) ||
      (p.barcode && p.barcode.toLowerCase().includes(q))
    );
  });

  return (
    <div className="space-y-8 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h2 className="text-2xl font-bold text-slate-800 tracking-tight">Ürün Yönetimi</h2>
        <input
          type="text"
          placeholder="🔍 Ürün adı veya barkod ile ara..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="w-full sm:w-72 px-4 py-2.5 bg-white border border-slate-200 rounded-xl shadow-sm focus:ring-2 focus:ring-blue-500 outline-none text-sm text-slate-700 font-medium"
        />
      </div>

      {/* FORM BÖLÜMÜ */}
      <div className="bg-white p-6 rounded-2xl shadow-md shadow-slate-200/60 hover:shadow-lg transition-all duration-300">
        <h3 className="text-lg font-bold text-slate-700 mb-4">
          {editId ? 'Ürünü Güncelle' : 'Yeni Ürün Ekle'}
        </h3>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
          <div className="md:col-span-3">
            <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Ürün Adı</label>
            <input
              required
              type="text"
              value={name}
              onChange={e => setName(e.target.value)}
              className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all text-slate-700 font-medium"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Barkod</label>
            <input
              type="text"
              placeholder="869..."
              value={barcode}
              onChange={e => setBarcode(e.target.value)}
              className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all text-slate-700 font-mono text-sm"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Birim</label>
            <select
              value={unit}
              onChange={e => setUnit(e.target.value)}
              className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none transition-all text-slate-700 font-medium cursor-pointer"
            >
              {UNIT_OPTIONS.map(u => (
                <option key={u} value={u}>{u}</option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Birim Fiyat (₺)</label>
            <input
              required
              type="number"
              step="0.01"
              value={price}
              onChange={e => setPrice(e.target.value)}
              className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all text-slate-700 font-medium"
            />
          </div>

          <div className="md:col-span-1">
            <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Stok</label>
            <input
              required
              type="number"
              value={stockQuantity}
              onChange={e => setStockQuantity(e.target.value)}
              className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all text-slate-700 font-medium"
            />
          </div>

          <div className="md:col-span-2 flex gap-2">
            <button
              type="submit"
              className="flex-1 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl shadow-md shadow-blue-500/30 hover:shadow-lg hover:shadow-blue-500/50 hover:-translate-y-0.5 transition-all duration-300 cursor-pointer"
            >
              {editId ? 'Güncelle' : 'Kaydet'}
            </button>

            {editId && (
              <button
                type="button"
                onClick={resetForm}
                className="px-3 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold rounded-xl transition-all duration-300 cursor-pointer"
              >
                İptal
              </button>
            )}
          </div>
        </form>
      </div>

      {/* ÜRÜNLER LİSTESİ */}
      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-6">
        {filteredProducts.map(product => {
          const productBalances = balances.filter(b => b.productId === product.id);
          const unitLabel = product.unit || 'Adet';

          return (
            <div
              key={product.id}
              className="bg-white p-6 rounded-2xl shadow-md shadow-slate-200/60 hover:shadow-2xl hover:shadow-slate-300/60 hover:-translate-y-2 transition-all duration-300 ease-out flex flex-col justify-between group"
            >
              <div>
                <div className="flex justify-between items-start gap-2 mb-2">
                  <h4 className="text-lg font-bold text-slate-800 group-hover:text-blue-600 transition-colors">
                    {product.name}
                  </h4>
                  <span
                    className={`px-2.5 py-1 rounded-full text-xs font-bold shrink-0 ${
                      product.stockQuantity < 10
                        ? 'bg-rose-100 text-rose-600'
                        : 'bg-emerald-100 text-emerald-600'
                    }`}
                  >
                    {product.stockQuantity} {unitLabel}
                  </span>
                </div>

                {product.barcode && (
                  <div className="text-xs font-mono text-slate-400 mb-3">
                    Barkod: <span className="text-slate-600 font-semibold">{product.barcode}</span>
                  </div>
                )}

                <div className="text-2xl font-bold text-slate-700 mb-4">
                  {product.price.toLocaleString('tr-TR')} ₺
                  <span className="text-xs font-semibold text-slate-400 ml-1">/ {unitLabel}</span>
                </div>

                {/* DEPO BAZLI STOK DAĞILIMI */}
                <div className="mb-5 pt-3 border-t border-slate-100">
                  <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                    Depo Dağılımı
                  </p>
                  {productBalances.length > 0 ? (
                    <div className="space-y-1.5">
                      {productBalances.map(b => (
                        <div
                          key={b.warehouseId}
                          className="flex items-center justify-between text-xs bg-slate-50 px-2.5 py-1.5 rounded-lg"
                        >
                          <span className="font-medium text-slate-600 truncate mr-2">
                            {b.warehouseName}
                          </span>
                          <span className="font-bold text-blue-600 shrink-0">
                            {b.quantity} {unitLabel}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400">Depo hareketi yok</p>
                  )}
                </div>
              </div>

              <div className="flex gap-2 border-t border-slate-100 pt-4 mt-auto">
                <button
                  onClick={() => handleEdit(product)}
                  className="flex-1 py-2 bg-slate-50 hover:bg-blue-50 text-slate-600 hover:text-blue-600 text-sm font-bold rounded-lg transition-colors cursor-pointer"
                >
                  Düzenle
                </button>
                <button
                  onClick={() => handleDelete(product.id)}
                  className="flex-1 py-2 bg-slate-50 hover:bg-rose-50 text-slate-600 hover:text-rose-600 text-sm font-bold rounded-lg transition-colors cursor-pointer"
                >
                  Sil
                </button>
              </div>
            </div>
          );
        })}

        {filteredProducts.length === 0 && (
          <div className="col-span-full py-10 text-center text-slate-400 font-medium">
            Aramanızla eşleşen ürün bulunamadı.
          </div>
        )}
      </div>
    </div>
  );
}