import { useState, useEffect } from 'react';
import axios from 'axios';

interface Warehouse {
  id: string;
  code: string;
  name: string;
  address: string;
  isDefault: boolean;
  isActive: boolean;
}

const API_URL = 'http://localhost:5285/api/Warehouses';

export default function WarehousesPage() {
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [isDefault, setIsDefault] = useState(false);
  const [isActive, setIsActive] = useState(true);
  const [editId, setEditId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const getAuthHeaders = () => ({
    headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
  });

  const fetchWarehouses = () => {
    axios.get<Warehouse[]>(API_URL, getAuthHeaders())
      .then(res => {
        setWarehouses(res.data);
        setError(null);
      })
      .catch(err => setError(err.response?.data?.message || 'Depolar yüklenemedi.'));
  };

  useEffect(() => {
    fetchWarehouses();
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (editId) {
      axios.put(`${API_URL}/${editId}`, { code, name, address, isDefault, isActive }, getAuthHeaders())
        .then(() => {
          fetchWarehouses();
          resetForm();
        })
        .catch(err => setError(err.response?.data?.message || 'Depo güncellenemedi.'));
    } else {
      axios.post(API_URL, { code, name, address, isDefault }, getAuthHeaders())
        .then(() => {
          fetchWarehouses();
          resetForm();
        })
        .catch(err => setError(err.response?.data?.message || 'Depo oluşturulamadı.'));
    }
  };

  const handleEdit = (w: Warehouse) => {
    setEditId(w.id);
    setCode(w.code);
    setName(w.name);
    setAddress(w.address || '');
    setIsDefault(w.isDefault);
    setIsActive(w.isActive);
    setError(null);
  };

  const handleDelete = (id: string) => {
    if (window.confirm('Bu depoyu silmek istediğinize emin misiniz?')) {
      axios.delete(`${API_URL}/${id}`, getAuthHeaders())
        .then(() => fetchWarehouses())
        .catch(err => setError(err.response?.data?.message || 'Depo silinemedi.'));
    }
  };

  const resetForm = () => {
    setCode('');
    setName('');
    setAddress('');
    setIsDefault(false);
    setIsActive(true);
    setEditId(null);
  };

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-slate-800 tracking-tight">Depo Yönetimi</h2>
      </div>

      {error && (
        <div className="p-4 bg-rose-50 border border-rose-200 text-rose-700 text-sm font-medium rounded-xl">
          {error}
        </div>
      )}

      {/* FORM */}
      <div className="bg-white p-6 rounded-2xl shadow-md shadow-slate-200/60">
        <h3 className="text-lg font-bold text-slate-700 mb-4">
          {editId ? 'Depoyu Güncelle' : 'Yeni Depo Ekle'}
        </h3>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
          <div className="md:col-span-2">
            <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Depo Kodu</label>
            <input
              required
              type="text"
              placeholder="MERKEZ"
              value={code}
              onChange={e => setCode(e.target.value)}
              className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none text-slate-700 font-medium"
            />
          </div>

          <div className="md:col-span-3">
            <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Depo Adı</label>
            <input
              required
              type="text"
              placeholder="Merkez Depo"
              value={name}
              onChange={e => setName(e.target.value)}
              className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none text-slate-700 font-medium"
            />
          </div>

          <div className="md:col-span-4">
            <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Adres</label>
            <input
              type="text"
              placeholder="Elazığ Merkez"
              value={address}
              onChange={e => setAddress(e.target.value)}
              className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none text-slate-700 font-medium"
            />
          </div>

          <div className="md:col-span-3 flex flex-col gap-2">
            <div className="flex items-center gap-4 pb-1">
              <label className="flex items-center gap-2 text-sm font-medium text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isDefault}
                  onChange={e => setIsDefault(e.target.checked)}
                  className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500"
                />
                Varsayılan Depo
              </label>

              {editId && (
                <label className="flex items-center gap-2 text-sm font-medium text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={e => setIsActive(e.target.checked)}
                    className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500"
                  />
                  Aktif
                </label>
              )}
            </div>

            <div className="flex gap-2">
              <button
                type="submit"
                className="flex-1 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl shadow-md shadow-blue-500/30 transition-all cursor-pointer"
              >
                {editId ? 'Güncelle' : 'Kaydet'}
              </button>
              {editId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold rounded-xl transition-all cursor-pointer"
                >
                  İptal
                </button>
              )}
            </div>
          </div>
        </form>
      </div>

      {/* DEPO KARTLARI */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {warehouses.map(w => (
          <div
            key={w.id}
            className="bg-white p-6 rounded-2xl shadow-md shadow-slate-200/60 hover:shadow-xl transition-all duration-300 flex flex-col justify-between"
          >
            <div>
              <div className="flex justify-between items-start gap-2 mb-3">
                <div>
                  <span className="text-xs font-bold tracking-wider uppercase text-blue-600 bg-blue-50 px-2.5 py-1 rounded-lg">
                    {w.code}
                  </span>
                  <h4 className="text-lg font-bold text-slate-800 mt-2">{w.name}</h4>
                </div>
                <div className="flex flex-col items-end gap-1">
                  {w.isDefault && (
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-700">
                      Varsayılan
                    </span>
                  )}
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                      w.isActive ? 'bg-emerald-100 text-emerald-600' : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {w.isActive ? 'Aktif' : 'Pasif'}
                  </span>
                </div>
              </div>
              <p className="text-sm text-slate-500 mb-6">{w.address || 'Adres belirtilmemiş'}</p>
            </div>

            <div className="flex gap-2 border-t border-slate-100 pt-4 mt-auto">
              <button
                onClick={() => handleEdit(w)}
                className="flex-1 py-2 bg-slate-50 hover:bg-blue-50 text-slate-600 hover:text-blue-600 text-sm font-bold rounded-lg transition-colors cursor-pointer"
              >
                Düzenle
              </button>
              <button
                onClick={() => handleDelete(w.id)}
                className="flex-1 py-2 bg-slate-50 hover:bg-rose-50 text-slate-600 hover:text-rose-600 text-sm font-bold rounded-lg transition-colors cursor-pointer"
              >
                Sil
              </button>
            </div>
          </div>
        ))}

        {warehouses.length === 0 && (
          <div className="col-span-full py-10 text-center text-slate-400 font-medium">
            Henüz hiç depo tanımlanmamış.
          </div>
        )}
      </div>
    </div>
  );
}