import { useState, useEffect } from 'react';
import axios from 'axios';

interface Product {
  id: string;
  name: string;
  stockQuantity: number;
}

interface Warehouse {
  id: string;
  code: string;
  name: string;
}

interface StockMovement {
  id: string;
  productId: string;
  productName: string;
  warehouseId: string;
  warehouseName: string;
  movementType: number;
  movementTypeName: string;
  quantity: number;
  referenceNo: string;
  description: string;
  movementDate: string;
}

const BASE_URL = 'http://localhost:5285/api';

export default function StockMovementsPage() {
  const [activeTab, setActiveTab] = useState<'movement' | 'transfer'>('movement');
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);

  // Filtreler
  const [filterWarehouseId, setFilterWarehouseId] = useState('');
  const [filterProductId, setFilterProductId] = useState('');

  // Giriş / Çıkış Formu
  const [productId, setProductId] = useState('');
  const [warehouseId, setWarehouseId] = useState('');
  const [movementType, setMovementType] = useState<number>(1);
  const [quantity, setQuantity] = useState('');
  const [referenceNo, setReferenceNo] = useState('');
  const [description, setDescription] = useState('');

  // Transfer Formu
  const [sourceWarehouseId, setSourceWarehouseId] = useState('');
  const [targetWarehouseId, setTargetWarehouseId] = useState('');

  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const getAuthHeaders = () => ({
    headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
  });

  const fetchMovements = (wId = filterWarehouseId, pId = filterProductId) => {
    const params = new URLSearchParams();
    if (wId) params.append('warehouseId', wId);
    if (pId) params.append('productId', pId);

    const query = params.toString() ? `?${params.toString()}` : '';
    axios.get<StockMovement[]>(`${BASE_URL}/StockMovements${query}`, getAuthHeaders())
      .then(res => setMovements(res.data))
      .catch(err => setError(err.response?.data?.message || 'Stok hareketleri alınamadı.'));
  };

  useEffect(() => {
    axios.get<Product[]>(`${BASE_URL}/Products`, getAuthHeaders())
      .then(res => setProducts(res.data))
      .catch(() => {});

    axios.get<Warehouse[]>(`${BASE_URL}/Warehouses`, getAuthHeaders())
      .then(res => setWarehouses(res.data))
      .catch(() => {});

    fetchMovements();
  }, []);

  const resetForm = () => {
    setQuantity('');
    setReferenceNo('');
    setDescription('');
  };

  const handleMovementSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    axios.post(
      `${BASE_URL}/StockMovements`,
      {
        productId,
        warehouseId,
        movementType: Number(movementType),
        quantity: Number(quantity),
        referenceNo,
        description
      },
      getAuthHeaders()
    )
      .then(() => {
        setSuccess('Stok hareketi başarıyla kaydedildi.');
        resetForm();
        fetchMovements();
      })
      .catch(err => {
        const msg = err.response?.data?.message || err.response?.data?.error || 'Stok hareketi kaydedilemedi.';
        setError(typeof msg === 'string' ? msg : 'İşlem başarısız oldu.');
      });
  };

  const handleTransferSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    axios.post(
      `${BASE_URL}/StockMovements/transfer`,
      {
        productId,
        sourceWarehouseId,
        targetWarehouseId,
        quantity: Number(quantity),
        referenceNo,
        description
      },
      getAuthHeaders()
    )
      .then(() => {
        setSuccess('Depolar arası stok transferi tamamlandı.');
        resetForm();
        fetchMovements();
      })
      .catch(err => {
        const msg = err.response?.data?.message || err.response?.data?.error || 'Transfer işlemi başarısız oldu.';
        setError(typeof msg === 'string' ? msg : 'Yetersiz stok veya geçersiz depo seçimi.');
      });
  };

  const isInbound = (type: number) => [1, 3, 5, 7].includes(type);

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-slate-800 tracking-tight">Stok Hareketleri</h2>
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

      {/* İŞLEM KARTI (SEKMELİ) */}
      <div className="bg-white p-6 rounded-2xl shadow-md shadow-slate-200/60">
        <div className="flex gap-2 border-b border-slate-100 pb-4 mb-6">
          <button
            type="button"
            onClick={() => { setActiveTab('movement'); setError(null); setSuccess(null); }}
            className={`px-5 py-2.5 rounded-xl text-sm font-bold transition-all cursor-pointer ${
              activeTab === 'movement'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Stok Giriş / Çıkış
          </button>
          <button
            type="button"
            onClick={() => { setActiveTab('transfer'); setError(null); setSuccess(null); }}
            className={`px-5 py-2.5 rounded-xl text-sm font-bold transition-all cursor-pointer ${
              activeTab === 'transfer'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Depolar Arası Transfer
          </button>
        </div>

        {activeTab === 'movement' ? (
          <form onSubmit={handleMovementSubmit} className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
            <div className="md:col-span-3">
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Ürün</label>
              <select
                required
                value={productId}
                onChange={e => setProductId(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none text-slate-700 font-medium"
              >
                <option value="">Ürün seçiniz</option>
                {products.map(p => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>

            <div className="md:col-span-3">
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Depo</label>
              <select
                required
                value={warehouseId}
                onChange={e => setWarehouseId(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none text-slate-700 font-medium"
              >
                <option value="">Depo seçiniz</option>
                {warehouses.map(w => (
                  <option key={w.id} value={w.id}>{w.code} - {w.name}</option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">İşlem Türü</label>
              <select
                value={movementType}
                onChange={e => setMovementType(Number(e.target.value))}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none text-slate-700 font-medium"
              >
                <option value={1}>Satın Alma Girişi (+)</option>
                <option value={2}>Satış Çıkışı (-)</option>
                <option value={5}>Sayım Fazlası (+)</option>
                <option value={6}>Fire / Sayım Eksiği (-)</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Miktar</label>
              <input
                required
                type="number"
                min="0.01"
                step="0.01"
                value={quantity}
                onChange={e => setQuantity(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none text-slate-700 font-medium"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Belge / Ref No</label>
              <input
                type="text"
                placeholder="IRS-2026-002"
                value={referenceNo}
                onChange={e => setReferenceNo(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none text-slate-700 font-medium"
              />
            </div>

            <div className="md:col-span-10">
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Açıklama</label>
              <input
                type="text"
                placeholder="Stok hareketi açıklaması"
                value={description}
                onChange={e => setDescription(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none text-slate-700 font-medium"
              />
            </div>

            <div className="md:col-span-2">
              <button
                type="submit"
                className="w-full px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl shadow-md shadow-blue-500/30 transition-all cursor-pointer"
              >
                Hareketi İşle
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleTransferSubmit} className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
            <div className="md:col-span-3">
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Ürün</label>
              <select
                required
                value={productId}
                onChange={e => setProductId(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none text-slate-700 font-medium"
              >
                <option value="">Ürün seçiniz</option>
                {products.map(p => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>

            <div className="md:col-span-3">
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Kaynak Depo (Çıkış)</label>
              <select
                required
                value={sourceWarehouseId}
                onChange={e => setSourceWarehouseId(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none text-slate-700 font-medium"
              >
                <option value="">Kaynak depo</option>
                {warehouses.map(w => (
                  <option key={w.id} value={w.id}>{w.code} - {w.name}</option>
                ))}
              </select>
            </div>

            <div className="md:col-span-3">
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Hedef Depo (Giriş)</label>
              <select
                required
                value={targetWarehouseId}
                onChange={e => setTargetWarehouseId(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none text-slate-700 font-medium"
              >
                <option value="">Hedef depo</option>
                {warehouses.map(w => (
                  <option key={w.id} value={w.id}>{w.code} - {w.name}</option>
                ))}
              </select>
            </div>

            <div className="md:col-span-3">
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Transfer Miktarı</label>
              <input
                required
                type="number"
                min="0.01"
                step="0.01"
                value={quantity}
                onChange={e => setQuantity(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none text-slate-700 font-medium"
              />
            </div>

            <div className="md:col-span-3">
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Transfer Ref No</label>
              <input
                type="text"
                placeholder="TRF-2026-002"
                value={referenceNo}
                onChange={e => setReferenceNo(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none text-slate-700 font-medium"
              />
            </div>

            <div className="md:col-span-7">
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Açıklama</label>
              <input
                type="text"
                placeholder="Sevkiyat açıklaması"
                value={description}
                onChange={e => setDescription(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none text-slate-700 font-medium"
              />
            </div>

            <div className="md:col-span-2">
              <button
                type="submit"
                className="w-full px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl shadow-md shadow-blue-500/30 transition-all cursor-pointer"
              >
                Transfer Et
              </button>
            </div>
          </form>
        )}
      </div>

      {/* HAREKET DEFTERİ TABLOSU */}
      <div className="bg-white p-6 rounded-2xl shadow-md shadow-slate-200/60">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <h3 className="text-lg font-bold text-slate-700">Stok Hareket Geçmişi</h3>

          <div className="flex flex-wrap gap-3">
            <select
              value={filterWarehouseId}
              onChange={e => {
                setFilterWarehouseId(e.target.value);
                fetchMovements(e.target.value, filterProductId);
              }}
              className="px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium text-slate-700 outline-none"
            >
              <option value="">Tüm Depolar</option>
              {warehouses.map(w => (
                <option key={w.id} value={w.id}>{w.name}</option>
              ))}
            </select>

            <select
              value={filterProductId}
              onChange={e => {
                setFilterProductId(e.target.value);
                fetchMovements(filterWarehouseId, e.target.value);
              }}
              className="px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium text-slate-700 outline-none"
            >
              <option value="">Tüm Ürünler</option>
              {products.map(p => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 text-xs font-bold text-slate-400 uppercase tracking-wider">
                <th className="py-3 px-4">Tarih</th>
                <th className="py-3 px-4">Ref No</th>
                <th className="py-3 px-4">Ürün</th>
                <th className="py-3 px-4">Depo</th>
                <th className="py-3 px-4">Hareket Türü</th>
                <th className="py-3 px-4 text-right">Miktar</th>
                <th className="py-3 px-4">Açıklama</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {movements.map(m => (
                <tr key={m.id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="py-3.5 px-4 text-slate-500 whitespace-nowrap">
                    {new Date(m.movementDate).toLocaleString('tr-TR')}
                  </td>
                  <td className="py-3.5 px-4 font-mono text-xs font-semibold text-slate-600">
                    {m.referenceNo || '-'}
                  </td>
                  <td className="py-3.5 px-4 font-bold text-slate-800">{m.productName}</td>
                  <td className="py-3.5 px-4 text-slate-600 font-medium">{m.warehouseName}</td>
                  <td className="py-3.5 px-4">
                    <span
                      className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                        isInbound(m.movementType)
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-rose-100 text-rose-700'
                      }`}
                    >
                      {m.movementTypeName}
                    </span>
                  </td>
                  <td
                    className={`py-3.5 px-4 text-right font-bold ${
                      isInbound(m.movementType) ? 'text-emerald-600' : 'text-rose-600'
                    }`}
                  >
                    {isInbound(m.movementType) ? `+${m.quantity}` : `-${m.quantity}`}
                  </td>
                  <td className="py-3.5 px-4 text-slate-500">{m.description || '-'}</td>
                </tr>
              ))}

              {movements.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-400 font-medium">
                    Kayıtlı stok hareketi bulunamadı.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}