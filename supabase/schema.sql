-- Skema Database PostgreSQL Final (9 Tabel):
-- Sistem Informasi Manajemen Pemesanan Menu Restoran/Kafe dengan QR Code Meja,
-- Pemantauan Status Pesanan Dapur, dan Laporan Penjualan Berbasis Web
-- Jalankan seluruh isi file ini satu kali di Supabase SQL Editor.

-- 0. Pembersihan Objek Skema Lama & Objek Sebelumnya (Idempoten)

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

DROP VIEW IF EXISTS public.v_daily_sales CASCADE;
DROP VIEW IF EXISTS public.v_best_selling_menus CASCADE;
DROP VIEW IF EXISTS public.v_laporan_penjualan_harian CASCADE;
DROP VIEW IF EXISTS public.v_menu_terlaris CASCADE;

DROP FUNCTION IF EXISTS public.handle_new_user() CASCADE;
DROP FUNCTION IF EXISTS public.is_admin() CASCADE;
DROP FUNCTION IF EXISTS public.get_staff_role() CASCADE;
DROP FUNCTION IF EXISTS public.fn_decrease_menu_stock() CASCADE;
DROP FUNCTION IF EXISTS public.fn_restore_menu_stock_on_cancel() CASCADE;
DROP FUNCTION IF EXISTS public.create_order_with_items(TEXT, BIGINT, TEXT, JSONB) CASCADE;
DROP FUNCTION IF EXISTS public.get_reserved_table_ids(DATE, TIME) CASCADE;
DROP FUNCTION IF EXISTS public.check_lazy_expiration() CASCADE;
DROP FUNCTION IF EXISTS public.open_or_join_table_session(BIGINT, TEXT) CASCADE;
DROP FUNCTION IF EXISTS public.submit_qr_order(TEXT, TEXT, JSONB) CASCADE;
DROP FUNCTION IF EXISTS public.add_batch_order(BIGINT, TEXT, JSONB) CASCADE;
DROP FUNCTION IF EXISTS public.get_session_orders(TEXT) CASCADE;
DROP FUNCTION IF EXISTS public.confirm_payment(BIGINT, TEXT, NUMERIC) CASCADE;
DROP FUNCTION IF EXISTS public.cancel_order_by_cashier(BIGINT, TEXT) CASCADE;
DROP FUNCTION IF EXISTS public.update_kitchen_batch_status(BIGINT, INTEGER, TEXT) CASCADE;
DROP FUNCTION IF EXISTS public.mark_order_delivered(BIGINT) CASCADE;
DROP FUNCTION IF EXISTS public.complete_table_session(BIGINT) CASCADE;
DROP FUNCTION IF EXISTS public.regenerate_table_qr_token(BIGINT) CASCADE;

DROP TABLE IF EXISTS public.log_pesanan CASCADE;
DROP TABLE IF EXISTS public.detail_pesanan CASCADE;
DROP TABLE IF EXISTS public.pembayaran CASCADE;
DROP TABLE IF EXISTS public.pesanan CASCADE;
DROP TABLE IF EXISTS public.sesi_meja CASCADE;
DROP TABLE IF EXISTS public.meja CASCADE;
DROP TABLE IF EXISTS public.menu CASCADE;
DROP TABLE IF EXISTS public.kategori CASCADE;
DROP TABLE IF EXISTS public.order_items CASCADE;
DROP TABLE IF EXISTS public.orders CASCADE;
DROP TABLE IF EXISTS public.reservations CASCADE;
DROP TABLE IF EXISTS public.tables CASCADE;
DROP TABLE IF EXISTS public.menus CASCADE;
DROP TABLE IF EXISTS public.categories CASCADE;
DROP TABLE IF EXISTS public.users CASCADE;

-- 1. Sembilan Tabel Inti

CREATE TABLE public.users (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  nama TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL DEFAULT 'kasir' CHECK (role IN ('admin', 'kasir', 'dapur', 'pelayan')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.kategori (
  id BIGSERIAL PRIMARY KEY,
  nama_kategori TEXT NOT NULL UNIQUE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE public.menu (
  id BIGSERIAL PRIMARY KEY,
  kategori_id BIGINT NOT NULL REFERENCES public.kategori(id) ON DELETE RESTRICT,
  nama TEXT NOT NULL,
  harga NUMERIC(12, 2) NOT NULL CHECK (harga >= 0),
  deskripsi TEXT,
  foto TEXT,
  status_tersedia BOOLEAN NOT NULL DEFAULT TRUE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.meja (
  id BIGSERIAL PRIMARY KEY,
  nomor_meja TEXT NOT NULL UNIQUE,
  kapasitas INTEGER NOT NULL CHECK (kapasitas > 0),
  qr_token TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'kosong' CHECK (status IN ('kosong', 'terisi')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE public.sesi_meja (
  id BIGSERIAL PRIMARY KEY,
  meja_id BIGINT NOT NULL REFERENCES public.meja(id) ON DELETE RESTRICT,
  session_token TEXT NOT NULL UNIQUE,
  waktu_buka TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  waktu_tutup TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'aktif' CHECK (status IN ('aktif', 'selesai'))
);

-- Pastikan maksimal satu sesi aktif per meja pada waktu yang sama.
CREATE UNIQUE INDEX idx_sesi_meja_satu_aktif
  ON public.sesi_meja (meja_id)
  WHERE status = 'aktif';

CREATE TABLE public.pesanan (
  id BIGSERIAL PRIMARY KEY,
  kode_pesanan TEXT NOT NULL UNIQUE,
  sesi_id BIGINT NOT NULL REFERENCES public.sesi_meja(id) ON DELETE RESTRICT,
  nama_pelanggan TEXT NOT NULL,
  tanggal DATE NOT NULL DEFAULT (NOW() AT TIME ZONE 'Asia/Jakarta')::DATE,
  expired_at TIMESTAMPTZ,
  total NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (total >= 0),
  status_pesanan TEXT NOT NULL DEFAULT 'Menunggu Pembayaran' CHECK (
    status_pesanan IN (
      'Menunggu Pembayaran',
      'Dibayar',
      'Diproses',
      'Siap',
      'Diantar',
      'Selesai',
      'Dibatalkan',
      'Kedaluwarsa'
    )
  ),
  status_bayar TEXT NOT NULL DEFAULT 'belum_bayar' CHECK (
    status_bayar IN ('belum_bayar', 'sebagian', 'lunas', 'refund')
  ),
  alasan_batal TEXT,
  dibatalkan_oleh UUID REFERENCES public.users(id) ON DELETE SET NULL,
  waktu_batal TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.pembayaran (
  id BIGSERIAL PRIMARY KEY,
  pesanan_id BIGINT NOT NULL REFERENCES public.pesanan(id) ON DELETE CASCADE,
  kasir_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  jenis TEXT NOT NULL CHECK (jenis IN ('awal', 'tambahan')),
  metode TEXT NOT NULL CHECK (metode IN ('tunai', 'simulasi_non_tunai')),
  total_tagihan NUMERIC(12, 2) NOT NULL CHECK (total_tagihan >= 0),
  uang_diterima NUMERIC(12, 2) NOT NULL CHECK (uang_diterima >= 0),
  kembalian NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (kembalian >= 0),
  status_pembayaran TEXT NOT NULL DEFAULT 'lunas' CHECK (status_pembayaran IN ('lunas', 'refund')),
  waktu_bayar TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.detail_pesanan (
  id BIGSERIAL PRIMARY KEY,
  pesanan_id BIGINT NOT NULL REFERENCES public.pesanan(id) ON DELETE CASCADE,
  menu_id BIGINT NOT NULL REFERENCES public.menu(id) ON DELETE RESTRICT,
  pembayaran_id BIGINT REFERENCES public.pembayaran(id) ON DELETE SET NULL,
  batch_ke INTEGER NOT NULL DEFAULT 1 CHECK (batch_ke > 0),
  jumlah INTEGER NOT NULL CHECK (jumlah > 0),
  harga_satuan NUMERIC(12, 2) NOT NULL CHECK (harga_satuan >= 0),
  subtotal NUMERIC(12, 2) NOT NULL CHECK (subtotal >= 0),
  catatan TEXT,
  status_item TEXT NOT NULL DEFAULT 'menunggu_bayar' CHECK (
    status_item IN (
      'menunggu_bayar',
      'antre_dapur',
      'diproses',
      'siap',
      'diantar',
      'dibatalkan',
      'kedaluwarsa'
    )
  ),
  expired_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.log_pesanan (
  id BIGSERIAL PRIMARY KEY,
  pesanan_id BIGINT NOT NULL REFERENCES public.pesanan(id) ON DELETE CASCADE,
  ip_address TEXT,
  session_token TEXT,
  waktu TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  keterangan TEXT NOT NULL
);

-- Indeks pendukung operasional real-time & laporan
CREATE INDEX idx_menu_kategori ON public.menu (kategori_id);
CREATE INDEX idx_sesi_meja_status ON public.sesi_meja (status, meja_id);
CREATE INDEX idx_pesanan_sesi_created ON public.pesanan (sesi_id, created_at DESC);
CREATE INDEX idx_pesanan_status ON public.pesanan (status_pesanan, created_at DESC);
CREATE INDEX idx_pesanan_tanggal ON public.pesanan (tanggal DESC);
CREATE INDEX idx_detail_pesanan_pesanan ON public.detail_pesanan (pesanan_id, batch_ke);
CREATE INDEX idx_detail_pesanan_status ON public.detail_pesanan (status_item);
CREATE INDEX idx_pembayaran_waktu ON public.pembayaran (waktu_bayar DESC);
CREATE INDEX idx_pembayaran_pesanan ON public.pembayaran (pesanan_id);
CREATE INDEX idx_log_pesanan_session_waktu ON public.log_pesanan (session_token, waktu DESC);

-- 2. Fungsi Helper Role & Auth Trigger (Kompatibel Email + Google OAuth)

CREATE OR REPLACE FUNCTION public.get_staff_role()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT u.role
  FROM public.users u
  WHERE u.id = auth.uid()
    AND u.is_active = TRUE
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.users (id, nama, email, role, is_active)
  VALUES (
    NEW.id,
    COALESCE(
      NULLIF(TRIM(NEW.raw_user_meta_data ->> 'full_name'), ''),
      NULLIF(TRIM(NEW.raw_user_meta_data ->> 'name'), ''),
      split_part(NEW.email, '@', 1)
    ),
    NEW.email,
    'kasir',
    TRUE
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- Backfill akun auth.users yang sudah terdaftar sebelumnya ke tabel public.users yang baru.
INSERT INTO public.users (id, nama, email, role, is_active)
SELECT
  au.id,
  COALESCE(
    NULLIF(TRIM(au.raw_user_meta_data ->> 'full_name'), ''),
    NULLIF(TRIM(au.raw_user_meta_data ->> 'name'), ''),
    split_part(au.email, '@', 1)
  ),
  au.email,
  'kasir',
  TRUE
FROM auth.users au
ON CONFLICT (id) DO NOTHING;

-- 3. Fungsi RPC Keamanan DBMS (SECURITY DEFINER)

-- 3.1 Lazy Expiration: kedaluwarsa otomatis 15 menit tanpa membatalkan batch awal yang sudah lunas.
CREATE OR REPLACE FUNCTION public.check_lazy_expiration()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_expired_orders INTEGER := 0;
  v_expired_items INTEGER := 0;
  v_order RECORD;
  v_batch_order RECORD;
  v_new_total NUMERIC(12, 2);
  v_unpaid_count INTEGER;
  v_paid_count INTEGER;
BEGIN
  FOR v_order IN
    SELECT p.id, sm.session_token
    FROM public.pesanan p
    JOIN public.sesi_meja sm ON sm.id = p.sesi_id
    WHERE p.status_pesanan = 'Menunggu Pembayaran'
      AND p.expired_at IS NOT NULL
      AND p.expired_at < NOW()
    FOR UPDATE OF p
  LOOP
    UPDATE public.pesanan
    SET status_pesanan = 'Kedaluwarsa'
    WHERE id = v_order.id;

    UPDATE public.detail_pesanan
    SET status_item = 'kedaluwarsa'
    WHERE pesanan_id = v_order.id
      AND status_item = 'menunggu_bayar';

    INSERT INTO public.log_pesanan (pesanan_id, session_token, keterangan)
    VALUES (
      v_order.id,
      v_order.session_token,
      'Pesanan kedaluwarsa otomatis melewati batas waktu 15 menit.'
    );

    v_expired_orders := v_expired_orders + 1;
  END LOOP;

  -- Kedaluwarsakan hanya item batch tambahan yang belum dibayar melewati expired_at.
  FOR v_batch_order IN
    SELECT DISTINCT dp.pesanan_id, sm.session_token
    FROM public.detail_pesanan dp
    JOIN public.pesanan p ON p.id = dp.pesanan_id
    JOIN public.sesi_meja sm ON sm.id = p.sesi_id
    WHERE dp.status_item = 'menunggu_bayar'
      AND dp.expired_at IS NOT NULL
      AND dp.expired_at < NOW()
      AND p.status_pesanan NOT IN ('Menunggu Pembayaran', 'Kedaluwarsa', 'Dibatalkan')
  LOOP
    UPDATE public.detail_pesanan
    SET status_item = 'kedaluwarsa'
    WHERE pesanan_id = v_batch_order.pesanan_id
      AND status_item = 'menunggu_bayar'
      AND expired_at IS NOT NULL
      AND expired_at < NOW();

    GET DIAGNOSTICS v_expired_items = ROW_COUNT;

    SELECT
      COALESCE(SUM(subtotal) FILTER (WHERE status_item NOT IN ('dibatalkan', 'kedaluwarsa')), 0),
      COUNT(*) FILTER (WHERE status_item = 'menunggu_bayar'),
      COUNT(*) FILTER (WHERE pembayaran_id IS NOT NULL AND status_item NOT IN ('dibatalkan', 'kedaluwarsa'))
    INTO v_new_total, v_unpaid_count, v_paid_count
    FROM public.detail_pesanan
    WHERE pesanan_id = v_batch_order.pesanan_id;

    UPDATE public.pesanan
    SET
      total = v_new_total,
      status_bayar = CASE
        WHEN v_unpaid_count = 0 AND v_paid_count > 0 THEN 'lunas'
        ELSE status_bayar
      END
    WHERE id = v_batch_order.pesanan_id;

    INSERT INTO public.log_pesanan (pesanan_id, session_token, keterangan)
    VALUES (
      v_batch_order.pesanan_id,
      v_batch_order.session_token,
      'Item batch tambahan kedaluwarsa otomatis; batch awal yang sudah lunas tetap aktif.'
    );
  END LOOP;

  RETURN v_expired_orders + v_expired_items;
END;
$$;

GRANT EXECUTE ON FUNCTION public.check_lazy_expiration() TO anon, authenticated;

-- 3.2 Buka atau gabung sesi meja lewat QR permanen.
CREATE OR REPLACE FUNCTION public.open_or_join_table_session(
  p_meja_id BIGINT,
  p_qr_token TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_meja RECORD;
  v_sesi RECORD;
  v_new_token TEXT;
BEGIN
  PERFORM public.check_lazy_expiration();

  SELECT id, nomor_meja, kapasitas, qr_token, status, is_active
  INTO v_meja
  FROM public.meja
  WHERE id = p_meja_id
    AND is_active = TRUE
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Meja tidak ditemukan atau sedang nonaktif.';
  END IF;

  IF TRIM(COALESCE(p_qr_token, '')) <> v_meja.qr_token THEN
    RAISE EXCEPTION 'QR Code meja tidak valid atau sudah diperbarui oleh admin. Silakan pindai ulang QR di meja.';
  END IF;

  SELECT id, meja_id, session_token, waktu_buka, status
  INTO v_sesi
  FROM public.sesi_meja
  WHERE meja_id = v_meja.id
    AND status = 'aktif'
  LIMIT 1;

  IF FOUND THEN
    IF v_meja.status <> 'terisi' THEN
      UPDATE public.meja SET status = 'terisi' WHERE id = v_meja.id;
    END IF;

    RETURN jsonb_build_object(
      'sesi_id', v_sesi.id,
      'meja_id', v_meja.id,
      'nomor_meja', v_meja.nomor_meja,
      'kapasitas', v_meja.kapasitas,
      'session_token', v_sesi.session_token,
      'waktu_buka', v_sesi.waktu_buka,
      'status', v_sesi.status,
      'is_new', FALSE
    );
  END IF;

  v_new_token := md5(gen_random_uuid()::TEXT || clock_timestamp()::TEXT || v_meja.id::TEXT);

  INSERT INTO public.sesi_meja (meja_id, session_token, status)
  VALUES (v_meja.id, v_new_token, 'aktif')
  RETURNING id, meja_id, session_token, waktu_buka, status
  INTO v_sesi;

  UPDATE public.meja
  SET status = 'terisi'
  WHERE id = v_meja.id;

  RETURN jsonb_build_object(
    'sesi_id', v_sesi.id,
    'meja_id', v_meja.id,
    'nomor_meja', v_meja.nomor_meja,
    'kapasitas', v_meja.kapasitas,
    'session_token', v_sesi.session_token,
    'waktu_buka', v_sesi.waktu_buka,
    'status', v_sesi.status,
    'is_new', TRUE
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.open_or_join_table_session(BIGINT, TEXT) TO anon, authenticated;

-- 3.3 Kirim Pesanan QR Awal (Anti-Fake Order: maks 2 pesanan menunggu bayar & cooldown 30 detik).
CREATE OR REPLACE FUNCTION public.submit_qr_order(
  p_session_token TEXT,
  p_nama_pelanggan TEXT,
  p_items JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_sesi RECORD;
  v_pending_count INTEGER;
  v_last_submit TIMESTAMPTZ;
  v_wait_seconds INTEGER;
  v_item JSONB;
  v_menu RECORD;
  v_menu_id BIGINT;
  v_jumlah INTEGER;
  v_catatan TEXT;
  v_subtotal NUMERIC(12, 2);
  v_total NUMERIC(12, 2) := 0;
  v_expired_at TIMESTAMPTZ := NOW() + INTERVAL '15 minutes';
  v_kode TEXT;
  v_pesanan_id BIGINT;
  v_clean_name TEXT;
BEGIN
  PERFORM public.check_lazy_expiration();

  SELECT sm.id, sm.meja_id, sm.session_token, sm.status, m.nomor_meja
  INTO v_sesi
  FROM public.sesi_meja sm
  JOIN public.meja m ON m.id = sm.meja_id
  WHERE sm.session_token = TRIM(COALESCE(p_session_token, ''))
    AND sm.status = 'aktif'
  FOR UPDATE OF sm;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Sesi meja sudah ditutup atau tidak valid. Silakan pindai ulang QR Code di meja Anda.';
  END IF;

  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Keranjang pesanan tidak boleh kosong.';
  END IF;

  SELECT COUNT(*)
  INTO v_pending_count
  FROM public.pesanan
  WHERE sesi_id = v_sesi.id
    AND status_pesanan = 'Menunggu Pembayaran';

  IF v_pending_count >= 2 THEN
    RAISE EXCEPTION 'Maksimal 2 pesanan berstatus Menunggu Pembayaran per meja telah tercapai. Silakan selesaikan pembayaran di kasir terlebih dahulu.';
  END IF;

  SELECT MAX(waktu)
  INTO v_last_submit
  FROM public.log_pesanan
  WHERE session_token = v_sesi.session_token
    AND keterangan LIKE 'Kirim pesanan%';

  IF v_last_submit IS NOT NULL AND v_last_submit > NOW() - INTERVAL '30 seconds' THEN
    v_wait_seconds := CEIL(EXTRACT(EPOCH FROM ((v_last_submit + INTERVAL '30 seconds') - NOW())))::INTEGER;
    RAISE EXCEPTION 'Mohon tunggu % detik sebelum mengirim pesanan berikutnya.', GREATEST(v_wait_seconds, 1);
  END IF;

  v_clean_name := COALESCE(NULLIF(TRIM(COALESCE(p_nama_pelanggan, '')), ''), 'Tamu Meja ' || v_sesi.nomor_meja);

  LOOP
    v_kode := 'SSB-' || to_char(NOW() AT TIME ZONE 'Asia/Jakarta', 'YYMMDD') || '-' || LPAD((FLOOR(RANDOM() * 9000 + 1000))::INTEGER::TEXT, 4, '0');
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.pesanan WHERE kode_pesanan = v_kode);
  END LOOP;

  INSERT INTO public.pesanan (
    kode_pesanan,
    sesi_id,
    nama_pelanggan,
    tanggal,
    expired_at,
    total,
    status_pesanan,
    status_bayar
  )
  VALUES (
    v_kode,
    v_sesi.id,
    v_clean_name,
    (NOW() AT TIME ZONE 'Asia/Jakarta')::DATE,
    v_expired_at,
    0,
    'Menunggu Pembayaran',
    'belum_bayar'
  )
  RETURNING id INTO v_pesanan_id;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_menu_id := (v_item ->> 'menu_id')::BIGINT;
    v_jumlah := (v_item ->> 'jumlah')::INTEGER;
    v_catatan := NULLIF(TRIM(COALESCE(v_item ->> 'catatan', '')), '');

    IF v_menu_id IS NULL OR v_jumlah IS NULL OR v_jumlah <= 0 THEN
      RAISE EXCEPTION 'Format item pesanan tidak valid.';
    END IF;

    SELECT id, nama, harga, status_tersedia, is_active
    INTO v_menu
    FROM public.menu
    WHERE id = v_menu_id;

    IF NOT FOUND OR NOT v_menu.is_active THEN
      RAISE EXCEPTION 'Salah satu menu yang dipilih sudah tidak tersedia.';
    END IF;

    IF NOT v_menu.status_tersedia THEN
      RAISE EXCEPTION 'Menu "%" saat ini sedang habis.', v_menu.nama;
    END IF;

    v_subtotal := v_menu.harga * v_jumlah;
    v_total := v_total + v_subtotal;

    INSERT INTO public.detail_pesanan (
      pesanan_id,
      menu_id,
      pembayaran_id,
      batch_ke,
      jumlah,
      harga_satuan,
      subtotal,
      catatan,
      status_item,
      expired_at
    )
    VALUES (
      v_pesanan_id,
      v_menu.id,
      NULL,
      1,
      v_jumlah,
      v_menu.harga,
      v_subtotal,
      v_catatan,
      'menunggu_bayar',
      v_expired_at
    );
  END LOOP;

  UPDATE public.pesanan
  SET total = v_total
  WHERE id = v_pesanan_id;

  INSERT INTO public.log_pesanan (pesanan_id, session_token, keterangan)
  VALUES (v_pesanan_id, v_sesi.session_token, 'Kirim pesanan awal (Batch 1) oleh ' || v_clean_name);

  RETURN jsonb_build_object(
    'pesanan_id', v_pesanan_id,
    'kode_pesanan', v_kode,
    'total', v_total,
    'expired_at', v_expired_at
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.submit_qr_order(TEXT, TEXT, JSONB) TO anon, authenticated;

-- 3.4 Tambah Batch Pesanan (Tanpa Mengganggu Batch Awal yang Sudah Lunas).
CREATE OR REPLACE FUNCTION public.add_batch_order(
  p_pesanan_id BIGINT,
  p_session_token TEXT,
  p_items JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_pesanan RECORD;
  v_last_submit TIMESTAMPTZ;
  v_wait_seconds INTEGER;
  v_next_batch INTEGER;
  v_item JSONB;
  v_menu RECORD;
  v_menu_id BIGINT;
  v_jumlah INTEGER;
  v_catatan TEXT;
  v_subtotal NUMERIC(12, 2);
  v_added_total NUMERIC(12, 2) := 0;
  v_new_total NUMERIC(12, 2);
  v_expired_at TIMESTAMPTZ := NOW() + INTERVAL '15 minutes';
BEGIN
  PERFORM public.check_lazy_expiration();

  SELECT p.id, p.kode_pesanan, p.status_pesanan, p.status_bayar, sm.session_token
  INTO v_pesanan
  FROM public.pesanan p
  JOIN public.sesi_meja sm ON sm.id = p.sesi_id
  WHERE p.id = p_pesanan_id
    AND sm.session_token = TRIM(COALESCE(p_session_token, ''))
    AND sm.status = 'aktif'
  FOR UPDATE OF p;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pesanan atau sesi meja aktif tidak ditemukan.';
  END IF;

  IF v_pesanan.status_pesanan IN ('Selesai', 'Dibatalkan', 'Kedaluwarsa') THEN
    RAISE EXCEPTION 'Pesanan berstatus "%" tidak dapat ditambah item baru.', v_pesanan.status_pesanan;
  END IF;

  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Daftar menu tambahan tidak boleh kosong.';
  END IF;

  SELECT MAX(waktu)
  INTO v_last_submit
  FROM public.log_pesanan
  WHERE session_token = v_pesanan.session_token
    AND keterangan LIKE 'Kirim pesanan%';

  IF v_last_submit IS NOT NULL AND v_last_submit > NOW() - INTERVAL '30 seconds' THEN
    v_wait_seconds := CEIL(EXTRACT(EPOCH FROM ((v_last_submit + INTERVAL '30 seconds') - NOW())))::INTEGER;
    RAISE EXCEPTION 'Mohon tunggu % detik sebelum mengirim pesanan tambahan.', GREATEST(v_wait_seconds, 1);
  END IF;

  SELECT COALESCE(MAX(batch_ke), 1) + 1
  INTO v_next_batch
  FROM public.detail_pesanan
  WHERE pesanan_id = v_pesanan.id;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_menu_id := (v_item ->> 'menu_id')::BIGINT;
    v_jumlah := (v_item ->> 'jumlah')::INTEGER;
    v_catatan := NULLIF(TRIM(COALESCE(v_item ->> 'catatan', '')), '');

    IF v_menu_id IS NULL OR v_jumlah IS NULL OR v_jumlah <= 0 THEN
      RAISE EXCEPTION 'Format item pesanan tambahan tidak valid.';
    END IF;

    SELECT id, nama, harga, status_tersedia, is_active
    INTO v_menu
    FROM public.menu
    WHERE id = v_menu_id;

    IF NOT FOUND OR NOT v_menu.is_active THEN
      RAISE EXCEPTION 'Salah satu menu yang dipilih sudah tidak aktif.';
    END IF;

    IF NOT v_menu.status_tersedia THEN
      RAISE EXCEPTION 'Menu "%" saat ini sedang habis.', v_menu.nama;
    END IF;

    v_subtotal := v_menu.harga * v_jumlah;
    v_added_total := v_added_total + v_subtotal;

    INSERT INTO public.detail_pesanan (
      pesanan_id,
      menu_id,
      pembayaran_id,
      batch_ke,
      jumlah,
      harga_satuan,
      subtotal,
      catatan,
      status_item,
      expired_at
    )
    VALUES (
      v_pesanan.id,
      v_menu.id,
      NULL,
      v_next_batch,
      v_jumlah,
      v_menu.harga,
      v_subtotal,
      v_catatan,
      'menunggu_bayar',
      v_expired_at
    );
  END LOOP;

  SELECT COALESCE(SUM(subtotal), 0)
  INTO v_new_total
  FROM public.detail_pesanan
  WHERE pesanan_id = v_pesanan.id
    AND status_item NOT IN ('dibatalkan', 'kedaluwarsa');

  UPDATE public.pesanan
  SET
    total = v_new_total,
    status_bayar = CASE
      WHEN status_bayar = 'lunas' THEN 'sebagian'
      ELSE status_bayar
    END
  WHERE id = v_pesanan.id;

  INSERT INTO public.log_pesanan (pesanan_id, session_token, keterangan)
  VALUES (
    v_pesanan.id,
    v_pesanan.session_token,
    'Kirim pesanan tambahan (Batch ' || v_next_batch || ')'
  );

  RETURN jsonb_build_object(
    'pesanan_id', v_pesanan.id,
    'kode_pesanan', v_pesanan.kode_pesanan,
    'batch_ke', v_next_batch,
    'added_total', v_added_total,
    'new_total', v_new_total,
    'expired_at', v_expired_at
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.add_batch_order(BIGINT, TEXT, JSONB) TO anon, authenticated;

-- 3.5 Ambil Status Pesanan Pelanggan Berbasis session_token (Aman Tanpa Login).
CREATE OR REPLACE FUNCTION public.get_session_orders(p_session_token TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_sesi RECORD;
  v_orders JSONB;
BEGIN
  PERFORM public.check_lazy_expiration();

  SELECT sm.id, sm.meja_id, sm.session_token, sm.waktu_buka, sm.waktu_tutup, sm.status, m.nomor_meja, m.kapasitas
  INTO v_sesi
  FROM public.sesi_meja sm
  JOIN public.meja m ON m.id = sm.meja_id
  WHERE sm.session_token = TRIM(COALESCE(p_session_token, ''));

  IF NOT FOUND THEN
    RETURN jsonb_build_object('sesi', NULL, 'pesanan', '[]'::JSONB);
  END IF;

  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'id', p.id,
        'kode_pesanan', p.kode_pesanan,
        'nama_pelanggan', p.nama_pelanggan,
        'tanggal', p.tanggal,
        'expired_at', p.expired_at,
        'total', p.total,
        'status_pesanan', p.status_pesanan,
        'status_bayar', p.status_bayar,
        'alasan_batal', p.alasan_batal,
        'created_at', p.created_at,
        'items', COALESCE(
          (
            SELECT jsonb_agg(
              jsonb_build_object(
                'id', dp.id,
                'menu_id', dp.menu_id,
                'nama_menu', mn.nama,
                'batch_ke', dp.batch_ke,
                'jumlah', dp.jumlah,
                'harga_satuan', dp.harga_satuan,
                'subtotal', dp.subtotal,
                'catatan', dp.catatan,
                'status_item', dp.status_item,
                'pembayaran_id', dp.pembayaran_id,
                'expired_at', dp.expired_at
              )
              ORDER BY dp.batch_ke ASC, dp.id ASC
            )
            FROM public.detail_pesanan dp
            JOIN public.menu mn ON mn.id = dp.menu_id
            WHERE dp.pesanan_id = p.id
          ),
          '[]'::JSONB
        ),
        'pembayaran', COALESCE(
          (
            SELECT jsonb_agg(
              jsonb_build_object(
                'id', pb.id,
                'jenis', pb.jenis,
                'metode', pb.metode,
                'total_tagihan', pb.total_tagihan,
                'uang_diterima', pb.uang_diterima,
                'kembalian', pb.kembalian,
                'status_pembayaran', pb.status_pembayaran,
                'waktu_bayar', pb.waktu_bayar
              )
              ORDER BY pb.waktu_bayar ASC
            )
            FROM public.pembayaran pb
            WHERE pb.pesanan_id = p.id
          ),
          '[]'::JSONB
        )
      )
      ORDER BY p.created_at DESC
    ),
    '[]'::JSONB
  )
  INTO v_orders
  FROM public.pesanan p
  WHERE p.sesi_id = v_sesi.id;

  RETURN jsonb_build_object(
    'sesi', jsonb_build_object(
      'id', v_sesi.id,
      'meja_id', v_sesi.meja_id,
      'nomor_meja', v_sesi.nomor_meja,
      'kapasitas', v_sesi.kapasitas,
      'session_token', v_sesi.session_token,
      'waktu_buka', v_sesi.waktu_buka,
      'waktu_tutup', v_sesi.waktu_tutup,
      'status', v_sesi.status
    ),
    'pesanan', v_orders
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_session_orders(TEXT) TO anon, authenticated;

-- 3.6 Konfirmasi Pembayaran oleh Kasir / Admin.
CREATE OR REPLACE FUNCTION public.confirm_payment(
  p_pesanan_id BIGINT,
  p_metode TEXT,
  p_uang_diterima NUMERIC
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role TEXT := public.get_staff_role();
  v_pesanan RECORD;
  v_total_tagihan NUMERIC(12, 2);
  v_unpaid_count INTEGER;
  v_has_prior_payment BOOLEAN;
  v_jenis TEXT;
  v_uang_efektif NUMERIC(12, 2);
  v_kembalian NUMERIC(12, 2);
  v_pembayaran_id BIGINT;
  v_waktu_bayar TIMESTAMPTZ;
BEGIN
  IF v_role NOT IN ('admin', 'kasir') THEN
    RAISE EXCEPTION 'Hanya Kasir atau Admin yang dapat mengonfirmasi pembayaran.';
  END IF;

  PERFORM public.check_lazy_expiration();

  IF p_metode NOT IN ('tunai', 'simulasi_non_tunai') THEN
    RAISE EXCEPTION 'Metode pembayaran tidak valid.';
  END IF;

  SELECT p.id, p.kode_pesanan, p.status_pesanan, p.status_bayar, sm.session_token
  INTO v_pesanan
  FROM public.pesanan p
  JOIN public.sesi_meja sm ON sm.id = p.sesi_id
  WHERE p.id = p_pesanan_id
  FOR UPDATE OF p;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pesanan tidak ditemukan.';
  END IF;

  IF v_pesanan.status_pesanan IN ('Dibatalkan', 'Kedaluwarsa', 'Selesai') THEN
    RAISE EXCEPTION 'Pesanan berstatus "%" tidak dapat dibayar.', v_pesanan.status_pesanan;
  END IF;

  SELECT COALESCE(SUM(subtotal), 0), COUNT(*)
  INTO v_total_tagihan, v_unpaid_count
  FROM public.detail_pesanan
  WHERE pesanan_id = p_pesanan_id
    AND status_item = 'menunggu_bayar'
    AND pembayaran_id IS NULL;

  IF v_unpaid_count = 0 OR v_total_tagihan <= 0 THEN
    RAISE EXCEPTION 'Tidak ada tagihan yang menunggu pembayaran pada pesanan ini.';
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM public.pembayaran
    WHERE pesanan_id = p_pesanan_id
      AND status_pembayaran = 'lunas'
  )
  INTO v_has_prior_payment;

  v_jenis := CASE WHEN v_has_prior_payment THEN 'tambahan' ELSE 'awal' END;

  IF p_metode = 'simulasi_non_tunai' THEN
    v_uang_efektif := v_total_tagihan;
    v_kembalian := 0;
  ELSE
    IF p_uang_diterima IS NULL OR p_uang_diterima < v_total_tagihan THEN
      RAISE EXCEPTION 'Uang diterima kurang dari total tagihan (%).', v_total_tagihan;
    END IF;
    v_uang_efektif := p_uang_diterima;
    v_kembalian := p_uang_diterima - v_total_tagihan;
  END IF;

  INSERT INTO public.pembayaran (
    pesanan_id,
    kasir_id,
    jenis,
    metode,
    total_tagihan,
    uang_diterima,
    kembalian,
    status_pembayaran
  )
  VALUES (
    p_pesanan_id,
    auth.uid(),
    v_jenis,
    p_metode,
    v_total_tagihan,
    v_uang_efektif,
    v_kembalian,
    'lunas'
  )
  RETURNING id, waktu_bayar INTO v_pembayaran_id, v_waktu_bayar;

  UPDATE public.detail_pesanan
  SET
    pembayaran_id = v_pembayaran_id,
    status_item = 'antre_dapur'
  WHERE pesanan_id = p_pesanan_id
    AND status_item = 'menunggu_bayar'
    AND pembayaran_id IS NULL;

  UPDATE public.pesanan
  SET
    status_bayar = 'lunas',
    status_pesanan = CASE
      WHEN status_pesanan = 'Menunggu Pembayaran' THEN 'Dibayar'
      ELSE status_pesanan
    END
  WHERE id = p_pesanan_id;

  INSERT INTO public.log_pesanan (pesanan_id, session_token, keterangan)
  VALUES (
    p_pesanan_id,
    v_pesanan.session_token,
    'Pembayaran ' || v_jenis || ' dikonfirmasi (' || p_metode || ') sejumlah Rp ' || ROUND(v_total_tagihan)::TEXT
  );

  RETURN jsonb_build_object(
    'pembayaran_id', v_pembayaran_id,
    'pesanan_id', p_pesanan_id,
    'kode_pesanan', v_pesanan.kode_pesanan,
    'jenis', v_jenis,
    'metode', p_metode,
    'total_tagihan', v_total_tagihan,
    'uang_diterima', v_uang_efektif,
    'kembalian', v_kembalian,
    'waktu_bayar', v_waktu_bayar
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.confirm_payment(BIGINT, TEXT, NUMERIC) TO authenticated;

-- 3.7 Pembatalan Pesanan oleh Kasir / Admin (Ditolak jika Sudah Diproses Dapur).
CREATE OR REPLACE FUNCTION public.cancel_order_by_cashier(
  p_pesanan_id BIGINT,
  p_alasan TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role TEXT := public.get_staff_role();
  v_pesanan RECORD;
  v_in_kitchen_count INTEGER;
  v_has_paid BOOLEAN;
  v_clean_reason TEXT := TRIM(COALESCE(p_alasan, ''));
BEGIN
  IF v_role NOT IN ('admin', 'kasir') THEN
    RAISE EXCEPTION 'Hanya Kasir atau Admin yang dapat membatalkan pesanan.';
  END IF;

  IF v_clean_reason = '' THEN
    RAISE EXCEPTION 'Alasan pembatalan wajib diisi.';
  END IF;

  SELECT p.id, p.kode_pesanan, p.status_pesanan, p.status_bayar, sm.session_token
  INTO v_pesanan
  FROM public.pesanan p
  JOIN public.sesi_meja sm ON sm.id = p.sesi_id
  WHERE p.id = p_pesanan_id
  FOR UPDATE OF p;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pesanan tidak ditemukan.';
  END IF;

  IF v_pesanan.status_pesanan IN ('Diproses', 'Siap', 'Diantar', 'Selesai') THEN
    RAISE EXCEPTION 'Pesanan tidak dapat dibatalkan karena sudah berstatus "%".', v_pesanan.status_pesanan;
  END IF;

  IF v_pesanan.status_pesanan IN ('Dibatalkan', 'Kedaluwarsa') THEN
    RAISE EXCEPTION 'Pesanan ini sudah berstatus "%".', v_pesanan.status_pesanan;
  END IF;

  SELECT COUNT(*)
  INTO v_in_kitchen_count
  FROM public.detail_pesanan
  WHERE pesanan_id = p_pesanan_id
    AND status_item IN ('diproses', 'siap', 'diantar');

  IF v_in_kitchen_count > 0 THEN
    RAISE EXCEPTION 'Pesanan tidak dapat dibatalkan karena sebagian hidangan sudah mulai diproses oleh dapur.';
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM public.pembayaran
    WHERE pesanan_id = p_pesanan_id
      AND status_pembayaran = 'lunas'
  )
  INTO v_has_paid;

  UPDATE public.pembayaran
  SET status_pembayaran = 'refund'
  WHERE pesanan_id = p_pesanan_id
    AND status_pembayaran = 'lunas';

  UPDATE public.detail_pesanan
  SET status_item = 'dibatalkan'
  WHERE pesanan_id = p_pesanan_id
    AND status_item NOT IN ('dibatalkan', 'kedaluwarsa');

  UPDATE public.pesanan
  SET
    status_pesanan = 'Dibatalkan',
    status_bayar = CASE WHEN v_has_paid THEN 'refund' ELSE 'belum_bayar' END,
    alasan_batal = v_clean_reason,
    dibatalkan_oleh = auth.uid(),
    waktu_batal = NOW()
  WHERE id = p_pesanan_id;

  INSERT INTO public.log_pesanan (pesanan_id, session_token, keterangan)
  VALUES (
    p_pesanan_id,
    v_pesanan.session_token,
    'Pesanan dibatalkan oleh kasir. Alasan: ' || v_clean_reason || CASE WHEN v_has_paid THEN ' (status pembayaran: refund)' ELSE '' END
  );

  RETURN jsonb_build_object(
    'pesanan_id', p_pesanan_id,
    'kode_pesanan', v_pesanan.kode_pesanan,
    'refunded', v_has_paid
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.cancel_order_by_cashier(BIGINT, TEXT) TO authenticated;

-- 3.8 Pembaruan Status Batch di Dapur (antre_dapur -> diproses -> siap).
CREATE OR REPLACE FUNCTION public.update_kitchen_batch_status(
  p_pesanan_id BIGINT,
  p_batch_ke INTEGER,
  p_target_status TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role TEXT := public.get_staff_role();
  v_session_token TEXT;
  v_remaining_cooking INTEGER;
BEGIN
  IF v_role NOT IN ('admin', 'dapur') THEN
    RAISE EXCEPTION 'Hanya staf Dapur atau Admin yang dapat mengubah status memasak.';
  END IF;

  IF p_target_status NOT IN ('diproses', 'siap') THEN
    RAISE EXCEPTION 'Target status dapur tidak valid.';
  END IF;

  SELECT sm.session_token
  INTO v_session_token
  FROM public.pesanan p
  JOIN public.sesi_meja sm ON sm.id = p.sesi_id
  WHERE p.id = p_pesanan_id
  FOR UPDATE OF p;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pesanan tidak ditemukan.';
  END IF;

  IF p_target_status = 'diproses' THEN
    UPDATE public.detail_pesanan
    SET status_item = 'diproses'
    WHERE pesanan_id = p_pesanan_id
      AND batch_ke = p_batch_ke
      AND status_item = 'antre_dapur';

    UPDATE public.pesanan
    SET status_pesanan = 'Diproses'
    WHERE id = p_pesanan_id
      AND status_pesanan IN ('Dibayar', 'Diproses', 'Siap', 'Diantar');
  ELSE
    UPDATE public.detail_pesanan
    SET status_item = 'siap'
    WHERE pesanan_id = p_pesanan_id
      AND batch_ke = p_batch_ke
      AND status_item IN ('antre_dapur', 'diproses');

    SELECT COUNT(*)
    INTO v_remaining_cooking
    FROM public.detail_pesanan
    WHERE pesanan_id = p_pesanan_id
      AND status_item IN ('antre_dapur', 'diproses');

    UPDATE public.pesanan
    SET status_pesanan = CASE WHEN v_remaining_cooking = 0 THEN 'Siap' ELSE 'Diproses' END
    WHERE id = p_pesanan_id
      AND status_pesanan IN ('Dibayar', 'Diproses', 'Siap', 'Diantar');
  END IF;

  INSERT INTO public.log_pesanan (pesanan_id, session_token, keterangan)
  VALUES (
    p_pesanan_id,
    v_session_token,
    'Dapur mengubah Batch ' || p_batch_ke || ' menjadi ' || p_target_status
  );

  RETURN jsonb_build_object('pesanan_id', p_pesanan_id, 'batch_ke', p_batch_ke, 'status', p_target_status);
END;
$$;

GRANT EXECUTE ON FUNCTION public.update_kitchen_batch_status(BIGINT, INTEGER, TEXT) TO authenticated;

-- 3.9 Tandai Diantar oleh Pelayan / Admin.
CREATE OR REPLACE FUNCTION public.mark_order_delivered(p_pesanan_id BIGINT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role TEXT := public.get_staff_role();
  v_session_token TEXT;
  v_pending_kitchen INTEGER;
BEGIN
  IF v_role NOT IN ('admin', 'pelayan') THEN
    RAISE EXCEPTION 'Hanya Pelayan atau Admin yang dapat menandai pesanan telah diantar.';
  END IF;

  SELECT sm.session_token
  INTO v_session_token
  FROM public.pesanan p
  JOIN public.sesi_meja sm ON sm.id = p.sesi_id
  WHERE p.id = p_pesanan_id
  FOR UPDATE OF p;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pesanan tidak ditemukan.';
  END IF;

  UPDATE public.detail_pesanan
  SET status_item = 'diantar'
  WHERE pesanan_id = p_pesanan_id
    AND status_item = 'siap';

  SELECT COUNT(*)
  INTO v_pending_kitchen
  FROM public.detail_pesanan
  WHERE pesanan_id = p_pesanan_id
    AND status_item IN ('antre_dapur', 'diproses', 'siap');

  IF v_pending_kitchen = 0 THEN
    UPDATE public.pesanan
    SET status_pesanan = 'Diantar'
    WHERE id = p_pesanan_id
      AND status_pesanan NOT IN ('Selesai', 'Dibatalkan', 'Kedaluwarsa');
  END IF;

  INSERT INTO public.log_pesanan (pesanan_id, session_token, keterangan)
  VALUES (p_pesanan_id, v_session_token, 'Pesanan siap telah diantar ke meja oleh pelayan.');

  RETURN jsonb_build_object('pesanan_id', p_pesanan_id, 'delivered', TRUE);
END;
$$;

GRANT EXECUTE ON FUNCTION public.mark_order_delivered(BIGINT) TO authenticated;

-- 3.10 Selesaikan Sesi & Kosongkan Meja oleh Pelayan / Admin.
CREATE OR REPLACE FUNCTION public.complete_table_session(p_meja_id BIGINT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role TEXT := public.get_staff_role();
  v_sesi RECORD;
  v_completed_count INTEGER := 0;
BEGIN
  IF v_role NOT IN ('admin', 'pelayan') THEN
    RAISE EXCEPTION 'Hanya Pelayan atau Admin yang dapat menyelesaikan sesi dan mengosongkan meja.';
  END IF;

  PERFORM public.check_lazy_expiration();

  SELECT id, session_token
  INTO v_sesi
  FROM public.sesi_meja
  WHERE meja_id = p_meja_id
    AND status = 'aktif'
  FOR UPDATE;

  IF FOUND THEN
    UPDATE public.pesanan
    SET status_pesanan = 'Selesai'
    WHERE sesi_id = v_sesi.id
      AND status_pesanan IN ('Dibayar', 'Diproses', 'Siap', 'Diantar');

    GET DIAGNOSTICS v_completed_count = ROW_COUNT;

    UPDATE public.pesanan
    SET status_pesanan = 'Kedaluwarsa'
    WHERE sesi_id = v_sesi.id
      AND status_pesanan = 'Menunggu Pembayaran';

    UPDATE public.detail_pesanan dp
    SET status_item = 'kedaluwarsa'
    FROM public.pesanan p
    WHERE dp.pesanan_id = p.id
      AND p.sesi_id = v_sesi.id
      AND dp.status_item = 'menunggu_bayar';

    UPDATE public.sesi_meja
    SET
      status = 'selesai',
      waktu_tutup = NOW()
    WHERE id = v_sesi.id;
  END IF;

  UPDATE public.meja
  SET status = 'kosong'
  WHERE id = p_meja_id;

  RETURN jsonb_build_object(
    'meja_id', p_meja_id,
    'completed_orders', v_completed_count,
    'status', 'kosong'
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.complete_table_session(BIGINT) TO authenticated;

-- 3.11 Reset / Regenerate QR Token Permanen Meja oleh Admin.
CREATE OR REPLACE FUNCTION public.regenerate_table_qr_token(p_meja_id BIGINT)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role TEXT := public.get_staff_role();
  v_nomor TEXT;
  v_new_token TEXT;
BEGIN
  IF v_role <> 'admin' THEN
    RAISE EXCEPTION 'Hanya Admin yang dapat memperbarui token QR meja.';
  END IF;

  SELECT nomor_meja INTO v_nomor FROM public.meja WHERE id = p_meja_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Meja tidak ditemukan.';
  END IF;

  v_new_token := 'qr-' || LOWER(REGEXP_REPLACE(v_nomor, '[^a-zA-Z0-9]+', '', 'g')) || '-' || SUBSTR(md5(gen_random_uuid()::TEXT || clock_timestamp()::TEXT), 1, 10);

  UPDATE public.meja
  SET qr_token = v_new_token
  WHERE id = p_meja_id;

  RETURN v_new_token;
END;
$$;

GRANT EXECUTE ON FUNCTION public.regenerate_table_qr_token(BIGINT) TO authenticated;

-- 4. SQL Views Laporan (Omzet Bersih Mengecualikan Refund)

CREATE OR REPLACE VIEW public.v_laporan_penjualan_harian
WITH (security_invoker = true) AS
SELECT
  (pb.waktu_bayar AT TIME ZONE 'Asia/Jakarta')::DATE AS tanggal,
  COUNT(DISTINCT pb.pesanan_id)::INTEGER AS jumlah_pesanan,
  COUNT(*)::INTEGER AS jumlah_transaksi,
  COALESCE(SUM(pb.total_tagihan), 0)::NUMERIC(12, 2) AS omzet_bersih,
  COALESCE(SUM(pb.total_tagihan) FILTER (WHERE pb.metode = 'tunai'), 0)::NUMERIC(12, 2) AS total_tunai,
  COALESCE(SUM(pb.total_tagihan) FILTER (WHERE pb.metode = 'simulasi_non_tunai'), 0)::NUMERIC(12, 2) AS total_non_tunai
FROM public.pembayaran pb
WHERE pb.status_pembayaran = 'lunas'
GROUP BY (pb.waktu_bayar AT TIME ZONE 'Asia/Jakarta')::DATE
ORDER BY tanggal DESC;

GRANT SELECT ON public.v_laporan_penjualan_harian TO authenticated;

CREATE OR REPLACE VIEW public.v_menu_terlaris AS
SELECT
  m.id AS menu_id,
  m.nama AS nama_menu,
  k.nama_kategori,
  m.harga,
  m.foto,
  SUM(dp.jumlah)::INTEGER AS total_terjual,
  SUM(dp.subtotal)::NUMERIC(12, 2) AS total_omzet
FROM public.detail_pesanan dp
JOIN public.pesanan p ON p.id = dp.pesanan_id
JOIN public.menu m ON m.id = dp.menu_id
JOIN public.kategori k ON k.id = m.kategori_id
WHERE p.status_pesanan NOT IN ('Menunggu Pembayaran', 'Dibatalkan', 'Kedaluwarsa')
  AND dp.status_item NOT IN ('menunggu_bayar', 'dibatalkan', 'kedaluwarsa')
GROUP BY m.id, m.nama, k.nama_kategori, m.harga, m.foto
ORDER BY total_terjual DESC, total_omzet DESC;

GRANT SELECT ON public.v_menu_terlaris TO anon, authenticated;

-- 5. Row Level Security (RLS) di Seluruh 9 Tabel

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kategori ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.menu ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meja ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sesi_meja ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pesanan ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pembayaran ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.detail_pesanan ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.log_pesanan ENABLE ROW LEVEL SECURITY;

-- users
CREATE POLICY "users_select_self_or_admin"
  ON public.users FOR SELECT
  TO authenticated
  USING (auth.uid() = id OR public.get_staff_role() = 'admin');

CREATE POLICY "users_admin_manage"
  ON public.users FOR UPDATE
  TO authenticated
  USING (public.get_staff_role() = 'admin')
  WITH CHECK (public.get_staff_role() = 'admin');

-- kategori
CREATE POLICY "kategori_public_read_active"
  ON public.kategori FOR SELECT
  TO anon, authenticated
  USING (is_active = TRUE OR public.get_staff_role() IS NOT NULL);

CREATE POLICY "kategori_admin_write"
  ON public.kategori FOR ALL
  TO authenticated
  USING (public.get_staff_role() = 'admin')
  WITH CHECK (public.get_staff_role() = 'admin');

-- menu
CREATE POLICY "menu_public_read_active"
  ON public.menu FOR SELECT
  TO anon, authenticated
  USING (is_active = TRUE OR public.get_staff_role() IS NOT NULL);

CREATE POLICY "menu_admin_write"
  ON public.menu FOR ALL
  TO authenticated
  USING (public.get_staff_role() = 'admin')
  WITH CHECK (public.get_staff_role() = 'admin');

-- meja (meja aktif dapat dibaca publik untuk simulasi QR di beranda; manajemen khusus admin)
CREATE POLICY "meja_public_read_active"
  ON public.meja FOR SELECT
  TO anon, authenticated
  USING (is_active = TRUE OR public.get_staff_role() IS NOT NULL);

CREATE POLICY "meja_admin_write"
  ON public.meja FOR ALL
  TO authenticated
  USING (public.get_staff_role() = 'admin')
  WITH CHECK (public.get_staff_role() = 'admin');

-- sesi_meja (pelanggan akses via RPC berbasis session_token; staf baca sesuai peran)
CREATE POLICY "sesi_meja_staff_read"
  ON public.sesi_meja FOR SELECT
  TO authenticated
  USING (public.get_staff_role() IS NOT NULL);

CREATE POLICY "sesi_meja_admin_pelayan_write"
  ON public.sesi_meja FOR ALL
  TO authenticated
  USING (public.get_staff_role() IN ('admin', 'pelayan'))
  WITH CHECK (public.get_staff_role() IN ('admin', 'pelayan'));

-- pesanan
CREATE POLICY "pesanan_staff_read"
  ON public.pesanan FOR SELECT
  TO authenticated
  USING (public.get_staff_role() IS NOT NULL);

CREATE POLICY "pesanan_staff_write"
  ON public.pesanan FOR UPDATE
  TO authenticated
  USING (public.get_staff_role() IS NOT NULL)
  WITH CHECK (public.get_staff_role() IS NOT NULL);

-- pembayaran
CREATE POLICY "pembayaran_staff_read"
  ON public.pembayaran FOR SELECT
  TO authenticated
  USING (public.get_staff_role() IN ('admin', 'kasir'));

CREATE POLICY "pembayaran_kasir_write"
  ON public.pembayaran FOR ALL
  TO authenticated
  USING (public.get_staff_role() IN ('admin', 'kasir'))
  WITH CHECK (public.get_staff_role() IN ('admin', 'kasir'));

-- detail_pesanan
CREATE POLICY "detail_pesanan_staff_read"
  ON public.detail_pesanan FOR SELECT
  TO authenticated
  USING (public.get_staff_role() IS NOT NULL);

CREATE POLICY "detail_pesanan_staff_write"
  ON public.detail_pesanan FOR UPDATE
  TO authenticated
  USING (public.get_staff_role() IS NOT NULL)
  WITH CHECK (public.get_staff_role() IS NOT NULL);

-- log_pesanan
CREATE POLICY "log_pesanan_staff_read"
  ON public.log_pesanan FOR SELECT
  TO authenticated
  USING (public.get_staff_role() IN ('admin', 'kasir'));

CREATE POLICY "log_pesanan_staff_insert"
  ON public.log_pesanan FOR INSERT
  TO authenticated
  WITH CHECK (public.get_staff_role() IS NOT NULL);

-- 6. Supabase Storage Bucket 'menu-images'

INSERT INTO storage.buckets (id, name, public)
VALUES ('menu-images', 'menu-images', TRUE)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "menu_images_public_read" ON storage.objects;
CREATE POLICY "menu_images_public_read"
  ON storage.objects FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'menu-images');

DROP POLICY IF EXISTS "menu_images_admin_insert" ON storage.objects;
CREATE POLICY "menu_images_admin_insert"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'menu-images' AND public.get_staff_role() = 'admin');

DROP POLICY IF EXISTS "menu_images_admin_update" ON storage.objects;
CREATE POLICY "menu_images_admin_update"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id = 'menu-images' AND public.get_staff_role() = 'admin')
  WITH CHECK (bucket_id = 'menu-images' AND public.get_staff_role() = 'admin');

DROP POLICY IF EXISTS "menu_images_admin_delete" ON storage.objects;
CREATE POLICY "menu_images_admin_delete"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'menu-images' AND public.get_staff_role() = 'admin');

-- 7. Data Awal (4 Kategori, 12 Menu Nusantara/Kafe, 8 Meja Ber-QR Token Unik)

INSERT INTO public.kategori (nama_kategori, is_active) VALUES
  ('Makanan Utama', TRUE),
  ('Kudapan', TRUE),
  ('Kopi & Seduh', TRUE),
  ('Minuman Segar', TRUE)
ON CONFLICT (nama_kategori) DO NOTHING;

INSERT INTO public.menu (kategori_id, nama, harga, deskripsi, foto, status_tersedia, is_active)
SELECT k.id, v.nama, v.harga, v.deskripsi, v.foto, TRUE, TRUE
FROM (
  VALUES
    (
      'Makanan Utama',
      'Nasi Goreng Kampung Asap',
      42000,
      'Nasi pera dimasak di kuali besi dengan terasi sangrai, ayam suwir asap, telur mata sapi, dan acar mentimun segar.',
      'https://images.unsplash.com/photo-1603133872878-684f208fb84b?auto=format&fit=crop&w=800&q=80'
    ),
    (
      'Makanan Utama',
      'Rawon Iga Sapi Kluwek',
      65000,
      'Iga sapi empuk dalam kuah kluwek pekat aromatik, disajikan bersama nasi putih, tauge pendek, telur asin, dan sambal terasi.',
      'https://images.unsplash.com/photo-1547592166-23ac45744acd?auto=format&fit=crop&w=800&q=80'
    ),
    (
      'Makanan Utama',
      'Ayam Bakar Madu Rempah',
      48000,
      'Paha ayam kampung ungkep lengkuas yang dibakar dengan olesan madu hutan, lalapan segar, dan sambal bajak hangat.',
      'https://images.unsplash.com/photo-1598515214211-89d3c73ae83b?auto=format&fit=crop&w=800&q=80'
    ),
    (
      'Makanan Utama',
      'Mie Godog Jawa Kuali',
      38000,
      'Mie telur kenyal dalam kaldu ayam kampung gurih dengan kol, tomat, suwiran ayam, dan taburan bawang goreng.',
      'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?auto=format&fit=crop&w=800&q=80'
    ),
    (
      'Kudapan',
      'Pisang Goreng Gula Aren',
      24000,
      'Pisang kepok matang berbalut tepung renyah hangat, disiram sirup gula aren asli dan parutan kelapa panggang.',
      'https://images.unsplash.com/photo-1528735602780-2552fd46c7af?auto=format&fit=crop&w=800&q=80'
    ),
    (
      'Kudapan',
      'Tahu Cabe Garam Renyah',
      26000,
      'Potongan tahu sutra goreng garing ditumis singkat dengan bawang putih cincang, cabai rawit merah, dan daun bawang.',
      'https://images.unsplash.com/photo-1541592106381-b31e9677c0e5?auto=format&fit=crop&w=800&q=80'
    ),
    (
      'Kudapan',
      'Singkong Keju Merekah',
      22000,
      'Singkong pulen direndam bumbu bawang putih ketumbar, digoreng merekah lalu diberi parutan keju cheddar gurih.',
      'https://images.unsplash.com/photo-1630384060421-cb20d0e0649d?auto=format&fit=crop&w=800&q=80'
    ),
    (
      'Kopi & Seduh',
      'Kopi Susu Gula Aren Senja',
      28000,
      'Espresso house blend arabika dan robusta dipadu susu segar creamy serta gula aren organik yang lembut di tenggorokan.',
      'https://images.unsplash.com/photo-1461023058943-07fcbe16d735?auto=format&fit=crop&w=800&q=80'
    ),
    (
      'Kopi & Seduh',
      'V60 Manual Brew Gayo',
      34000,
      'Seduhan tuang manual biji arabika Aceh Gayo sangrai medium dengan catatan rasa cokelat hitam dan jeruk manis.',
      'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=800&q=80'
    ),
    (
      'Kopi & Seduh',
      'Matcha Latte Panggang',
      36000,
      'Bubuk teh hijau Uji dikocok dengan chasen bersama susu hangat, menghadirkan rasa umami yang seimbang dan lembut.',
      'https://images.unsplash.com/photo-1515823064-d6e0c04616a7?auto=format&fit=crop&w=800&q=80'
    ),
    (
      'Minuman Segar',
      'Es Teh Leci Daun Mint',
      24000,
      'Seduhan teh melati dingin dengan buah leci utuh, perasan jeruk nipis tipis, dan daun mint segar.',
      'https://images.unsplash.com/photo-1556679343-c7306c1976bc?auto=format&fit=crop&w=800&q=80'
    ),
    (
      'Minuman Segar',
      'Wedang Jahe Sereh Madu',
      25000,
      'Rebusan jahe merah bakar, batang sereh memar, dan madu bunga liar disajikan hangat untuk menyegarkan badan.',
      'https://images.unsplash.com/photo-1544787219-7f47ccb76574?auto=format&fit=crop&w=800&q=80'
    )
) AS v(nama_kategori, nama, harga, deskripsi, foto)
JOIN public.kategori k ON k.nama_kategori = v.nama_kategori;

INSERT INTO public.meja (nomor_meja, kapasitas, qr_token, status, is_active) VALUES
  ('M-01', 2, 'qr-m01-' || SUBSTR(md5(gen_random_uuid()::TEXT || '1'), 1, 10), 'kosong', TRUE),
  ('M-02', 2, 'qr-m02-' || SUBSTR(md5(gen_random_uuid()::TEXT || '2'), 1, 10), 'kosong', TRUE),
  ('M-03', 4, 'qr-m03-' || SUBSTR(md5(gen_random_uuid()::TEXT || '3'), 1, 10), 'kosong', TRUE),
  ('M-04', 4, 'qr-m04-' || SUBSTR(md5(gen_random_uuid()::TEXT || '4'), 1, 10), 'kosong', TRUE),
  ('M-05', 4, 'qr-m05-' || SUBSTR(md5(gen_random_uuid()::TEXT || '5'), 1, 10), 'kosong', TRUE),
  ('M-06', 6, 'qr-m06-' || SUBSTR(md5(gen_random_uuid()::TEXT || '6'), 1, 10), 'kosong', TRUE),
  ('M-07', 6, 'qr-m07-' || SUBSTR(md5(gen_random_uuid()::TEXT || '7'), 1, 10), 'kosong', TRUE),
  ('M-08', 2, 'qr-m08-' || SUBSTR(md5(gen_random_uuid()::TEXT || '8'), 1, 10), 'kosong', TRUE)
ON CONFLICT (nomor_meja) DO NOTHING;

-- Catatan aktivasi akun Admin (jalankan di Supabase SQL Editor setelah login/daftar):
-- UPDATE public.users SET role = 'admin', is_active = TRUE WHERE email = 'email-admin-anda@domain.com';
