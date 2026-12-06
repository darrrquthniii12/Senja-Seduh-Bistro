import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  FolderKanban,
  ImagePlus,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { BRAND } from '../../config/brand';
import { isSupabaseConfigured, supabase, SUPABASE_CONFIG_ERROR } from '../../lib/supabase';
import { useToast } from '../../contexts/ToastContext';
import { formatRupiah, translateSupabaseError } from '../../utils/format';
import StaffLayout from '../../components/layout/StaffLayout';
import ImageWithFallback from '../../components/ui/ImageWithFallback';
import StatusBadge from '../../components/ui/StatusBadge';
import { TableSkeleton } from '../../components/ui/Skeleton';
import ErrorState from '../../components/ui/ErrorState';
import EmptyState from '../../components/ui/EmptyState';
import ConfirmModal from '../../components/ui/ConfirmModal';

function MenuFormModal({ open, initialMenu, categories, onClose, onSaved }) {
  const { showToast } = useToast();
  const [nama, setNama] = useState('');
  const [kategoriId, setKategoriId] = useState('');
  const [harga, setHarga] = useState('');
  const [deskripsi, setDeskripsi] = useState('');
  const [foto, setFoto] = useState('');
  const [statusTersedia, setStatusTersedia] = useState(true);

  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const nameRef = useRef(null);

  const activeCategories = useMemo(
    () => categories.filter((c) => c.is_active || String(c.id) === String(initialMenu?.kategori_id)),
    [categories, initialMenu]
  );

  useEffect(() => {
    if (!open) return undefined;
    setNama(initialMenu?.nama || '');
    setKategoriId(String(initialMenu?.kategori_id || activeCategories[0]?.id || ''));
    setHarga(initialMenu ? String(initialMenu.harga) : '');
    setDeskripsi(initialMenu?.deskripsi || '');
    setFoto(initialMenu?.foto || '');
    setStatusTersedia(initialMenu ? Boolean(initialMenu.status_tersedia) : true);
    setSelectedFile(null);
    setPreviewUrl(initialMenu?.foto || '');
    setError('');
    window.setTimeout(() => nameRef.current?.focus(), 0);

    function onKeyDown(event) {
      if (event.key === 'Escape' && !saving) onClose();
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, initialMenu, activeCategories, saving, onClose]);

  useEffect(() => {
    if (!selectedFile) return undefined;
    const objectUrl = URL.createObjectURL(selectedFile);
    setPreviewUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [selectedFile]);

  if (!open) return null;

  function handleFileChange(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('File harus berupa gambar (JPG, PNG, atau WebP).');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('Ukuran foto maksimal 5 MB.');
      return;
    }
    setError('');
    setSelectedFile(file);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');

    if (!isSupabaseConfigured) {
      setError(SUPABASE_CONFIG_ERROR);
      return;
    }

    const cleanName = nama.trim();
    const parsedPrice = Number(harga);
    if (!cleanName) {
      setError('Nama menu wajib diisi.');
      return;
    }
    if (!kategoriId) {
      setError('Pilih kategori menu terlebih dahulu.');
      return;
    }
    if (Number.isNaN(parsedPrice) || parsedPrice < 0) {
      setError('Harga menu harus bernilai 0 atau lebih.');
      return;
    }

    setSaving(true);
    try {
      let finalFotoUrl = foto.trim() || null;

      if (selectedFile) {
        const ext = selectedFile.name.split('.').pop()?.toLowerCase() || 'jpg';
        const safeBase = cleanName
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '')
          .slice(0, 40);
        const filePath = `menus/${Date.now()}-${safeBase || 'item'}.${ext}`;

        const { error: uploadError } = await supabase.storage
          .from('menu-images')
          .upload(filePath, selectedFile, { cacheControl: '3600', upsert: false });

        if (uploadError) throw uploadError;

        const { data: urlData } = supabase.storage.from('menu-images').getPublicUrl(filePath);
        finalFotoUrl = urlData.publicUrl;
      }

      const payload = {
        nama: cleanName,
        kategori_id: Number(kategoriId),
        harga: parsedPrice,
        deskripsi: deskripsi.trim() || null,
        foto: finalFotoUrl,
        status_tersedia: statusTersedia,
        is_active: initialMenu ? initialMenu.is_active : true,
      };

      const res = initialMenu
        ? await supabase.from('menu').update(payload).eq('id', initialMenu.id)
        : await supabase.from('menu').insert(payload);

      if (res.error) throw res.error;

      showToast(
        initialMenu ? `Menu ${cleanName} diperbarui.` : `Menu ${cleanName} ditambahkan.`,
        'success'
      );
      onSaved();
      onClose();
    } catch (err) {
      setError(translateSupabaseError(err, 'Gagal menyimpan data menu.'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#2C1E1A]/50 p-4"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget && !saving) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="menu-form-title"
        className="max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-2xl border border-[#E8E1D5] bg-white p-6 shadow-sm"
      >
        <div className="flex items-center justify-between gap-2 border-b border-[#E8E1D5] pb-4">
          <h2 id="menu-form-title" className="text-lg font-bold text-[#2C1E1A]">
            {initialMenu ? `Ubah Menu: ${initialMenu.nama}` : 'Tambah Menu Baru'}
          </h2>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label="Tutup form menu"
            className="flex h-11 w-11 items-center justify-center rounded-xl text-[#6B5B53] hover:bg-[#F3EDE2]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-[#FCA5A5] bg-[#FEE2E2] p-3 text-sm text-[#991B1B]"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="menu-nama" className="block text-sm font-semibold text-[#2C1E1A]">
                Nama Menu
              </label>
              <input
                ref={nameRef}
                id="menu-nama"
                type="text"
                value={nama}
                onChange={(e) => setNama(e.target.value)}
                placeholder="Contoh: Soto Betawi Iga"
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#E8E1D5] bg-white px-3.5 text-sm text-[#2C1E1A]"
              />
            </div>

            <div>
              <label htmlFor="menu-kategori" className="block text-sm font-semibold text-[#2C1E1A]">
                Kategori
              </label>
              <select
                id="menu-kategori"
                value={kategoriId}
                onChange={(e) => setKategoriId(e.target.value)}
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#E8E1D5] bg-white px-3.5 text-sm text-[#2C1E1A]"
              >
                <option value="">Pilih kategori</option>
                {activeCategories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.nama_kategori}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="menu-harga" className="block text-sm font-semibold text-[#2C1E1A]">
              Harga (Rupiah)
            </label>
            <input
              id="menu-harga"
              type="number"
              min={0}
              step={500}
              value={harga}
              onChange={(e) => setHarga(e.target.value)}
              placeholder="35000"
              className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#E8E1D5] bg-white px-3.5 text-sm text-[#2C1E1A] tabular-nums"
            />
          </div>

          <div>
            <label htmlFor="menu-deskripsi" className="block text-sm font-semibold text-[#2C1E1A]">
              Deskripsi
            </label>
            <textarea
              id="menu-deskripsi"
              rows={2}
              value={deskripsi}
              onChange={(e) => setDeskripsi(e.target.value)}
              placeholder="Jelaskan bahan dan cita rasa menu..."
              className="mt-1.5 w-full rounded-lg border border-[#E8E1D5] bg-white px-3.5 py-2 text-sm text-[#2C1E1A]"
            />
          </div>

          <div className="rounded-xl border border-[#E8E1D5] bg-[#FAF7F2] p-4">
            <p className="text-sm font-semibold text-[#2C1E1A]">
              Foto Menu (Upload ke Storage menu-images)
            </p>
            <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-center">
              <div className="h-24 w-32 shrink-0 overflow-hidden rounded-xl border border-[#E8E1D5] bg-white">
                {previewUrl || foto ? (
                  <ImageWithFallback
                    src={previewUrl || foto}
                    alt={nama || 'Pratinjau foto'}
                    width={256}
                    height={192}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-[#6B5B53]">
                    <ImagePlus className="h-6 w-6" aria-hidden="true" />
                  </div>
                )}
              </div>

              <div className="flex-1 space-y-2.5">
                <label
                  htmlFor="menu-upload"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#E8E1D5] bg-white px-4 text-xs font-semibold text-[#2C1E1A] hover:bg-[#F3EDE2]"
                >
                  <ImagePlus className="h-4 w-4 text-[#9A4929]" aria-hidden="true" />
                  {selectedFile ? selectedFile.name : 'Pilih File Foto (Maks 5 MB)'}
                  <input
                    id="menu-upload"
                    type="file"
                    accept="image/*"
                    onChange={handleFileChange}
                    className="sr-only"
                  />
                </label>

                <div>
                  <label htmlFor="menu-foto-url" className="block text-xs font-medium text-[#6B5B53]">
                    Atau masukkan URL foto langsung
                  </label>
                  <input
                    id="menu-foto-url"
                    type="url"
                    value={foto}
                    onChange={(e) => {
                      setFoto(e.target.value);
                      if (!selectedFile) setPreviewUrl(e.target.value);
                    }}
                    placeholder="https://..."
                    className="mt-1 min-h-[44px] w-full rounded-lg border border-[#E8E1D5] bg-white px-3 text-xs text-[#2C1E1A]"
                  />
                </div>
              </div>
            </div>
          </div>

          <label className="flex min-h-[44px] items-center gap-3 rounded-xl border border-[#E8E1D5] bg-white px-4 py-2 text-sm font-medium text-[#2C1E1A]">
            <input
              type="checkbox"
              checked={statusTersedia}
              onChange={(e) => setStatusTersedia(e.target.checked)}
              className="h-4 w-4 accent-[#B85C38]"
            />
            <span>Status Tersedia (dapat dipesan tamu lewat QR)</span>
          </label>

          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="min-h-[44px] rounded-xl border border-[#E8E1D5] bg-white px-4 text-sm font-semibold text-[#2C1E1A] hover:bg-[#F3EDE2]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] rounded-xl bg-[#B85C38] px-5 text-sm font-semibold text-white hover:bg-[#9A4929] disabled:opacity-60"
            >
              {saving ? 'Menyimpan...' : 'Simpan Menu'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function CategoriesModal({ open, categories, onClose, onChanged }) {
  const { showToast } = useToast();
  const [namaKategori, setNamaKategori] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return undefined;
    setNamaKategori('');
    setEditingId(null);
    setError('');
    function onKeyDown(event) {
      if (event.key === 'Escape' && !saving) onClose();
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, saving, onClose]);

  if (!open) return null;

  async function handleSave(event) {
    event.preventDefault();
    setError('');
    if (!isSupabaseConfigured) {
      setError(SUPABASE_CONFIG_ERROR);
      return;
    }
    if (!namaKategori.trim()) {
      setError('Nama kategori wajib diisi.');
      return;
    }

    setSaving(true);
    try {
      const payload = { nama_kategori: namaKategori.trim() };
      const res = editingId
        ? await supabase.from('kategori').update(payload).eq('id', editingId)
        : await supabase.from('kategori').insert({ ...payload, is_active: true });

      if (res.error) throw res.error;
      showToast(editingId ? 'Kategori diperbarui.' : 'Kategori ditambahkan.', 'success');
      setNamaKategori('');
      setEditingId(null);
      onChanged();
    } catch (err) {
      setError(translateSupabaseError(err, 'Kategori gagal disimpan.'));
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleCategoryActive(cat) {
    setSaving(true);
    try {
      const { error: updateError } = await supabase
        .from('kategori')
        .update({ is_active: !cat.is_active })
        .eq('id', cat.id);
      if (updateError) throw updateError;
      showToast(
        `Kategori ${cat.nama_kategori} ${cat.is_active ? 'dinonaktifkan (soft delete)' : 'diaktifkan kembali'}.`,
        'info'
      );
      onChanged();
    } catch (err) {
      showToast(translateSupabaseError(err, 'Gagal mengubah status kategori.'), 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#2C1E1A]/50 p-4"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget && !saving) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="cat-modal-title"
        className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#E8E1D5] bg-white p-6 shadow-sm"
      >
        <div className="flex items-center justify-between gap-2 border-b border-[#E8E1D5] pb-4">
          <h2 id="cat-modal-title" className="text-lg font-bold text-[#2C1E1A]">
            Kelola Kategori Menu
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup kelola kategori"
            className="flex h-11 w-11 items-center justify-center rounded-xl text-[#6B5B53] hover:bg-[#F3EDE2]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSave} className="mt-4 space-y-3 rounded-xl bg-[#FAF7F2] p-4">
          <p className="text-sm font-bold text-[#2C1E1A]">
            {editingId ? 'Ubah Nama Kategori' : 'Tambah Kategori Baru'}
          </p>
          {error && (
            <p role="alert" className="text-xs font-medium text-[#991B1B]">
              {error}
            </p>
          )}
          <div>
            <label htmlFor="cat-name" className="block text-xs font-semibold text-[#2C1E1A]">
              Nama Kategori
            </label>
            <input
              id="cat-name"
              type="text"
              value={namaKategori}
              onChange={(e) => setNamaKategori(e.target.value)}
              placeholder="Contoh: Makanan Penutup"
              className="mt-1 min-h-[44px] w-full rounded-lg border border-[#E8E1D5] bg-white px-3 text-sm text-[#2C1E1A]"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] rounded-xl bg-[#B85C38] px-4 text-sm font-semibold text-white hover:bg-[#9A4929] disabled:opacity-60"
            >
              {saving ? 'Menyimpan...' : editingId ? 'Simpan Perubahan' : 'Tambah'}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={() => {
                  setEditingId(null);
                  setNamaKategori('');
                }}
                className="min-h-[44px] rounded-xl border border-[#E8E1D5] bg-white px-4 text-sm font-semibold text-[#2C1E1A]"
              >
                Batal
              </button>
            )}
          </div>
        </form>

        <ul className="mt-4 divide-y divide-[#E8E1D5]">
          {categories.map((cat) => (
            <li key={cat.id} className="flex items-center justify-between gap-3 py-3">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-semibold text-[#2C1E1A]">{cat.nama_kategori}</p>
                <StatusBadge
                  label={cat.is_active ? 'Aktif' : 'Nonaktif'}
                  tone={cat.is_active ? 'success' : 'danger'}
                />
              </div>
              <div className="flex shrink-0 gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(cat.id);
                    setNamaKategori(cat.nama_kategori);
                  }}
                  aria-label={`Ubah kategori ${cat.nama_kategori}`}
                  className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#E8E1D5] bg-white text-[#2C1E1A] hover:bg-[#F3EDE2]"
                >
                  <Pencil className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleToggleCategoryActive(cat)}
                  aria-label={
                    cat.is_active
                      ? `Nonaktifkan kategori ${cat.nama_kategori}`
                      : `Aktifkan kembali kategori ${cat.nama_kategori}`
                  }
                  className={`flex h-11 w-11 items-center justify-center rounded-xl border bg-white ${
                    cat.is_active
                      ? 'border-[#FCA5A5] text-[#991B1B] hover:bg-[#FEE2E2]'
                      : 'border-[#B7DFC2] text-[#1E5631] hover:bg-[#E6F4EA]'
                  }`}
                >
                  {cat.is_active ? (
                    <Archive className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export default function AdminMenusPage() {
  const { showToast } = useToast();

  const [menus, setMenus] = useState([]);
  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [showInactive, setShowInactive] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [menuModalOpen, setMenuModalOpen] = useState(false);
  const [editingMenu, setEditingMenu] = useState(null);
  const [categoriesModalOpen, setCategoriesModalOpen] = useState(false);
  const [archiveTarget, setArchiveTarget] = useState(null);
  const [busyId, setBusyId] = useState('');

  useEffect(() => {
    document.title = `Manajemen Menu & Kategori | ${BRAND.name}`;
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');

    if (!isSupabaseConfigured) {
      setError(SUPABASE_CONFIG_ERROR);
      setLoading(false);
      return;
    }

    try {
      const [catRes, menuRes] = await Promise.all([
        supabase
          .from('kategori')
          .select('id, nama_kategori, is_active')
          .order('id', { ascending: true }),
        supabase
          .from('menu')
          .select(
            'id, kategori_id, nama, harga, deskripsi, foto, status_tersedia, is_active, kategori(nama_kategori)'
          )
          .order('is_active', { ascending: false })
          .order('kategori_id', { ascending: true })
          .order('nama', { ascending: true }),
      ]);

      if (catRes.error) throw catRes.error;
      if (menuRes.error) throw menuRes.error;

      setCategories(catRes.data || []);
      setMenus(
        (menuRes.data || []).map((row) => ({
          ...row,
          harga: Number(row.harga),
          nama_kategori: row.kategori?.nama_kategori || '-',
        }))
      );
    } catch (err) {
      setError(translateSupabaseError(err, 'Gagal memuat daftar menu dan kategori.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredMenus = useMemo(() => {
    const q = search.trim().toLowerCase();
    return menus.filter((item) => {
      if (!showInactive && !item.is_active) return false;
      if (categoryFilter !== 'all' && String(item.kategori_id) !== String(categoryFilter)) {
        return false;
      }
      if (!q) return true;
      return (
        item.nama.toLowerCase().includes(q) ||
        (item.deskripsi || '').toLowerCase().includes(q)
      );
    });
  }, [menus, search, categoryFilter, showInactive]);

  async function handleToggleAvailable(menu) {
    setBusyId(`avail-${menu.id}`);
    try {
      const { error: updateError } = await supabase
        .from('menu')
        .update({ status_tersedia: !menu.status_tersedia })
        .eq('id', menu.id);
      if (updateError) throw updateError;
      showToast(
        `${menu.nama} diubah menjadi ${!menu.status_tersedia ? 'Tersedia' : 'Habis'}.`,
        'success'
      );
      await loadData();
    } catch (err) {
      showToast(translateSupabaseError(err, 'Gagal mengubah ketersediaan menu.'), 'error');
    } finally {
      setBusyId('');
    }
  }

  async function handleToggleSoftDelete(menu, nextActive) {
    setBusyId(`soft-${menu.id}`);
    try {
      const { error: updateError } = await supabase
        .from('menu')
        .update({ is_active: nextActive })
        .eq('id', menu.id);
      if (updateError) throw updateError;
      showToast(
        nextActive
          ? `Menu ${menu.nama} diaktifkan kembali.`
          : `Menu ${menu.nama} dinonaktifkan (soft delete) tanpa menghapus riwayat transaksi.`,
        'info'
      );
      setArchiveTarget(null);
      await loadData();
    } catch (err) {
      showToast(translateSupabaseError(err, 'Gagal mengubah status aktif menu.'), 'error');
    } finally {
      setBusyId('');
    }
  }

  return (
    <StaffLayout
      title="Manajemen Menu & Kategori"
      subtitle="Kelola katalog menu, unggah foto ke bucket menu-images, sakelar Tersedia/Habis, dan soft delete aman."
      actions={
        <>
          <button
            type="button"
            onClick={() => setCategoriesModalOpen(true)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#E8E1D5] bg-white px-4 text-sm font-semibold text-[#2C1E1A] hover:bg-[#F3EDE2]"
          >
            <FolderKanban className="h-4 w-4 text-[#9A4929]" aria-hidden="true" />
            Kategori ({categories.filter((c) => c.is_active).length})
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingMenu(null);
              setMenuModalOpen(true);
            }}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#B85C38] px-4 text-sm font-semibold text-white hover:bg-[#9A4929]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Tambah Menu
          </button>
        </>
      }
    >
      <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1 lg:max-w-sm">
          <label htmlFor="admin-menu-search" className="sr-only">
            Cari menu
          </label>
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B5B53]"
            aria-hidden="true"
          />
          <input
            id="admin-menu-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama menu..."
            className="min-h-[44px] w-full rounded-lg border border-[#E8E1D5] bg-white py-2 pr-3 pl-10 text-sm text-[#2C1E1A]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#E8E1D5] bg-white px-3 text-xs font-semibold text-[#2C1E1A]">
            <input
              type="checkbox"
              checked={showInactive}
              onChange={(e) => setShowInactive(e.target.checked)}
              className="h-4 w-4 accent-[#B85C38]"
            />
            Tampilkan arsip nonaktif
          </label>

          <label htmlFor="admin-cat-select" className="sr-only">
            Filter kategori
          </label>
          <select
            id="admin-cat-select"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="min-h-[44px] rounded-lg border border-[#E8E1D5] bg-white px-3 text-sm font-medium text-[#2C1E1A]"
          >
            <option value="all">Semua Kategori</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.nama_kategori}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={loadData}
            disabled={loading}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#E8E1D5] bg-white px-4 text-sm font-semibold text-[#2C1E1A] hover:bg-[#F3EDE2]"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Segarkan
          </button>
        </div>
      </div>

      {loading && <TableSkeleton rows={6} columns={5} />}

      {!loading && error && (
        <ErrorState title="Katalog menu gagal dimuat" message={error} onRetry={loadData} />
      )}

      {!loading && !error && filteredMenus.length === 0 && (
        <EmptyState
          icon={UtensilsCrossed}
          title="Menu tidak ditemukan"
          description="Tambahkan menu baru atau ubah filter pencarian dan arsip."
          actionLabel="Tambah Menu"
          onAction={() => {
            setEditingMenu(null);
            setMenuModalOpen(true);
          }}
        />
      )}

      {!loading && !error && filteredMenus.length > 0 && (
        <div className="overflow-hidden rounded-xl border border-[#E8E1D5] bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#E8E1D5] bg-[#F3EDE2] text-xs font-semibold text-[#6B5B53]">
                  <th className="px-5 py-3">Menu</th>
                  <th className="px-5 py-3">Kategori</th>
                  <th className="px-5 py-3 text-right">Harga</th>
                  <th className="px-5 py-3">Tersedia / Habis</th>
                  <th className="px-5 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8E1D5]">
                {filteredMenus.map((menu) => {
                  const isToggling = busyId === `avail-${menu.id}`;
                  return (
                    <tr
                      key={menu.id}
                      className={`hover:bg-[#FAF7F2] ${!menu.is_active ? 'bg-[#FAF7F2]/70 opacity-75' : ''}`}
                    >
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <ImageWithFallback
                            src={menu.foto}
                            alt={menu.nama}
                            width={96}
                            height={72}
                            className="h-12 w-16 shrink-0 rounded-lg border border-[#E8E1D5] object-cover"
                          />
                          <div className="min-w-0 max-w-xs">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <p className="truncate font-bold text-[#2C1E1A]">{menu.nama}</p>
                              {!menu.is_active && <StatusBadge label="Nonaktif" tone="danger" />}
                            </div>
                            <p className="truncate text-xs text-[#6B5B53]">
                              {menu.deskripsi || 'Tanpa deskripsi'}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3.5">
                        <StatusBadge label={menu.nama_kategori} tone="neutral" />
                      </td>
                      <td className="px-5 py-3.5 text-right font-semibold text-[#2C1E1A] tabular-nums">
                        {formatRupiah(menu.harga)}
                      </td>
                      <td className="px-5 py-3.5">
                        <button
                          type="button"
                          role="switch"
                          aria-checked={menu.status_tersedia}
                          aria-label={`Ubah status ketersediaan ${menu.nama}`}
                          disabled={isToggling || !menu.is_active}
                          onClick={() => handleToggleAvailable(menu)}
                          className={`inline-flex min-h-[44px] items-center gap-2.5 rounded-xl border px-3 text-xs font-semibold transition-colors disabled:opacity-50 ${
                            menu.status_tersedia
                              ? 'border-[#B7DFC2] bg-[#E6F4EA] text-[#1E5631]'
                              : 'border-[#FCA5A5] bg-[#FEE2E2] text-[#991B1B]'
                          }`}
                        >
                          <span
                            aria-hidden="true"
                            className={`relative inline-flex h-5 w-9 shrink-0 rounded-full transition-colors ${
                              menu.status_tersedia ? 'bg-[#1E5631]' : 'bg-[#991B1B]/60'
                            }`}
                          >
                            <span
                              className={`inline-block h-4 w-4 translate-y-0.5 rounded-full bg-white transition-transform ${
                                menu.status_tersedia ? 'translate-x-4.5' : 'translate-x-0.5'
                              }`}
                            />
                          </span>
                          <span>{menu.status_tersedia ? 'Tersedia' : 'Habis'}</span>
                        </button>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingMenu(menu);
                              setMenuModalOpen(true);
                            }}
                            aria-label={`Ubah menu ${menu.nama}`}
                            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#E8E1D5] bg-white px-3 text-xs font-semibold text-[#2C1E1A] hover:bg-[#F3EDE2]"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            Ubah
                          </button>

                          {menu.is_active ? (
                            <button
                              type="button"
                              onClick={() => setArchiveTarget(menu)}
                              aria-label={`Nonaktifkan menu ${menu.nama}`}
                              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#FCA5A5] bg-white px-3 text-xs font-semibold text-[#991B1B] hover:bg-[#FEE2E2]"
                            >
                              <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                              Nonaktifkan
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={busyId === `soft-${menu.id}`}
                              onClick={() => handleToggleSoftDelete(menu, true)}
                              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#B7DFC2] bg-[#E6F4EA] px-3 text-xs font-semibold text-[#1E5631] hover:bg-[#D1ECD9]"
                            >
                              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                              Aktifkan
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <MenuFormModal
        open={menuModalOpen}
        initialMenu={editingMenu}
        categories={categories}
        onClose={() => setMenuModalOpen(false)}
        onSaved={loadData}
      />

      <CategoriesModal
        open={categoriesModalOpen}
        categories={categories}
        onClose={() => setCategoriesModalOpen(false)}
        onChanged={loadData}
      />

      <ConfirmModal
        open={Boolean(archiveTarget)}
        title={`Nonaktifkan menu ${archiveTarget?.nama || ''}?`}
        description="Menu akan disembunyikan dari halaman pemesanan QR (soft delete is_active = false) tanpa menghapus data historis pesanan dan laporan."
        confirmLabel="Ya, Nonaktifkan"
        loading={busyId === `soft-${archiveTarget?.id}`}
        onCancel={() => setArchiveTarget(null)}
        onConfirm={() => {
          if (archiveTarget) handleToggleSoftDelete(archiveTarget, false);
        }}
      />
    </StaffLayout>
  );
}
