import { useState, useEffect } from 'react';
import axios from 'axios';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

const trToAscii = (text: string) =>
  text
    .replace(/ğ/g, 'g').replace(/Ğ/g, 'G')
    .replace(/ü/g, 'u').replace(/Ü/g, 'U')
    .replace(/ş/g, 's').replace(/Ş/g, 'S')
    .replace(/ı/g, 'i').replace(/İ/g, 'I')
    .replace(/ö/g, 'o').replace(/Ö/g, 'O')
    .replace(/ç/g, 'c').replace(/Ç/g, 'C');

interface CurrentAccount {
  id: string;
  code?: string;
  name: string;
  type?: string;
  taxOffice?: string;
  taxNumber?: string;
  address?: string;
  balance: number;
  paymentTermDays?: number;
}

interface AccountTransaction {
  id: string;
  currentAccountId: string;
  transactionDate: string;
  transactionType: string;
  debit: number;
  credit: number;
  balanceAfter: number;
  referenceNo?: string;
  description: string;
}

const API_BASE = 'http://localhost:5285/api';

const TRANSACTION_BADGES: Record<string, { label: string; cls: string }> = {
  Satis: { label: 'Satış', cls: 'bg-amber-100 text-amber-700' },
  Borclandirma: { label: 'Borçlandırma', cls: 'bg-orange-100 text-orange-700' },
  Tahsilat: { label: 'Tahsilat', cls: 'bg-emerald-100 text-emerald-700' },
  Iptal: { label: 'Sipariş İptali', cls: 'bg-blue-100 text-blue-700' },
  Alis: { label: 'Alış Faturası', cls: 'bg-indigo-100 text-indigo-700' },
AlisIptal: { label: 'Alış İptali', cls: 'bg-rose-100 text-rose-700' }
};

export default function CurrentAccountsPage() {
  const [accounts, setAccounts] = useState<CurrentAccount[]>([]);
  const [name, setName] = useState('');
  const [taxNumber, setTaxNumber] = useState('');
  const [address, setAddress] = useState('');
  const [type, setType] = useState<'Müşteri' | 'Tedarikçi' | 'Her İkisi'>('Müşteri');
const [paymentTermDays, setPaymentTermDays] = useState('0');
const [typeFilter, setTypeFilter] = useState<'Tümü' | 'Müşteri' | 'Tedarikçi' | 'Her İkisi'>('Tümü');
  const [editId, setEditId] = useState<string | null>(null);

  // Tahsilat / Borçlandırma Modal State
  const [paymentAccount, setPaymentAccount] = useState<CurrentAccount | null>(null);
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentDescription, setPaymentDescription] = useState('');
  const [transactionType, setTransactionType] = useState<'Tahsilat' | 'Borclandirma'>('Tahsilat');

  // Cari Ekstre Modal State
  const [statementAccount, setStatementAccount] = useState<CurrentAccount | null>(null);
  const [transactions, setTransactions] = useState<AccountTransaction[]>([]);
  const [loadingTransactions, setLoadingTransactions] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const getAuthHeaders = () => ({
    headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
  });

  const fetchAccounts = () => {
    axios.get<CurrentAccount[]>(`${API_BASE}/CurrentAccounts`, getAuthHeaders())
      .then(res => setAccounts(res.data))
      .catch(err => console.error('Cari hesaplar alınamadı:', err));
  };

  useEffect(() => {
    fetchAccounts();
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    const payload = {
  name,
  taxNumber,
  address,
  type,
  paymentTermDays: Number(paymentTermDays) || 0
};

    if (editId) {
      axios.put(`${API_BASE}/CurrentAccounts/${editId}`, payload, getAuthHeaders())
        .then(() => {
          setSuccess('Cari hesap güncellendi.');
          fetchAccounts();
          resetForm();
        })
        .catch(err => setError(err.response?.data?.message || err.message || 'Güncelleme başarısız.'));
    } else {
      axios.post(`${API_BASE}/CurrentAccounts`, payload, getAuthHeaders())
        .then(() => {
          setSuccess('Yeni cari hesap eklendi.');
          fetchAccounts();
          resetForm();
        })
        .catch(err => setError(err.response?.data?.message || err.message || 'Kayıt başarısız.'));
    }
  };

  const handleEdit = (acc: CurrentAccount) => {
    setEditId(acc.id);
    setName(acc.name);
    setTaxNumber(acc.taxNumber || '');
    setAddress(acc.address || '');
    setType((acc.type as 'Müşteri' | 'Tedarikçi' | 'Her İkisi') || 'Müşteri');
setPaymentTermDays(String(acc.paymentTermDays ?? 0));
  };

  const handleDelete = (id: string) => {
    if (window.confirm('Bu cari hesabı silmek istediğinize emin misiniz? (Bağlı siparişler varsa hata verebilir)')) {
      setError(null);
      setSuccess(null);

      axios.delete(`${API_BASE}/CurrentAccounts/${id}`, getAuthHeaders())
        .then(() => {
          setSuccess('Cari hesap silindi.');
          fetchAccounts();
        })
        .catch(err => setError(err.response?.data?.message || err.message || 'Silme başarısız.'));
    }
  };

  const openPaymentModal = (acc: CurrentAccount) => {
    setError(null);
    setSuccess(null);
    setPaymentAccount(acc);
    setPaymentAmount(acc.balance > 0 ? acc.balance.toString() : '');
    setPaymentDescription('');
    setTransactionType('Tahsilat');
  };

  const openStatementModal = (acc: CurrentAccount) => {
    setError(null);
    setStatementAccount(acc);
    setTransactions([]);
    setLoadingTransactions(true);

    axios.get<AccountTransaction[]>(`${API_BASE}/CurrentAccounts/${acc.id}/transactions`, getAuthHeaders())
      .then(res => setTransactions(Array.isArray(res.data) ? res.data : []))
      .catch(err => {
        console.error('Ekstre alınamadı:', err);
        setError('Cari hareket geçmişi yüklenemedi.');
      })
      .finally(() => setLoadingTransactions(false));
  };

  const handlePaymentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentAccount) return;

    setError(null);
    setSuccess(null);

    const amount = Number(paymentAmount);
    if (amount <= 0) {
      setError('Tutar 0’dan büyük olmalıdır.');
      return;
    }

    axios.post(
      `${API_BASE}/CurrentAccounts/${paymentAccount.id}/payment`,
      {
        amount,
        transactionType,
        description: paymentDescription.trim() || undefined
      },
      getAuthHeaders()
    )
      .then(res => {
        setSuccess(
          res.data?.message ||
          `${paymentAccount.name} için ${amount.toLocaleString('tr-TR')} ₺ ${transactionType === 'Tahsilat' ? 'tahsilat' : 'borçlandırma'} işlendi.`
        );
        setPaymentAccount(null);
        setPaymentAmount('');
        setPaymentDescription('');
        fetchAccounts();
      })
      .catch(err => setError(err.response?.data?.message || err.message || 'İşlem başarısız.'));
  };

  const resetForm = () => {
    setName('');
    setTaxNumber('');
    setAddress('');
    setEditId(null);
    setType('Müşteri');
setPaymentTermDays('0');
  };

  const totalReceivable = accounts.reduce((sum, acc) => sum + (acc.balance > 0 ? acc.balance : 0), 0);
  const formatBalanceTag = (amount: number) => {
  const formatted = `${Math.abs(amount).toLocaleString('tr-TR')} ₺`;
  if (amount > 0) return `${formatted} (B)`;
  if (amount < 0) return `${formatted} (A)`;
  return formatted;
};

const rawOpeningBalance = statementAccount
  ? transactions.length > 0
    ? transactions[0].balanceAfter - transactions[0].debit + transactions[0].credit
    : (statementAccount.balance ?? 0)
  : 0;

const openingBalance = Math.abs(rawOpeningBalance) < 0.01 ? 0 : rawOpeningBalance;
const generateStatementPdf = () => {
  if (!statementAccount) return;

  const doc = new jsPDF();
  const today = new Date().toLocaleDateString('tr-TR');
  const safeName = trToAscii(statementAccount.name);

  doc.setFontSize(18);
  doc.setTextColor(15, 23, 42);
  doc.text('TICARI ERP', 14, 20);

  doc.setFontSize(14);
  doc.setTextColor(79, 70, 229);
  doc.text('CARI HESAP EKSTRESI', 14, 32);

  doc.setFontSize(10);
  doc.setTextColor(51, 65, 85);
  doc.text(`Cari Unvan: ${safeName}`, 14, 42);
  doc.text(`VKN / TCKN: ${statementAccount.taxNumber || '-'}`, 14, 48);
  doc.text(`Ekstre Tarihi: ${today}`, 14, 54);

  const rows: string[][] = [];

  if (openingBalance !== 0) {
    rows.push([
      '-',
      'Devir',
      'Onceki donem / Devir bakiyesi',
      openingBalance > 0 ? `${openingBalance.toLocaleString('tr-TR')} TL` : '-',
      openingBalance < 0 ? `${Math.abs(openingBalance).toLocaleString('tr-TR')} TL` : '-',
      formatBalanceTag(openingBalance).replace('₺', 'TL')
    ]);
  }

  transactions.forEach(t => {
    const label = TRANSACTION_BADGES[t.transactionType]?.label || t.transactionType;
    const desc = t.referenceNo ? `${t.description} (${t.referenceNo})` : t.description;
    const dateStr = new Date(t.transactionDate).toLocaleString('tr-TR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });

    rows.push([
      dateStr,
      trToAscii(label),
      trToAscii(desc),
      t.debit > 0 ? `${t.debit.toLocaleString('tr-TR')} TL` : '-',
      t.credit > 0 ? `${t.credit.toLocaleString('tr-TR')} TL` : '-',
      formatBalanceTag(t.balanceAfter).replace('₺', 'TL')
    ]);
  });

  autoTable(doc, {
    startY: 62,
    head: [['Tarih', 'Islem', 'Aciklama', 'Borc (+)', 'Alacak (-)', 'Bakiye']],
    body: rows.length > 0 ? rows : [['-', '-', 'Kayitli hareket bulunmuyor', '-', '-', '0 TL']],
    theme: 'grid',
    styles: { fontSize: 8.5 },
    headStyles: { fillColor: [79, 70, 229] },
    columnStyles: {
      3: { halign: 'right' },
      4: { halign: 'right' },
      5: { halign: 'right', fontStyle: 'bold' }
    }
  });

  const finalY = (doc as any).lastAutoTable.finalY || 70;
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(51, 65, 85);
  doc.text(`Devir Bakiye: ${formatBalanceTag(openingBalance).replace('₺', 'TL')}`, 14, finalY + 12);
  doc.text(`Donem Toplam Borc: ${statementTotalDebit.toLocaleString('tr-TR')} TL`, 14, finalY + 18);
  doc.text(`Donem Toplam Alacak: ${statementTotalCredit.toLocaleString('tr-TR')} TL`, 14, finalY + 24);

  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(
    `GUNCEL BAKIYE: ${formatBalanceTag(statementAccount.balance ?? 0).replace('₺', 'TL')}`,
    14,
    finalY + 33
  );

  const fileSlug = safeName.replace(/[^a-zA-Z0-9]+/g, '_');
  doc.save(`Ekstre_${fileSlug}.pdf`);
};
  const statementTotalDebit = transactions.reduce((sum, t) => sum + t.debit, 0);
  const statementTotalCredit = transactions.reduce((sum, t) => sum + t.credit, 0);

  const cardClasses =
    'bg-white p-6 rounded-2xl shadow-md shadow-slate-200/60 hover:shadow-2xl hover:shadow-slate-300/60 hover:-translate-y-2 transition-all duration-300 ease-out flex flex-col group';

  const filteredAccounts = accounts.filter(acc => {
    if (typeFilter === 'Tümü') return true;
    return (acc.type || 'Müşteri') === typeFilter;
  });

  return (
    <div className="space-y-8 animate-fade-in">
      {/* BAŞLIK VE TOPLAM ALACAK */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h2 className="text-2xl font-bold text-slate-800 tracking-tight">Cari Hesaplar (Müşteriler)</h2>
        <div className="bg-white px-5 py-2.5 rounded-xl shadow-sm border border-slate-100 flex items-center gap-3">
          <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Toplam Açık Alacak</span>
          <span className="text-lg font-bold text-amber-600">{totalReceivable.toLocaleString('tr-TR')} ₺</span>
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

      {/* FORM BÖLÜMÜ */}
      <div className="bg-white p-6 rounded-2xl shadow-md shadow-slate-200/60 hover:shadow-lg transition-all duration-300">
        <h3 className="text-lg font-bold text-slate-700 mb-4">
          {editId ? '✏️ Cari Hesabı Güncelle' : '✨ Yeni Cari Hesap Ekle'}
        </h3>

        <form onSubmit={handleSubmit} className="flex flex-col md:flex-row gap-4 items-start md:items-end">
          <div className="flex-1 w-full">
            <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
              Firma / Kişi Adı
            </label>
            <input
              required
              type="text"
              value={name}
              onChange={e => setName(e.target.value)}
              className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all text-slate-700 font-medium"
            />
          </div>

          <div className="flex-1 w-full">
            <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
              VKN / TCKN
            </label>
            <input
              required
              type="text"
              value={taxNumber}
              onChange={e => setTaxNumber(e.target.value)}
              className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all text-slate-700 font-medium"
            />
          </div>

          <div className="w-full md:w-44">
  <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
    Cari Tipi
  </label>
  <select
    value={type}
    onChange={e => setType(e.target.value as 'Müşteri' | 'Tedarikçi' | 'Her İkisi')}
    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none text-slate-700 font-medium cursor-pointer"
  >
    <option value="Müşteri">Müşteri</option>
    <option value="Tedarikçi">Tedarikçi</option>
    <option value="Her İkisi">Her İkisi</option>
  </select>
</div>

<div className="w-full md:w-32">
  <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
    Vade (Gün)
  </label>
  <input
    type="number"
    min="0"
    value={paymentTermDays}
    onChange={e => setPaymentTermDays(e.target.value)}
    placeholder="0 = Peşin"
    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none text-slate-700 font-medium"
  />
</div>

          <div className="flex-1 w-full">
            <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
              Açık Adres (Opsiyonel)
            </label>
            <input
              type="text"
              value={address}
              onChange={e => setAddress(e.target.value)}
              className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all text-slate-700 font-medium"
            />
          </div>

          <div className="w-full md:w-auto flex gap-2">
            <button
              type="submit"
              className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl shadow-md shadow-blue-500/30 hover:shadow-lg hover:shadow-blue-500/50 hover:-translate-y-0.5 transition-all duration-300 w-full md:w-auto cursor-pointer"
            >
              {editId ? 'Güncelle' : 'Kaydet'}
            </button>

            {editId && (
              <button
                type="button"
                onClick={resetForm}
                className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold rounded-xl transition-all duration-300 cursor-pointer"
              >
                İptal
              </button>
            )}
          </div>
        </form>
      </div>

      

    
      

      {/* TİP FİLTRE SEKMELERİ */}
      <div className="flex flex-wrap gap-2">
        {(['Tümü', 'Müşteri', 'Tedarikçi', 'Her İkisi'] as const).map(tab => (
          <button
            key={tab}
            type="button"
            onClick={() => setTypeFilter(tab)}
            className={`px-4 py-2 rounded-xl text-sm font-bold transition-all cursor-pointer ${
              typeFilter === tab
                ? 'bg-blue-600 text-white shadow-sm'
                : 'bg-white text-slate-600 hover:bg-slate-50 border border-slate-200'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

     
      {/* MÜŞTERİ KARTLARI LİSTESİ */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredAccounts.map(acc => {
          const balance = acc.balance ?? 0;
          const balanceBadge =
            balance > 0
              ? { label: 'Borçlu (Alacağımız)', cls: 'bg-amber-50 border-amber-200 text-amber-700' }
              : balance < 0
                ? { label: 'Alacaklı', cls: 'bg-blue-50 border-blue-200 text-blue-700' }
                : { label: 'Hesap Kapalı', cls: 'bg-emerald-50 border-emerald-200 text-emerald-700' };

          return (
            <div key={acc.id} className={cardClasses}>
              <div className="flex-1">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-12 h-12 rounded-full bg-indigo-50 flex items-center justify-center text-indigo-600 font-bold text-lg shrink-0">
                    {acc.name.substring(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <h4
                      className="text-lg font-bold text-slate-800 group-hover:text-blue-600 transition-colors line-clamp-1"
                      title={acc.name}
                    >
                      {acc.name}
                    </h4>
                    <div className="text-xs font-bold text-slate-400">
                      VKN/TCKN: <span className="text-slate-600">{acc.taxNumber || '-'}</span>
                    </div>
                  </div>
                </div>

                {/* BAKİYE KUTUSU */}
                <div className={`mb-4 p-3.5 rounded-xl border ${balanceBadge.cls}`}>
                  <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider opacity-80 mb-1">
                    <span>Güncel Bakiye</span>
                    <span>{balanceBadge.label}</span>
                  </div>
                  <div className="text-2xl font-bold">
                    <div className="text-2xl font-bold">
  {Math.abs(balance).toLocaleString('tr-TR')} ₺
</div>
                  </div>
                </div>

                <div
                  className="text-sm text-slate-500 mb-5 bg-slate-50 p-3 rounded-lg border border-slate-100 line-clamp-2"
                  title={acc.address || 'Adres bilgisi yok'}
                >
                  📍 {acc.address || 'Adres girilmemiş.'}
                </div>
              </div>

              <div className="space-y-2 border-t border-slate-100 pt-4 mt-auto">
                <div className="flex gap-2">
                  <button
                    onClick={() => openStatementModal(acc)}
                    className="flex-1 py-2.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-sm font-bold rounded-lg transition-colors border border-indigo-100 cursor-pointer"
                  >
                    📄 Ekstre Gör
                  </button>
                  <button
                    onClick={() => openPaymentModal(acc)}
                    className="flex-1 py-2.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-sm font-bold rounded-lg transition-colors border border-emerald-100 cursor-pointer"
                  >
                    💰 Tahsilat
                  </button>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => handleEdit(acc)}
                    className="flex-1 py-2 bg-slate-50 hover:bg-blue-50 text-slate-600 hover:text-blue-600 text-sm font-bold rounded-lg transition-colors cursor-pointer"
                  >
                    Düzenle
                  </button>
                  <button
                    onClick={() => handleDelete(acc.id)}
                    className="flex-1 py-2 bg-slate-50 hover:bg-rose-50 text-slate-600 hover:text-rose-600 text-sm font-bold rounded-lg transition-colors cursor-pointer"
                  >
                    Sil
                  </button>
                </div>
              </div>
            </div>
          );
        })}

        {filteredAccounts.length === 0 && (
          <div className="col-span-full py-10 text-center text-slate-400 font-medium">
            Henüz hiç cari hesap eklenmemiş.
          </div>
        )}
      </div>

      {/* TAHSİLAT / BORÇLANDIRMA MODALI */}
      {paymentAccount && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-5">
            <div className="flex items-start justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-lg font-bold text-slate-800">Cari Bakiye İşlemi</h3>
                <p className="text-sm text-slate-500 font-medium">{paymentAccount.name}</p>
              </div>
              <button
                onClick={() => setPaymentAccount(null)}
                className="text-slate-400 hover:text-slate-600 font-bold text-lg cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="bg-slate-50 p-3 rounded-xl text-sm flex justify-between items-center">
<span className="font-bold text-slate-800">
  {formatBalanceTag(paymentAccount.balance ?? 0)}
</span>              <span className="font-bold text-slate-800">
                {(paymentAccount.balance ?? 0).toLocaleString('tr-TR')} ₺
              </span>
            </div>

            <form onSubmit={handlePaymentSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                  İşlem Türü
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setTransactionType('Tahsilat')}
                    className={`py-2.5 rounded-xl text-sm font-bold border transition-all cursor-pointer ${
                      transactionType === 'Tahsilat'
                        ? 'bg-emerald-500 text-white border-emerald-500 shadow-sm'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    Tahsilat Al (-)
                  </button>
                  <button
                    type="button"
                    onClick={() => setTransactionType('Borclandirma')}
                    className={`py-2.5 rounded-xl text-sm font-bold border transition-all cursor-pointer ${
                      transactionType === 'Borclandirma'
                        ? 'bg-amber-500 text-white border-amber-500 shadow-sm'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    Borçlandır (+)
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                  Tutar (₺)
                </label>
                <input
                  required
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={paymentAmount}
                  onChange={e => setPaymentAmount(e.target.value)}
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none text-slate-700 font-bold text-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                  Açıklama (Opsiyonel)
                </label>
                <input
                  type="text"
                  placeholder="Örn: Nakit tahsilat, EFT/Havale..."
                  value={paymentDescription}
                  onChange={e => setPaymentDescription(e.target.value)}
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none text-slate-700 text-sm font-medium"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPaymentAccount(null)}
                  className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold rounded-xl transition-colors cursor-pointer"
                >
                  Vazgeç
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl shadow-md shadow-blue-500/30 transition-colors cursor-pointer"
                >
                  İşlemi Kaydet
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CARİ HESAP EKSTRESİ MODALI */}
      {statementAccount && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[85vh] flex flex-col overflow-hidden">
            {/* Modal Üst Bilgi */}
            <div className="flex items-start justify-between p-6 border-b border-slate-100">
              <div>
                <h3 className="text-xl font-bold text-slate-800">Cari Hesap Ekstresi</h3>
                <p className="text-sm text-slate-500 font-medium mt-0.5">
                  {statementAccount.name}
                  {statementAccount.taxNumber ? ` • VKN/TCKN: ${statementAccount.taxNumber}` : ''}
                </p>
              </div>
              <button
                onClick={() => setStatementAccount(null)}
                className="text-slate-400 hover:text-slate-600 font-bold text-lg cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Özet Şeridi */}
<div className="grid grid-cols-2 sm:grid-cols-4 gap-4 px-6 py-4 bg-slate-50 border-b border-slate-100">
  <div>
    <div className="text-xs font-bold text-slate-400 uppercase">Devir Bakiye</div>
    <div className="text-lg font-bold text-slate-600">
      {formatBalanceTag(openingBalance)}
    </div>
  </div>
  <div>
    <div className="text-xs font-bold text-slate-400 uppercase">Dönem Borç</div>
    <div className="text-lg font-bold text-amber-600">
      {statementTotalDebit.toLocaleString('tr-TR')} ₺
    </div>
  </div>
  <div>
    <div className="text-xs font-bold text-slate-400 uppercase">Dönem Alacak</div>
    <div className="text-lg font-bold text-emerald-600">
      {statementTotalCredit.toLocaleString('tr-TR')} ₺
    </div>
  </div>
  <div>
    <div className="text-xs font-bold text-slate-400 uppercase">Güncel Bakiye</div>
    <div className="text-lg font-bold text-slate-800">
      {formatBalanceTag(statementAccount.balance ?? 0)}
    </div>
  </div>
</div>

{/* Hareket Tablosu */}
<div className="flex-1 overflow-y-auto p-6">
  {loadingTransactions ? (
    <div className="py-12 text-center text-slate-400 font-medium">Hareketler yükleniyor...</div>
  ) : transactions.length === 0 && openingBalance === 0 ? (
    <div className="py-12 text-center text-slate-400 font-medium">
      Bu cari hesap için henüz kayıtlı ekstre hareketi bulunmuyor.
    </div>
  ) : (
    <div className="overflow-x-auto">
      <table className="w-full text-left border-collapse text-sm">
        <thead>
          <tr className="border-b border-slate-200 text-xs font-bold text-slate-400 uppercase tracking-wider">
            <th className="py-3 px-3">Tarih</th>
            <th className="py-3 px-3">İşlem</th>
            <th className="py-3 px-3">Açıklama / Ref</th>
            <th className="py-3 px-3 text-right">Borç (+)</th>
            <th className="py-3 px-3 text-right">Alacak (-)</th>
            <th className="py-3 px-3 text-right">Bakiye</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {openingBalance !== 0 && (
            <tr className="bg-slate-50/70">
              <td className="py-3 px-3 text-slate-400 whitespace-nowrap">-</td>
              <td className="py-3 px-3">
                <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-slate-200 text-slate-700">
                  Devir
                </span>
              </td>
              <td className="py-3 px-3 text-slate-600 font-medium">
                Önceki dönem / Devir bakiyesi
              </td>
              <td className="py-3 px-3 text-right font-bold text-amber-600 whitespace-nowrap">
                {openingBalance > 0 ? `${openingBalance.toLocaleString('tr-TR')} ₺` : '-'}
              </td>
              <td className="py-3 px-3 text-right font-bold text-emerald-600 whitespace-nowrap">
                {openingBalance < 0 ? `${Math.abs(openingBalance).toLocaleString('tr-TR')} ₺` : '-'}
              </td>
              <td className="py-3 px-3 text-right font-bold text-slate-800 whitespace-nowrap">
                {formatBalanceTag(openingBalance)}
              </td>
            </tr>
          )}

          {transactions.map(t => {
            const badge = TRANSACTION_BADGES[t.transactionType] || {
              label: t.transactionType,
              cls: 'bg-slate-100 text-slate-600'
            };

            return (
              <tr key={t.id} className="hover:bg-slate-50/80 transition-colors">
                <td className="py-3 px-3 text-slate-500 whitespace-nowrap">
                  {new Date(t.transactionDate).toLocaleString('tr-TR', {
                    day: '2-digit',
                    month: '2-digit',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit'
                  })}
                </td>
                <td className="py-3 px-3">
                  <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${badge.cls}`}>
                    {badge.label}
                  </span>
                </td>
                <td className="py-3 px-3 text-slate-700 font-medium">
                  <div>{t.description}</div>
                  {t.referenceNo && (
                    <div className="text-xs text-slate-400 font-mono">{t.referenceNo}</div>
                  )}
                </td>
                <td className="py-3 px-3 text-right font-bold text-amber-600 whitespace-nowrap">
                  {t.debit > 0 ? `${t.debit.toLocaleString('tr-TR')} ₺` : '-'}
                </td>
                <td className="py-3 px-3 text-right font-bold text-emerald-600 whitespace-nowrap">
                  {t.credit > 0 ? `${t.credit.toLocaleString('tr-TR')} ₺` : '-'}
                </td>
                <td className="py-3 px-3 text-right font-bold text-slate-800 whitespace-nowrap">
                  {formatBalanceTag(t.balanceAfter)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  )}
</div>

            {/* Modal Alt Bilgi */}
<div className="flex justify-end gap-2 px-6 py-4 border-t border-slate-100 bg-slate-50/60">
  <button
    type="button"
    onClick={generateStatementPdf}
    disabled={loadingTransactions}
    className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-bold rounded-xl shadow-sm transition-colors cursor-pointer"
  >
    📄 PDF Ekstre İndir
  </button>
  <button
    onClick={() => setStatementAccount(null)}
    className="px-5 py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 text-sm font-bold rounded-xl transition-colors cursor-pointer"
  >
    Kapat
  </button>
</div>
          </div>
        </div>
      )}
    </div>
  );
}