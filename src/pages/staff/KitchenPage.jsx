import { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, ChefHat, Flame, RefreshCw } from 'lucide-react';
import { BRAND } from '../../config/brand';
import { isSupabaseConfigured, supabase, SUPABASE_CONFIG_ERROR } from '../../lib/supabase';
import { useToast } from '../../contexts/ToastContext';
import { formatShortTime, translateSupabaseError } from '../../utils/format';
import StaffLayout from '../../components/layout/StaffLayout';
import StatusBadge from '../../components/ui/StatusBadge';
import { KpiSkeletonGrid } from '../../components/ui/Skeleton';
import ErrorState from '../../components/ui/ErrorState';
import EmptyState from '../../components/ui/EmptyState';

export default function KitchenPage() {
  const { showToast } = useToast();
  const [rawItems, setRawItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyKey, setBusyKey] = useState('');
  const [lastSyncedAt, setLastSyncedAt] = useState(null);

  useEffect(() => {
    document.title = `Dashboard Dapur | ${BRAND.name}`;
  }, []);

  const loadKitchenItems = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    setError('');

    if (!isSupabaseConfigured) {
      setError(SUPABASE_CONFIG_ERROR);
      setLoading(false);
      return;
    }

    try {
      const { data, error: fetchError } = await supabase
        .from('detail_pesanan')
        .select(
          'id, pesanan_id, batch_ke, jumlah, catatan, status_item, created_at, menu(nama), pesanan(id, kode_pesanan, nama_pelanggan, status_pesanan, sesi_meja(meja(nomor_meja)))'
        )
        .in('status_item', ['antre_dapur', 'diproses', 'siap'])
        .order('created_at', { ascending: true });

      if (fetchError) throw fetchError;
      setRawItems(data || []);
      setLastSyncedAt(new Date());
    } catch (err) {
      setError(translateSupabaseError(err, 'Gagal memuat papan antrean dapur.'));
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadKitchenItems({ silent: false });
  }, [loadKitchenItems]);

  // Auto-refresh layar dapur setiap 5 detik.
  useEffect(() => {
    if (!isSupabaseConfigured) return undefined;
    const pollId = window.setInterval(() => {
      loadKitchenItems({ silent: true });
    }, 5000);
    return () => window.clearInterval(pollId);
  }, [loadKitchenItems]);

  const columns = useMemo(() => {
    const map = new Map();

    rawItems.forEach((row) => {
      if (!row.pesanan) return;
      const key = `${row.pesanan_id}-${row.batch_ke}-${row.status_item}`;
      if (!map.has(key)) {
        map.set(key, {
          key,
          pesananId: row.pesanan_id,
          kodePesanan: row.pesanan.kode_pesanan,
          namaPelanggan: row.pesanan.nama_pelanggan,
          nomorMeja: row.pesanan.sesi_meja?.meja?.nomor_meja || '-',
          batchKe: Number(row.batch_ke || 1),
          statusItem: row.status_item,
          createdAt: row.created_at,
          items: [],
        });
      }
      map.get(key).items.push({
        id: row.id,
        namaMenu: row.menu?.nama || 'Menu',
        jumlah: row.jumlah,
        catatan: row.catatan,
      });
    });

    const allTickets = Array.from(map.values());
    return {
      antre: allTickets.filter((t) => t.statusItem === 'antre_dapur'),
      diproses: allTickets.filter((t) => t.statusItem === 'diproses'),
      siap: allTickets.filter((t) => t.statusItem === 'siap'),
    };
  }, [rawItems]);

  async function handleAdvanceBatch(ticket, targetStatus) {
    setBusyKey(ticket.key);
    try {
      const { error: rpcError } = await supabase.rpc('update_kitchen_batch_status', {
        p_pesanan_id: ticket.pesananId,
        p_batch_ke: ticket.batchKe,
        p_target_status: targetStatus,
      });

      if (rpcError) throw rpcError;

      showToast(
        targetStatus === 'diproses'
          ? `Meja ${ticket.nomorMeja} (Batch ${ticket.batchKe}) mulai dimasak.`
          : `Meja ${ticket.nomorMeja} (Batch ${ticket.batchKe}) ditandai Siap Diantar.`,
        'success'
      );
      await loadKitchenItems({ silent: true });
    } catch (err) {
      showToast(translateSupabaseError(err, 'Gagal memperbarui status dapur.'), 'error');
    } finally {
      setBusyKey('');
    }
  }

  function renderColumn(title, count, tone, tickets, actionConfig) {
    return (
      <section className="flex flex-col rounded-xl border border-[#E8E1D5] bg-[#F3EDE2] p-4">
        <div className="mb-3 flex items-center justify-between gap-2 border-b border-[#E8E1D5] pb-3">
          <h2 className="text-sm font-bold text-[#2C1E1A]">{title}</h2>
          <StatusBadge label={`${count} tiket`} tone={tone} />
        </div>

        {tickets.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#E8E1D5] bg-white/70 p-6 text-center text-xs text-[#6B5B53]">
            Tidak ada antrean pada kolom ini.
          </div>
        ) : (
          <div className="space-y-3">
            {tickets.map((ticket) => {
              const isBusy = busyKey === ticket.key;
              return (
                <article
                  key={ticket.key}
                  className="rounded-xl border border-[#E8E1D5] bg-white p-4 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-lg bg-[#2C1E1A] px-2 py-0.5 text-xs font-bold text-white">
                          Meja {ticket.nomorMeja}
                        </span>
                        {ticket.batchKe > 1 ? (
                          <StatusBadge label={`Batch ${ticket.batchKe} (Tambahan)`} tone="gold" />
                        ) : (
                          <StatusBadge label="Batch 1" tone="neutral" />
                        )}
                      </div>
                      <p className="mt-1.5 text-xs font-bold text-[#2C1E1A] tabular-nums">
                        {ticket.kodePesanan}
                      </p>
                      <p className="text-xs text-[#6B5B53]">
                        {ticket.namaPelanggan} &bull; {formatShortTime(ticket.createdAt)}
                      </p>
                    </div>
                  </div>

                  <ul className="mt-3 space-y-2 border-t border-[#E8E1D5] pt-3 text-sm">
                    {ticket.items.map((item) => (
                      <li key={item.id}>
                        <p className="font-semibold text-[#2C1E1A]">
                          <span className="tabular-nums">{item.jumlah}x</span> {item.namaMenu}
                        </p>
                        {item.catatan && (
                          <p className="mt-1 rounded-lg border border-[#FCD34D] bg-[#FEF3C7] px-2.5 py-1 text-xs font-medium text-[#92400E]">
                            Catatan: {item.catatan}
                          </p>
                        )}
                      </li>
                    ))}
                  </ul>

                  {actionConfig && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleAdvanceBatch(ticket, actionConfig.targetStatus)}
                      className={`mt-4 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold text-white transition-colors disabled:opacity-60 ${actionConfig.buttonClass}`}
                    >
                      <actionConfig.Icon className="h-4 w-4" aria-hidden="true" />
                      {isBusy ? 'Memperbarui...' : actionConfig.label}
                    </button>
                  )}

                  {!actionConfig && (
                    <div className="mt-4 rounded-xl border border-[#B7DFC2] bg-[#E6F4EA] px-3 py-2 text-center text-xs font-semibold text-[#1E5631]">
                      Menunggu Pelayan Mengantar ke Meja
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    );
  }

  const totalActiveTickets =
    columns.antre.length + columns.diproses.length + columns.siap.length;

  return (
    <StaffLayout
      title="Dashboard Dapur"
      subtitle={`Pembaruan otomatis tiap 5 detik. Membedakan pesanan awal dan batch tambahan.${
        lastSyncedAt ? ` Terakhir diperbarui ${lastSyncedAt.toLocaleTimeString('id-ID')}.` : ''
      }`}
      actions={
        <button
          type="button"
          onClick={() => loadKitchenItems({ silent: false })}
          disabled={loading}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#E8E1D5] bg-white px-4 text-sm font-semibold text-[#2C1E1A] hover:bg-[#F3EDE2]"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Segarkan
        </button>
      }
    >
      {loading && <KpiSkeletonGrid count={3} />}

      {!loading && error && (
        <ErrorState
          title="Papan dapur gagal dimuat"
          message={error}
          onRetry={() => loadKitchenItems({ silent: false })}
        />
      )}

      {!loading && !error && totalActiveTickets === 0 ? (
        <EmptyState
          icon={ChefHat}
          title="Antrean dapur sedang kosong"
          description="Pesanan yang sudah dikonfirmasi pembayarannya oleh kasir akan otomatis muncul di kolom Dibayar / Menunggu."
          actionLabel="Periksa Antrean Lagi"
          onAction={() => loadKitchenItems({ silent: false })}
        />
      ) : null}

      {!loading && !error && totalActiveTickets > 0 && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          {renderColumn('Dibayar / Menunggu', columns.antre.length, 'info', columns.antre, {
            targetStatus: 'diproses',
            label: 'Mulai Masak',
            Icon: Flame,
            buttonClass: 'bg-[#B85C38] hover:bg-[#9A4929]',
          })}

          {renderColumn('Diproses', columns.diproses.length, 'warning', columns.diproses, {
            targetStatus: 'siap',
            label: 'Tandai Siap',
            Icon: CheckCircle2,
            buttonClass: 'bg-[#1E5631] hover:bg-[#164225]',
          })}

          {renderColumn('Siap Diantar', columns.siap.length, 'success', columns.siap, null)}
        </div>
      )}
    </StaffLayout>
  );
}
