import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { QRCodeCanvas } from 'qrcode.react';
import { jsPDF } from 'jspdf';
import {
  Archive,
  Armchair,
  ExternalLink,
  KeyRound,
  Pencil,
  Plus,
  Printer,
  RefreshCw,
  RotateCcw,
  X,
} from 'lucide-react';
import { BRAND } from '../../config/brand';
import { isSupabaseConfigured, supabase, SUPABASE_CONFIG_ERROR } from '../../lib/supabase';
import { useToast } from '../../contexts/ToastContext';
import { getMejaStatusMeta, translateSupabaseError } from '../../utils/format';
import StaffLayout from '../../components/layout/StaffLayout';
import StatusBadge from '../../components/ui/StatusBadge';
import { KpiSkeletonGrid } from '../../components/ui/Skeleton';
import ErrorState from '../../components/ui/ErrorState';
import EmptyState from '../../components/ui/EmptyState';
import ConfirmModal from '../../components/ui/ConfirmModal';

function generateClientQrToken(nomorMeja) {
  const slug = nomorMeja
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '')
    .slice(0, 10);
  const rand = Math.random().toString(36).slice(2, 12);
  return `qr-${slug || 'meja'}-${rand}`;
}

function TableModal({ open, initialTable, onClose, onSaved }) {
  const { showToast } = useToast();
  const [nomorMeja, setNomorMeja] = useState('');
  const [kapasitas, setKapasitas] = useState('4');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    setNomorMeja(initialTable?.nomor_meja || '');
    setKapasitas(String(initialTable?.kapasitas || 4));
    setError('');
    window.setTimeout(() => inputRef.current?.focus(), 0);

    function onKeyDown(event) {
      if (event.key === 'Escape' && !saving) onClose();
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, initialTable, saving, onClose]);

  if (!open) return null;

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    if (!isSupabaseConfigured) {
      setError(SUPABASE_CONFIG_ERROR);
      return;
    }

    const cleanNomor = nomorMeja.trim();
    const parsedCap = Number(kapasitas);
    if (!cleanNomor) {
      setError('Nomor meja wajib diisi (contoh: M-09).');
      return;
    }
    if (!Number.isInteger(parsedCap) || parsedCap < 1 || parsedCap > 20) {
      setError('Kapasitas harus angka bulat antara 1 sampai 20 orang.');
      return;
    }

    setSaving(true);
    try {
      if (initialTable) {
        const { error: updateError } = await supabase
          .from('meja')
          .update({ nomor_meja: cleanNomor, kapasitas: parsedCap })
          .eq('id', initialTable.id);
        if (updateError) throw updateError;
        showToast(`Meja ${cleanNomor} berhasil diperbarui.`, 'success');
      } else {
        const { error: insertError } = await supabase.from('meja').insert({
          nomor_meja: cleanNomor,
          kapasitas: parsedCap,
          qr_token: generateClientQrToken(cleanNomor),
          status: 'kosong',
          is_active: true,
        });
        if (insertError) throw insertError;
        showToast(`Meja ${cleanNomor} beserta QR permanen berhasil dibuat.`, 'success');
      }
      onSaved();
      onClose();
    } catch (err) {
      setError(translateSupabaseError(err, 'Gagal menyimpan data meja.'));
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
        aria-labelledby="meja-modal-title"
        className="w-full max-w-md rounded-2xl border border-[#E8E1D5] bg-white p-6 shadow-sm"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 id="meja-modal-title" className="text-lg font-bold text-[#2C1E1A]">
            {initialTable ? `Ubah Meja ${initialTable.nomor_meja}` : 'Tambah Meja & QR Baru'}
          </h2>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label="Tutup modal meja"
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
          <div>
            <label htmlFor="meja-nomor" className="block text-sm font-semibold text-[#2C1E1A]">
              Nomor Meja
            </label>
            <input
              ref={inputRef}
              id="meja-nomor"
              type="text"
              value={nomorMeja}
              onChange={(e) => setNomorMeja(e.target.value)}
              placeholder="Contoh: M-09"
              className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#E8E1D5] bg-white px-3.5 text-sm text-[#2C1E1A]"
            />
          </div>

          <div>
            <label htmlFor="meja-kapasitas" className="block text-sm font-semibold text-[#2C1E1A]">
              Kapasitas Kursi (Orang)
            </label>
            <input
              id="meja-kapasitas"
              type="number"
              min={1}
              max={20}
              value={kapasitas}
              onChange={(e) => setKapasitas(e.target.value)}
              className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#E8E1D5] bg-white px-3.5 text-sm text-[#2C1E1A] tabular-nums"
            />
          </div>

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
              {saving ? 'Menyimpan...' : 'Simpan Meja'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function AdminTablesQrPage() {
  const { showToast } = useToast();
  const [tables, setTables] = useState([]);
  const [showInactive, setShowInactive] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTable, setEditingTable] = useState(null);
  const [regenTarget, setRegenTarget] = useState(null);
  const [archiveTarget, setArchiveTarget] = useState(null);
  const [busyId, setBusyId] = useState('');

  useEffect(() => {
    document.title = `Meja & QR Code | ${BRAND.name}`;
  }, []);

  const loadTables = useCallback(async () => {
    setLoading(true);
    setError('');
    if (!isSupabaseConfigured) {
      setError(SUPABASE_CONFIG_ERROR);
      setLoading(false);
      return;
    }

    try {
      const { data, error: fetchError } = await supabase
        .from('meja')
        .select('id, nomor_meja, kapasitas, qr_token, status, is_active')
        .order('is_active', { ascending: false })
        .order('nomor_meja', { ascending: true });

      if (fetchError) throw fetchError;
      setTables(data || []);
    } catch (err) {
      setError(translateSupabaseError(err, 'Gagal memuat data meja dan QR Code.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTables();
  }, [loadTables]);

  const visibleTables = tables.filter((t) => showInactive || t.is_active);
  const origin = typeof window !== 'undefined' ? window.location.origin : '';

  function handlePrintQrSticker(meja) {
    const canvas = document.getElementById(`qr-canvas-${meja.id}`);
    if (!canvas) {
      showToast('Kanvas QR belum siap. Silakan coba lagi.', 'error');
      return;
    }

    const imgData = canvas.toDataURL('image/png');
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: [105, 148] });

    doc.setFillColor(250, 247, 242);
    doc.rect(0, 0, 105, 148, 'F');

    doc.setDrawColor(232, 225, 213);
    doc.setLineWidth(0.6);
    doc.roundedRect(8, 8, 89, 132, 4, 4, 'S');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(44, 30, 26);
    doc.text(BRAND.name, 52.5, 22, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(107, 91, 83);
    doc.text('Pindai QR Code untuk Memesan Menu', 52.5, 28, { align: 'center' });

    doc.setFillColor(255, 255, 255);
    doc.roundedRect(22.5, 34, 60, 60, 3, 3, 'FD');
    doc.addImage(imgData, 'PNG', 26.5, 38, 52, 52);

    doc.setFillColor(184, 92, 56);
    doc.roundedRect(24, 102, 57, 13, 3, 3, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(15);
    doc.setTextColor(255, 255, 255);
    doc.text(`MEJA ${meja.nomor_meja}`, 52.5, 110.5, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(107, 91, 83);
    doc.text(`Kapasitas ${meja.kapasitas} orang`, 52.5, 123, { align: 'center' });
    doc.text('Tanpa login • Pesan langsung & bayar di kasir', 52.5, 129, { align: 'center' });

    doc.save(`stiker-qr-meja-${meja.nomor_meja}.pdf`);
    showToast(`Stiker QR PDF untuk Meja ${meja.nomor_meja} berhasil diunduh.`, 'success');
  }

  async function handleRegenerateQr() {
    if (!regenTarget) return;
    setBusyId(`regen-${regenTarget.id}`);
    try {
      const { error: rpcError } = await supabase.rpc('regenerate_table_qr_token', {
        p_meja_id: regenTarget.id,
      });
      if (rpcError) throw rpcError;
      showToast(
        `Token QR Meja ${regenTarget.nomor_meja} diperbarui. QR lama tidak lagi berlaku.`,
        'success'
      );
      setRegenTarget(null);
      await loadTables();
    } catch (err) {
      showToast(translateSupabaseError(err, 'Gagal mereset token QR.'), 'error');
    } finally {
      setBusyId('');
    }
  }

  async function handleToggleSoftDelete(meja, nextActive) {
    setBusyId(`soft-${meja.id}`);
    try {
      const { error: updateError } = await supabase
        .from('meja')
        .update({ is_active: nextActive })
        .eq('id', meja.id);
      if (updateError) throw updateError;
      showToast(
        nextActive
          ? `Meja ${meja.nomor_meja} diaktifkan kembali.`
          : `Meja ${meja.nomor_meja} dinonaktifkan (soft delete).`,
        'info'
      );
      setArchiveTarget(null);
      await loadTables();
    } catch (err) {
      showToast(translateSupabaseError(err, 'Gagal mengubah status aktif meja.'), 'error');
    } finally {
      setBusyId('');
    }
  }

  return (
    <StaffLayout
      title="Manajemen Meja & QR Code"
      subtitle="Kelola meja, cetak stiker QR permanen siap tempel (PDF), atau reset token QR demi keamanan."
      actions={
        <>
          <label className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#E8E1D5] bg-white px-3 text-xs font-semibold text-[#2C1E1A]">
            <input
              type="checkbox"
              checked={showInactive}
              onChange={(e) => setShowInactive(e.target.checked)}
              className="h-4 w-4 accent-[#B85C38]"
            />
            Tampilkan arsip
          </label>
          <button
            type="button"
            onClick={loadTables}
            disabled={loading}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#E8E1D5] bg-white px-4 text-sm font-semibold text-[#2C1E1A] hover:bg-[#F3EDE2]"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Segarkan
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingTable(null);
              setModalOpen(true);
            }}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#B85C38] px-4 text-sm font-semibold text-white hover:bg-[#9A4929]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Tambah Meja
          </button>
        </>
      }
    >
      {loading && <KpiSkeletonGrid count={4} />}

      {!loading && error && (
        <ErrorState title="Data meja gagal dimuat" message={error} onRetry={loadTables} />
      )}

      {!loading && !error && visibleTables.length === 0 && (
        <EmptyState
          icon={Armchair}
          title="Belum ada meja terdaftar"
          description="Tambahkan meja baru untuk menghasilkan QR Code pemesanan permanen."
          actionLabel="Tambah Meja"
          onAction={() => {
            setEditingTable(null);
            setModalOpen(true);
          }}
        />
      )}

      {!loading && !error && visibleTables.length > 0 && (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {visibleTables.map((meja) => {
            const statusMeta = getMejaStatusMeta(meja.status);
            const relativeUrl = `/pesan?meja=${meja.id}&token=${encodeURIComponent(meja.qr_token)}`;
            const fullUrl = `${origin}${relativeUrl}`;

            return (
              <article
                key={meja.id}
                className={`flex flex-col justify-between rounded-xl border bg-white p-5 shadow-sm ${
                  !meja.is_active ? 'border-[#E8E1D5] opacity-70' : 'border-[#E8E1D5]'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="text-base font-bold text-[#2C1E1A]">
                        Meja {meja.nomor_meja}
                      </h2>
                      <p className="text-xs text-[#6B5B53] tabular-nums">
                        Kapasitas {meja.kapasitas} orang
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <StatusBadge label={statusMeta.label} tone={statusMeta.tone} />
                      {!meja.is_active && <StatusBadge label="Nonaktif" tone="danger" />}
                    </div>
                  </div>

                  <div className="my-4 flex flex-col items-center rounded-xl border border-[#E8E1D5] bg-[#FAF7F2] p-3">
                    <QRCodeCanvas
                      id={`qr-canvas-${meja.id}`}
                      value={fullUrl}
                      size={140}
                      bgColor="#FFFFFF"
                      fgColor="#2C1E1A"
                      level="M"
                      marginSize={2}
                    />
                    <p className="mt-2 max-w-full truncate font-mono text-[11px] text-[#6B5B53]">
                      {meja.qr_token}
                    </p>
                  </div>
                </div>

                <div className="space-y-2">
                  <button
                    type="button"
                    disabled={!meja.is_active}
                    onClick={() => handlePrintQrSticker(meja)}
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#B85C38] px-3 text-xs font-semibold text-white hover:bg-[#9A4929] disabled:opacity-50"
                  >
                    <Printer className="h-4 w-4" aria-hidden="true" />
                    Cetak Stiker QR (PDF)
                  </button>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={!meja.is_active}
                      onClick={() => setRegenTarget(meja)}
                      className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#E8E1D5] bg-[#FAF7F2] px-2.5 text-xs font-semibold text-[#2C1E1A] hover:bg-[#F3EDE2] disabled:opacity-50"
                    >
                      <KeyRound className="h-3.5 w-3.5 text-[#9A4929]" aria-hidden="true" />
                      Reset QR
                    </button>

                    <Link
                      to={relativeUrl}
                      className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#E8E1D5] bg-white px-2.5 text-xs font-semibold text-[#2C1E1A] hover:bg-[#F3EDE2]"
                    >
                      <ExternalLink className="h-3.5 w-3.5 text-[#6B5B53]" aria-hidden="true" />
                      Uji Scan
                    </Link>
                  </div>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingTable(meja);
                        setModalOpen(true);
                      }}
                      className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#E8E1D5] bg-white px-3 text-xs font-semibold text-[#2C1E1A] hover:bg-[#F3EDE2]"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      Ubah
                    </button>

                    {meja.is_active ? (
                      <button
                        type="button"
                        onClick={() => setArchiveTarget(meja)}
                        aria-label={`Nonaktifkan Meja ${meja.nomor_meja}`}
                        className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#FCA5A5] bg-white text-[#991B1B] hover:bg-[#FEE2E2]"
                      >
                        <Archive className="h-4 w-4" aria-hidden="true" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={busyId === `soft-${meja.id}`}
                        onClick={() => handleToggleSoftDelete(meja, true)}
                        aria-label={`Aktifkan kembali Meja ${meja.nomor_meja}`}
                        className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#B7DFC2] bg-[#E6F4EA] text-[#1E5631]"
                      >
                        <RotateCcw className="h-4 w-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <TableModal
        open={modalOpen}
        initialTable={editingTable}
        onClose={() => setModalOpen(false)}
        onSaved={loadTables}
      />

      <ConfirmModal
        open={Boolean(regenTarget)}
        title={`Reset token QR Meja ${regenTarget?.nomor_meja || ''}?`}
        description="Token QR baru akan dibuat secara acak. Foto atau stiker QR lama meja ini langsung tidak berlaku lagi sehingga Anda perlu mencetak ulang stikernya."
        confirmLabel="Ya, Reset Token QR"
        loading={busyId === `regen-${regenTarget?.id}`}
        onCancel={() => setRegenTarget(null)}
        onConfirm={handleRegenerateQr}
      />

      <ConfirmModal
        open={Boolean(archiveTarget)}
        title={`Nonaktifkan Meja ${archiveTarget?.nomor_meja || ''}?`}
        description="Meja ini akan disembunyikan dari pemindaian QR (soft delete) tanpa menghapus riwayat transaksi sebelumnya."
        confirmLabel="Nonaktifkan Meja"
        loading={busyId === `soft-${archiveTarget?.id}`}
        onCancel={() => setArchiveTarget(null)}
        onConfirm={() => {
          if (archiveTarget) handleToggleSoftDelete(archiveTarget, false);
        }}
      />
    </StaffLayout>
  );
}
