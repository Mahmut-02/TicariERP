import { useState, useEffect } from 'react';
import axios from 'axios';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

interface CurrentAccount {
  id: string;
  name: string;
}

interface Warehouse {
  id: string;
  code: string;
  name: string;
}

interface Product {
  id: string;
  name: string;
  price: number;
}

interface PurchaseDetail {
  id: string;
  productId: string;
  quantity: number;
  unitPrice: number;
  product?: Product;
}

interface Purchase {
  id: string;
  purchaseNumber: string;
  supplierInvoiceNo?: string;
  purchaseDate: string;
  currentAccountId: string;
  warehouseId: string;
  totalAmount: number;
  description?: string;
  currentAccount?: CurrentAccount;
  warehouse?: Warehouse;
  purchaseDetails: PurchaseDetail[];
}

interface CartItem {
  productId: string;
  productName: string;
  quantity: number;
  unitPrice: number;
}

const API_BASE = 'http://localhost:5285/api';

const trToAscii = (text: string) =>
  text
    .replace(/ğ/g, 'g').replace(/Ğ/g, 'G')
    .replace(/ü/g, 'u').replace(/Ü/g, 'U')
    .replace(/ş/g, 's').replace(/Ş/g, 'S')
    .replace(/ı/g, 'i').replace(/İ/g, 'I')
    .replace(/ö/g, 'o').replace(/Ö/g, 'O')
    .replace(/ç/g, 'c').replace(/Ç/g, 'C');

export default function PurchasesPage() {
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [accounts, setAccounts] = useState<CurrentAccount[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [products, setProducts] = useState<Product[]>([]);

  // Fatura Üst Bilgileri
  const [currentAccountId, setCurrentAccountId] = useState('');
  const [warehouseId, setWarehouseId] = useState('');
  const [supplierInvoiceNo, setSupplierInvoiceNo] = useState('');
  const [description, setDescription] = useState('');

  // Kalem Ekleme Alanları
  const [selectedProductId, setSelectedProductId] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [unitPrice, setUnitPrice] = useState('');
  const [cart, setCart] = useState<CartItem[]>([]);

  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const getAuthHeaders = () => ({
    headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
  });

  const fetchAllData = () => {
    const headers = getAuthHeaders();

    axios.get<Purchase[]>(`${API_BASE}/Purchases`, headers)
      .then(res => setPurchases(Array.isArray(res.data) ? res.data : []))
      .catch(err => console.error('Satın almalar alınamadı:', err));

    axios.get<CurrentAccount[]>(`${API_BASE}/CurrentAccounts`, headers)
      .then(res => setAccounts(Array.isArray(res.data) ? res.data : []))
      .catch(err => console.error('Cariler alınamadı:', err));

    axios.get<Warehouse[]>(`${API_BASE}/Warehouses`, headers)
      .then(res => setWarehouses(Array.isArray(res.data) ? res.data : []))
      .catch(err => console.error('Depolar alınamadı:', err));

    axios.get<Product[]>(`${API_BASE}/Products`, headers)
      .then(res => setProducts(Array.isArray(res.data) ? res.data : []))
      .catch(err => console.error('Ürünler alınamadı:', err));
  };

  useEffect(() => {
    fetchAllData();
  }, []);

  const handleProductSelect = (prodId: string) => {
    setSelectedProductId(prodId);
    const found = products.find(p => p.id === prodId);
    if (found) {
      setUnitPrice(found.price.toString());
    } else {
      setUnitPrice('');
    }
  };

  const handleAddToCart = () => {
    setError(null);
    if (!selectedProductId) {
      setError('Lütfen bir ürün seçin.');
      return;
    }

    const qty = Number(quantity);
    const price = Number(unitPrice);

    if (qty <= 0) {
      setError('Miktar 0’dan büyük olmalıdır.');
      return;
    }

    if (isNaN(price) || price < 0) {
      setError('Geçerli bir alış birim fiyatı girin.');
      return;
    }

    const product = products.find(p => p.id === selectedProductId);
    if (!product) return;

    setCart(prev => {
      const existing = prev.find(item => item.productId === product.id);
      if (existing) {
        return prev.map(item =>
          item.productId === product.id
            ? { ...item, quantity: item.quantity + qty, unitPrice: price }
            : item
        );
      }
      return [
        ...prev,
        {
          productId: product.id,
          productName: product.name,
          quantity: qty,
          unitPrice: price
        }
      ];
    });

    setSelectedProductId('');
    setQuantity('1');
    setUnitPrice('');
  };

  const handleRemoveFromCart = (productId: string) => {
    setCart(prev => prev.filter(item => item.productId !== productId));
  };

  const cartTotal = cart.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
  const totalPurchasesAmount = purchases.reduce((sum, p) => sum + p.totalAmount, 0);

  const handleCreatePurchase = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!currentAccountId) {
      setError('Lütfen tedarikçi cari seçin.');
      return;
    }

    if (!warehouseId) {
      setError('Lütfen mal kabul deposu seçin.');
      return;
    }

    if (cart.length === 0) {
      setError('Faturaya en az bir ürün kalemi eklemelisiniz.');
      return;
    }

    setSubmitting(true);
    axios.post(
      `${API_BASE}/Purchases`,
      {
        currentAccountId,
        warehouseId,
        supplierInvoiceNo: supplierInvoiceNo.trim() || null,
        description: description.trim() || null,
        details: cart.map(item => ({
          productId: item.productId,
          quantity: item.quantity,
          unitPrice: item.unitPrice
        }))
      },
      getAuthHeaders()
    )
      .then(res => {
        setSuccess(res.data?.message || 'Satın alma faturası kaydedildi.');
        setCurrentAccountId('');
        setWarehouseId('');
        setSupplierInvoiceNo('');
        setDescription('');
        setCart([]);
        fetchAllData();
      })
      .catch(err => {
        setError(err.response?.data?.message || err.message || 'Satın alma kaydedilemedi.');
      })
      .finally(() => setSubmitting(false));
  };

  const handleDeletePurchase = (id: string, purchaseNumber: string) => {
    if (!window.confirm(`${purchaseNumber} numaralı satın alma faturasını iptal etmek istiyor musunuz? Stok girişi ve tedarikçi alacağı geri alınacaktır.`)) {
      return;
    }

    setError(null);
    setSuccess(null);

    axios.delete(`${API_BASE}/Purchases/${id}`, getAuthHeaders())
      .then(res => {
        setSuccess(res.data?.message || 'Satın alma faturası iptal edildi.');
        fetchAllData();
      })
      .catch(err => {
        setError(err.response?.data?.message || err.message || 'İptal işlemi başarısız.');
      });
  };

  const generatePurchasePdf = (purchase: Purchase) => {
  const doc = new jsPDF();
  const dateStr = new Date(purchase.purchaseDate).toLocaleString('tr-TR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });

  doc.setFontSize(18);
  doc.setTextColor(15, 23, 42);
  doc.text('TICARI ERP', 14, 20);

  doc.setFontSize(14);
  doc.setTextColor(79, 70, 229);
  doc.text('SATIN ALMA / MAL KABUL FISI', 14, 31);

  doc.setFontSize(10);
  doc.setTextColor(51, 65, 85);
  doc.text(`Belge No: ${purchase.purchaseNumber}`, 14, 42);
  doc.text(`Tarih: ${dateStr}`, 14, 48);
  doc.text(`Tedarikci: ${trToAscii(purchase.currentAccount?.name || '-')}`, 14, 54);
  doc.text(
    `Mal Kabul Deposu: ${trToAscii(purchase.warehouse?.name || '-')}${purchase.warehouse?.code ? ` (${purchase.warehouse.code})` : ''}`,
    14,
    60
  );

  let nextY = 66;
  if (purchase.supplierInvoiceNo) {
    doc.text(`Tedarikci Fatura No: ${trToAscii(purchase.supplierInvoiceNo)}`, 14, nextY);
    nextY += 6;
  }
  if (purchase.description) {
    doc.text(`Aciklama: ${trToAscii(purchase.description)}`, 14, nextY);
    nextY += 6;
  }

  const rows = (purchase.purchaseDetails || []).map((d, index) => [
    String(index + 1),
    trToAscii(d.product?.name || 'Urun'),
    String(d.quantity),
    `${d.unitPrice.toLocaleString('tr-TR')} TL`,
    `${(d.quantity * d.unitPrice).toLocaleString('tr-TR')} TL`
  ]);

  autoTable(doc, {
    startY: nextY + 4,
    head: [['#', 'Urun Adi', 'Miktar', 'Alis Birim Fiyati', 'Satir Toplami']],
    body: rows.length > 0 ? rows : [['-', 'Kalem bulunmuyor', '-', '-', '-']],
    theme: 'grid',
    styles: { fontSize: 9 },
    headStyles: { fillColor: [79, 70, 229] },
    columnStyles: {
      0: { halign: 'center', cellWidth: 12 },
      2: { halign: 'right' },
      3: { halign: 'right' },
      4: { halign: 'right', fontStyle: 'bold' }
    }
  });

  const finalY = (doc as any).lastAutoTable.finalY || nextY + 20;
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(
    `GENEL TOPLAM: ${purchase.totalAmount.toLocaleString('tr-TR')} TL`,
    196,
    finalY + 12,
    { align: 'right' }
  );

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  doc.text('Teslim Eden (Tedarikci)', 24, finalY + 34);
  doc.text('Teslim Alan (Depo Sorumlusu)', 135, finalY + 34);
  doc.line(18, finalY + 46, 72, finalY + 46);
  doc.line(130, finalY + 46, 190, finalY + 46);

  doc.save(`SatinAlma_${purchase.purchaseNumber}.pdf`);
};

  return (
    <div className="space-y-8 animate-fade-in">
      {/* BAŞLIK VE ÖZET */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h2 className="text-2xl font-bold text-slate-800 tracking-tight">Satın Alma / Mal Kabul</h2>
        <div className="bg-white px-5 py-2.5 rounded-xl shadow-sm border border-slate-100 flex items-center gap-3">
          <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Toplam Alım</span>
          <span className="text-lg font-bold text-indigo-600">
            {totalPurchasesAmount.toLocaleString('tr-TR')} ₺
          </span>
        </div>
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

      {/* YENİ SATIN ALMA FORMU */}
      <form onSubmit={handleCreatePurchase} className="bg-white p-6 rounded-2xl shadow-md shadow-slate-200/60 space-y-6">
        <h3 className="text-lg font-bold text-slate-700">📥 Yeni Tedarikçi Giriş Faturası</h3>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
              Tedarikçi (Cari)
            </label>
            <select
              required
              value={currentAccountId}
              onChange={e => setCurrentAccountId(e.target.value)}
              className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none text-slate-700 font-medium"
            >
              <option value="">Tedarikçi Seçin...</option>
              {accounts.map(acc => (
                <option key={acc.id} value={acc.id}>{acc.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
              Mal Kabul Deposu
            </label>
            <select
              required
              value={warehouseId}
              onChange={e => setWarehouseId(e.target.value)}
              className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none text-slate-700 font-medium"
            >
              <option value="">Depo Seçin...</option>
              {warehouses.map(wh => (
                <option key={wh.id} value={wh.id}>{wh.name} ({wh.code})</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
              Tedarikçi Fatura No (Opsiyonel)
            </label>
            <input
              type="text"
              placeholder="Örn: FAT-2026-0041"
              value={supplierInvoiceNo}
              onChange={e => setSupplierInvoiceNo(e.target.value)}
              className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none text-slate-700 font-medium"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
              Açıklama (Opsiyonel)
            </label>
            <input
              type="text"
              placeholder="Örn: Haftalık mal alımı"
              value={description}
              onChange={e => setDescription(e.target.value)}
              className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none text-slate-700 font-medium"
            />
          </div>
        </div>

        {/* KALEM EKLEME SATIRI */}
        <div className="p-4 bg-slate-50 rounded-xl border border-slate-200/70 space-y-4">
          <div className="text-xs font-bold text-slate-500 uppercase tracking-wider">Fatura Kalemi Ekle</div>
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            <div className="md:col-span-5">
              <label className="block text-xs font-semibold text-slate-500 mb-1">Ürün</label>
              <select
                value={selectedProductId}
                onChange={e => handleProductSelect(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none text-slate-700 font-medium"
              >
                <option value="">Ürün Seçin...</option>
                {products.map(p => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-500 mb-1">Miktar</label>
              <input
                type="number"
                min="1"
                value={quantity}
                onChange={e => setQuantity(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none text-slate-700 font-bold"
              />
            </div>

            <div className="md:col-span-3">
              <label className="block text-xs font-semibold text-slate-500 mb-1">Alış Birim Fiyatı (₺)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                placeholder="0.00"
                value={unitPrice}
                onChange={e => setUnitPrice(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none text-slate-700 font-bold"
              />
            </div>

            <div className="md:col-span-2">
              <button
                type="button"
                onClick={handleAddToCart}
                className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold rounded-xl transition-colors cursor-pointer"
              >
                + Kalem Ekle
              </button>
            </div>
          </div>

          {/* SEPET TABLOSU */}
          {cart.length > 0 && (
            <div className="overflow-x-auto bg-white rounded-xl border border-slate-200">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-bold text-slate-400 uppercase">
                    <th className="py-2.5 px-4">Ürün</th>
                    <th className="py-2.5 px-4 text-right">Miktar</th>
                    <th className="py-2.5 px-4 text-right">Alış Fiyatı</th>
                    <th className="py-2.5 px-4 text-right">Satır Toplamı</th>
                    <th className="py-2.5 px-4 text-right">İşlem</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {cart.map(item => (
                    <tr key={item.productId}>
                      <td className="py-2.5 px-4 font-semibold text-slate-700">{item.productName}</td>
                      <td className="py-2.5 px-4 text-right font-medium text-slate-600">{item.quantity}</td>
                      <td className="py-2.5 px-4 text-right font-medium text-slate-600">
                        {item.unitPrice.toLocaleString('tr-TR')} ₺
                      </td>
                      <td className="py-2.5 px-4 text-right font-bold text-slate-800">
                        {(item.quantity * item.unitPrice).toLocaleString('tr-TR')} ₺
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleRemoveFromCart(item.productId)}
                          className="text-rose-500 hover:text-rose-700 font-bold text-xs cursor-pointer"
                        >
                          Kaldır
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* KAYDET ÇUBUĞU */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2 border-t border-slate-100">
          <div className="text-sm text-slate-500 font-medium">
            Fatura Genel Toplamı:{' '}
            <span className="text-xl font-bold text-slate-800 ml-1">
              {cartTotal.toLocaleString('tr-TR')} ₺
            </span>
          </div>
          <button
            type="submit"
            disabled={submitting || cart.length === 0}
            className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold rounded-xl shadow-md shadow-blue-500/30 transition-all cursor-pointer"
          >
            {submitting ? 'Kaydediliyor...' : 'Faturayı Kaydet ve Stoğa Al'}
          </button>
        </div>
      </form>

      {/* GEÇMİŞ SATIN ALMA FATURALARI */}
      <div className="bg-white p-6 rounded-2xl shadow-md shadow-slate-200/60">
        <h3 className="text-lg font-bold text-slate-700 mb-4">Kayıtlı Satın Alma Faturaları</h3>

        {purchases.length === 0 ? (
          <div className="py-10 text-center text-slate-400 font-medium">
            Henüz kayıtlı satın alma faturası bulunmuyor.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-bold text-slate-400 uppercase tracking-wider">
                  <th className="py-3 px-3">Belge No / Tarih</th>
                  <th className="py-3 px-3">Tedarikçi</th>
                  <th className="py-3 px-3">Depo</th>
                  <th className="py-3 px-3">Kalemler</th>
                  <th className="py-3 px-3 text-right">Toplam Tutar</th>
                  <th className="py-3 px-3 text-right">İşlem</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {purchases.map(p => (
                  <tr key={p.id} className="hover:bg-slate-50/80 transition-colors align-top">
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <div className="font-bold text-slate-800 font-mono">{p.purchaseNumber}</div>
                      {p.supplierInvoiceNo && (
                        <div className="text-xs text-indigo-600 font-semibold">Fat: {p.supplierInvoiceNo}</div>
                      )}
                      <div className="text-xs text-slate-400 mt-0.5">
                        {new Date(p.purchaseDate).toLocaleString('tr-TR', {
                          day: '2-digit',
                          month: '2-digit',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </div>
                    </td>
                    <td className="py-3.5 px-3 font-semibold text-slate-700">
                      {p.currentAccount?.name || '-'}
                      {p.description && (
                        <div className="text-xs text-slate-400 font-normal mt-0.5">{p.description}</div>
                      )}
                    </td>
                    <td className="py-3.5 px-3">
                      <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-700">
                        {p.warehouse?.name || '-'}
                      </span>
                    </td>
                    <td className="py-3.5 px-3 text-xs text-slate-600 space-y-1">
                      {p.purchaseDetails?.map(d => (
                        <div key={d.id}>
                          <span className="font-semibold text-slate-700">{d.product?.name || 'Ürün'}</span>
                          {' × '}
                          {d.quantity} ({d.unitPrice.toLocaleString('tr-TR')} ₺)
                        </div>
                      ))}
                    </td>
                    <td className="py-3.5 px-3 text-right font-bold text-slate-800 whitespace-nowrap">
                      {p.totalAmount.toLocaleString('tr-TR')} ₺
                    </td>
                    <td className="py-3.5 px-3 text-right whitespace-nowrap">
  <div className="inline-flex items-center gap-2">
    <button
      type="button"
      onClick={() => generatePurchasePdf(p)}
      className="px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-600 text-xs font-bold rounded-lg transition-colors cursor-pointer"
    >
      📄 PDF
    </button>
    <button
      onClick={() => handleDeletePurchase(p.id, p.purchaseNumber)}
      className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs font-bold rounded-lg transition-colors cursor-pointer"
    >
      İptal Et
    </button>
  </div>
</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}