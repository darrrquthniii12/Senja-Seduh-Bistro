import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import {
  Armchair,
  ClipboardList,
  Clock,
  LogIn,
  MapPin,
  Phone,
  QrCode,
  RefreshCw,
} from 'lucide-react';
import { BRAND } from '../config/brand';
import { isSupabaseConfigured, supabase, SUPABASE_CONFIG_ERROR } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import {
  getDefaultRouteForRole,
  getMejaStatusMeta,
  getRoleLabel,
  translateSupabaseError,
} from '../utils/format';
import { readStoredTableSession } from '../utils/tableSession';
import GuestLayout from '../components/layout/GuestLayout';
import ImageWithFallback from '../components/ui/ImageWithFallback';
import StatusBadge from '../components/ui/StatusBadge';
import ErrorState from '../components/ui/ErrorState';
import EmptyState from '../components/ui/EmptyState';

export default function HomePage() {
  const { user, role } = useAuth();
  const [tables, setTables] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [storedSession, setStoredSession] = useState(() => readStoredTableSession());

  useEffect(() => {
    document.title = `${BRAND.name} | Pemesanan QR Code Meja`;
    setStoredSession(readStoredTableSession());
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
        .eq('is_active', true)
        .order('nomor_meja', { ascending: true });

      if (fetchError) throw fetchError;
      setTables(data || []);
    } catch (err) {
      setError(translateSupabaseError(err, 'Gagal memuat daftar meja QR dari database.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTables();
  }, [loadTables]);

  const origin = typeof window !== 'undefined' ? window.location.origin : '';

  return (
    <GuestLayout>
      {storedSession && (
        <div className="border-b border-[#B7DFC2] bg-[#E6F4EA] px-4 py-3 text-sm text-[#1E5631]">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
            <p className="font-medium">
              Anda memiliki sesi aktif pada <strong>Meja {storedSession.nomor_meja}</strong>.
            </p>
            <div className="flex flex-wrap gap-2">
              <Link
                to="/pesan"
                className="inline-flex min-h-[44px] items-center rounded-xl bg-[#1E5631] px-4 text-xs font-semibold text-white hover:bg-[#164225]"
              >
                Buka Menu Meja {storedSession.nomor_meja}
              </Link>
              <Link
                to="/status"
                className="inline-flex min-h-[44px] items-center rounded-xl border border-[#1E5631]/30 bg-white px-4 text-xs font-semibold text-[#1E5631] hover:bg-[#FAF7F2]"
              >
                Pantau Status Pesanan
              </Link>
            </div>
          </div>
        </div>
      )}

      <section className="border-b border-[#E8E1D5]">
        <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-8 px-4 py-10 sm:px-6 md:py-16 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-6">
            <h1 className="font-display text-[clamp(2rem,4vw,3.2rem)] font-bold leading-[1.15] tracking-tight text-[#2C1E1A]">
              Pesan Menu Langsung dari QR Code Meja Anda
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-[#6B5B53]">
              {BRAND.tagline} Cukup pindai QR di meja tanpa perlu membuat akun, kirim pesanan
              dengan catatan khusus, bayar di kasir, dan pantau progres dapur secara berkala.
            </p>

            <div className="mt-5 flex items-center gap-2 text-sm font-medium text-[#2C1E1A]">
              <Clock className="h-4 w-4 shrink-0 text-[#9A4929]" aria-hidden="true" />
              <span>{BRAND.openingHours}</span>
            </div>

            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <a
                href="#simulasi-qr"
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#B85C38] px-6 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#9A4929]"
              >
                <QrCode className="h-4 w-4" aria-hidden="true" />
                Simulasi Scan QR Meja
              </a>
              <Link
                to={user && role ? getDefaultRouteForRole(role) : '/login'}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[#2C1E1A]/25 bg-white px-6 py-3 text-sm font-semibold text-[#2C1E1A] transition-colors hover:bg-[#F3EDE2]"
              >
                <LogIn className="h-4 w-4 text-[#9A4929]" aria-hidden="true" />
                {user && role ? `Buka Panel ${getRoleLabel(role)}` : 'Masuk Staf Operasional'}
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="overflow-hidden rounded-2xl border border-[#E8E1D5] bg-white shadow-sm">
              <ImageWithFallback
                src={BRAND.heroImage}
                alt={BRAND.heroImageAlt}
                width={1200}
                height={900}
                priority
                className="aspect-[4/3] w-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      <section id="simulasi-qr" className="mx-auto max-w-6xl px-4 py-12 sm:px-6 md:py-16">
        <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#2C1E1A] sm:text-3xl">
              Simulasi Meja QR Code
            </h2>
            <p className="mt-1.5 max-w-2xl text-sm text-[#6B5B53]">
              Pilih salah satu meja di bawah ini untuk mencoba langsung pengalaman pindai QR di
              browser, atau pindai kode QR pada kartu meja menggunakan kamera ponsel.
            </p>
          </div>
          <button
            type="button"
            onClick={loadTables}
            disabled={loading}
            className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-xl border border-[#E8E1D5] bg-white px-4 text-sm font-semibold text-[#2C1E1A] hover:bg-[#F3EDE2]"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Segarkan Meja
          </button>
        </div>

        {loading && (
          <div
            role="status"
            aria-label="Memuat daftar meja QR"
            className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4"
          >
            <span className="sr-only">Memuat daftar meja QR...</span>
            {[1, 2, 3, 4].map((idx) => (
              <div key={idx} className="h-64 animate-pulse rounded-2xl border border-[#E8E1D5] bg-white" />
            ))}
          </div>
        )}

        {!loading && error && (
          <ErrorState
            title="Daftar meja QR belum dapat dimuat"
            message={error}
            onRetry={loadTables}
          />
        )}

        {!loading && !error && tables.length === 0 && (
          <EmptyState
            icon={Armchair}
            title="Belum ada meja aktif"
            description="Pastikan skema 9 tabel supabase/schema.sql telah dijalankan di Supabase SQL Editor."
            actionLabel="Coba Muat Ulang"
            onAction={loadTables}
          />
        )}

        {!loading && !error && tables.length > 0 && (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {tables.map((meja) => {
              const statusMeta = getMejaStatusMeta(meja.status);
              const relativeTarget = `/pesan?meja=${meja.id}&token=${encodeURIComponent(
                meja.qr_token
              )}`;
              const fullQrUrl = `${origin}${relativeTarget}`;

              return (
                <article
                  key={meja.id}
                  className="flex flex-col justify-between rounded-2xl border border-[#E8E1D5] bg-white p-5 shadow-sm"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-base font-bold text-[#2C1E1A]">
                          Meja {meja.nomor_meja}
                        </h3>
                        <p className="text-xs text-[#6B5B53] tabular-nums">
                          Kapasitas {meja.kapasitas} orang
                        </p>
                      </div>
                      <StatusBadge label={statusMeta.label} tone={statusMeta.tone} />
                    </div>

                    <div className="my-4 flex justify-center rounded-xl border border-[#E8E1D5] bg-[#FAF7F2] p-3">
                      <QRCodeSVG
                        value={fullQrUrl}
                        size={112}
                        bgColor="#FAF7F2"
                        fgColor="#2C1E1A"
                        level="M"
                      />
                    </div>
                  </div>

                  <Link
                    to={relativeTarget}
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#B85C38] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#9A4929]"
                  >
                    <QrCode className="h-4 w-4" aria-hidden="true" />
                    Coba Scan Meja {meja.nomor_meja}
                  </Link>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section className="border-t border-[#E8E1D5] bg-white">
        <div className="mx-auto grid max-w-6xl grid-cols-1 gap-8 px-4 py-12 sm:px-6 md:py-16 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <h2 className="font-display text-2xl font-bold text-[#2C1E1A] sm:text-3xl">
              Alur Pemesanan Cepat dan Transparan
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#6B5B53] sm:text-base">
              Pindai QR permanen di meja untuk membuka sesi meja aktif tanpa login. Pilih hidangan
              beserta catatan khusus per item, kirim pesanan, lalu selesaikan pembayaran di kasir
              dalam 15 menit. Setelah dibayar, pesanan langsung masuk ke layar dapur, diantar oleh
              pelayan saat siap, dan Anda dapat menambah pesanan batch baru kapan saja selama sesi
              meja masih berlangsung.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                to="/status"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#E8E1D5] bg-[#FAF7F2] px-5 text-sm font-semibold text-[#2C1E1A] hover:bg-[#F3EDE2]"
              >
                <ClipboardList className="h-4 w-4 text-[#9A4929]" aria-hidden="true" />
                Lacak Status Pesanan
              </Link>
              <Link
                to="/login"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#E8E1D5] bg-white px-5 text-sm font-semibold text-[#2C1E1A] hover:bg-[#F3EDE2]"
              >
                Masuk sebagai Staf
              </Link>
            </div>
          </div>

          <div className="rounded-2xl border border-[#E8E1D5] bg-[#F3EDE2] p-6 lg:col-span-5">
            <h3 className="text-base font-bold text-[#2C1E1A]">Informasi Kunjungan</h3>
            <dl className="mt-4 space-y-3.5 text-sm">
              <div className="flex items-start gap-3">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#9A4929]" aria-hidden="true" />
                <div>
                  <dt className="font-semibold text-[#2C1E1A]">Jam Operasional</dt>
                  <dd className="text-[#6B5B53]">{BRAND.openingHours}</dd>
                  <dd className="text-xs text-[#6B5B53]">{BRAND.lastOrderNote}</dd>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#9A4929]" aria-hidden="true" />
                <div>
                  <dt className="font-semibold text-[#2C1E1A]">Lokasi</dt>
                  <dd className="text-[#6B5B53]">{BRAND.address}</dd>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Phone className="mt-0.5 h-4 w-4 shrink-0 text-[#9A4929]" aria-hidden="true" />
                <div>
                  <dt className="font-semibold text-[#2C1E1A]">Kontak Bistro</dt>
                  <dd className="text-[#6B5B53]">{BRAND.phone}</dd>
                </div>
              </div>
            </dl>
          </div>
        </div>
      </section>
    </GuestLayout>
  );
}
