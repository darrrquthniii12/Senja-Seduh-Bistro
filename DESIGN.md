# DESIGN.md: Sistem Desain Senja & Seduh Bistro

Dokumen ini menjadi satu-satunya arah visual untuk seluruh aplikasi **Sistem Informasi Manajemen Pemesanan Menu Restoran/Kafe dengan QR Code Meja, Pemantauan Status Pesanan Dapur, dan Laporan Penjualan Berbasis Web**.

## 1. Identitas & Konsep Visual

- **Nama Default:** Senja & Seduh Bistro (dikelola terpusat di `src/config/brand.js`).
- **Konsep:** Bistro/Kafe Hangat berpadu dengan Token Operasional Kasir, Dapur, dan Pelayan yang tegas.
- **Tema Tetap (R-21):** Mode terang hangat (*warm linen light mode*) ditetapkan konsisten agar suasana bistro siang hingga senja tetap terbaca nyaman oleh tamu di layar ponsel maupun staf kasir dan dapur dalam pencahayaan ruang kerja.
- **Motif Identitas:** Garis pembatas tipis warna krem gelap (`#E8E1D5`), tipografi serif editorial `Playfair Display` untuk tajuk halaman tamu dan bistro, angka harga/tagihan/countdown sejajar (`tabular-nums`), dan aksen tunggal terracotta `#B85C38` untuk aksi utama.

### Prinsip Dua Dunia & Dial Liveliness

1. **Portal Tamu QR (`/`, `/pesan`, `/status`)**
   - **Dial:** `ENERGY 2 / RHYTHM 2 / MOTION 1`
   - **Karakter:** Hangat, editorial, *mobile-first*, tanpa login pelanggan, fokus pada foto menu dan kejelasan status pesanan per batch.
2. **Operasional Staf & Admin (`/login`, `/kasir`, `/dapur`, `/pelayan`, `/admin/*`)**
   - **Dial:** `ENERGY 1 / RHYTHM 1 / MOTION 1`
   - **Karakter:** Padat informasi, kontras tinggi, cepat dipindai dalam situasi jam sibuk, tombol progresif jelas tanpa animasi dekoratif.

## 2. Palet Warna & Verifikasi Kontras WCAG AA (R-25, R-29)

| Peran Token | Nilai Hex | Alasan Penggunaan (R-31) | Rasio Kontras Terverifikasi |
|---|---|---|---|
| Canvas Utama (`--color-canvas`) | `#FAF7F2` | Latar krem linen hangat yang ramah di mata | Dasar latar utama |
| Surface Kartu (`--color-surface`) | `#FFFFFF` | Memisahkan kartu menu, papan dapur, dan form kasir | Border `1px solid #E8E1D5` |
| Surface Sekunder (`--color-surface-muted`) | `#F3EDE2` | Sidebar staf, panel ringkasan tagihan, header tabel | Kontras halus tanpa shadow berat |
| Teks Utama (`--color-ink`) | `#2C1E1A` | Espresso tua hangat sebagai pengganti hitam pekat | `16.06:1` di `#FFFFFF`, `15.03:1` di `#FAF7F2` |
| Teks Sekunder (`--color-ink-muted`) | `#6B5B53` | Deskripsi menu, catatan, dan label pendukung | `6.05:1` di `#FAF7F2`, `5.55:1` di `#F3EDE2` |
| Aksen Utama (`--color-accent`) | `#B85C38` | Terracotta hangat khusus tombol CTA utama & cincin fokus | `#FFFFFF` di `#B85C38` = `4.54:1` (PASS AA) |
| Aksen Hover / Tautan (`--color-accent-hover`) | `#9A4929` | Status hover CTA utama serta teks/tautan terracotta di latar krem | `5.85:1` di `#FAF7F2`, `5.37:1` di `#F3EDE2` |
| Highlight Khusus (`--color-gold`) | `#C89B3C` | Khusus badge *Terlaris* dan penanda *Batch Tambahan* dengan teks `#2C1E1A` | `#2C1E1A` di `#C89B3C` = `6.28:1` (PASS AA) |

### Token Semantik Operasional

Setiap status wajib menampilkan label teks + warna (tidak pernah warna saja):

| Status | Latar | Teks | Border | Kontras |
|---|---|---|---|---|
| Kosong / Lunas / Dibayar / Siap / Selesai / Aktif | `#E6F4EA` | `#1E5631` | `#B7DFC2` | `7.61:1` (PASS AA) |
| Menunggu Pembayaran / Sebagian / Diproses / Antre Dapur | `#FEF3C7` | `#92400E` | `#FCD34D` | `6.37:1` (PASS AA) |
| Terisi / Habis / Dibatalkan / Kedaluwarsa / Refund / Nonaktif | `#FEE2E2` | `#991B1B` | `#FCA5A5` | `6.80:1` (PASS AA) |
| Diantar / Info / Batch Tambahan | `#E0F2FE` | `#075985` | `#BAE6FD` | `6.59:1` (PASS AA) |

## 3. Tipografi (R-06)

- **Display & Judul Seksi Tamu:** `Playfair Display` (600, 700).
- **Body, UI, Form, Kasir, Dapur, Pelayan, Admin:** `Plus Jakarta Sans` (400, 500, 600, 700).
- **Angka, Harga Rupiah (`Rp 25.000`), Kode Pesanan, Hitung Mundur & KPI:** Wajib memakai `tabular-nums`.

## 4. Komponen, Aksesibilitas & State Wajib

- **Radius (R-11):** Kartu pelanggan `rounded-2xl`, kartu/panel staf `rounded-xl`, tombol `rounded-xl`, filter chip/badge `rounded-full`, input/select `rounded-lg`.
- **Shadow (R-12):** Hanya `shadow-sm` untuk kartu interaktif, modal, dan bilah keranjang melayang. Tanpa glow neon atau gradasi biru-ungu.
- **Ikon (`lucide-react`, R-04):** Hanya ikon fungsional yang relevan (QR, kasir, kompor/dapur, meja, unduh PDF/Excel, cetak), tanpa emoji dekoratif atau ikon sparkle/magic/robot.
- **Target Sentuh & Keyboard (R-03, R-32, R-39):** Semua kontrol minimal `44px`, memiliki `cursor: pointer` (`not-allowed` saat `disabled`), `<label>` terlihat, `focus-visible:ring-2 focus-visible:ring-[#B85C38]`, modal dapat ditutup dengan `Escape`, dan mematuhi `prefers-reduced-motion`.
- **State Wajib (R-27):** Loading skeleton sesuai bentuk konten, empty state ramah dengan aksi lanjutan, error state dengan tombol "Coba Lagi", toast `aria-live="polite"`, dan modal konfirmasi untuk setiap pembatalan, *soft delete*, reset QR, atau tutup sesi meja.
- **Anti-Slop (R-02, R-17, R-18, R-24, R-26):** Nol em dash, nol statistik/testimoni karangan, nol tautan atau tombol mati.
