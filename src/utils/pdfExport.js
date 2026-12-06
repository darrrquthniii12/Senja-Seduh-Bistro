import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { BRAND } from '../config/brand';
import { formatDate, formatDateTime, formatRupiah } from './format';

export function downloadPaymentReceiptPdf({
  pesanan,
  pembayaran,
  items,
  nomorMeja,
  kasirNama,
}) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: [80, 180] });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(BRAND.name, 40, 10, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.text(BRAND.phone, 40, 14.5, { align: 'center' });
  doc.text('----------------------------------------------', 40, 18, { align: 'center' });

  let y = 22;
  const metaRows = [
    ['Kode Pesanan', pesanan.kode_pesanan],
    ['Meja', `Meja ${nomorMeja || '-'}`],
    ['Pelanggan', pesanan.nama_pelanggan || '-'],
    ['Kasir', kasirNama || '-'],
    ['Jenis', pembayaran.jenis === 'tambahan' ? 'Pembayaran Tambahan' : 'Pembayaran Awal'],
    ['Metode', pembayaran.metode === 'tunai' ? 'Tunai' : 'Non-Tunai (Simulasi)'],
    ['Waktu', formatDateTime(pembayaran.waktu_bayar)],
  ];

  doc.setFontSize(7.5);
  metaRows.forEach(([label, val]) => {
    doc.text(`${label}: ${val}`, 5, y);
    y += 4;
  });

  autoTable(doc, {
    startY: y + 1,
    margin: { left: 4, right: 4 },
    styles: { fontSize: 7, cellPadding: 1.5, textColor: [44, 30, 26] },
    headStyles: { fillColor: [243, 237, 226], textColor: [44, 30, 26], fontStyle: 'bold' },
    head: [['Menu', 'Qty', 'Subtotal']],
    body: (items || []).map((item) => [
      `${item.menu?.nama || item.nama_menu || 'Menu'}${item.batch_ke > 1 ? ` (B${item.batch_ke})` : ''}`,
      String(item.jumlah),
      formatRupiah(item.subtotal),
    ]),
    columnStyles: {
      1: { halign: 'center', cellWidth: 10 },
      2: { halign: 'right', cellWidth: 22 },
    },
  });

  const finalY = (doc.lastAutoTable?.finalY || y + 20) + 5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text(`Total Tagihan : ${formatRupiah(pembayaran.total_tagihan)}`, 5, finalY);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text(`Uang Diterima : ${formatRupiah(pembayaran.uang_diterima)}`, 5, finalY + 4.5);
  doc.text(`Kembalian     : ${formatRupiah(pembayaran.kembalian)}`, 5, finalY + 9);

  doc.setFontSize(7.5);
  doc.text('Terima kasih atas kunjungan Anda.', 40, finalY + 17, { align: 'center' });

  doc.save(`nota-${pesanan.kode_pesanan}-${pembayaran.jenis}.pdf`);
}

export function downloadSalesReportPdf({
  startDate,
  endDate,
  summary,
  dailyRows,
  bestSellers,
  cancelledRows,
}) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.setTextColor(44, 30, 26);
  doc.text(`Laporan Penjualan - ${BRAND.name}`, 14, 18);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(107, 91, 83);
  const periodLabel = `${startDate ? formatDate(startDate) : 'Awal'} s.d. ${
    endDate ? formatDate(endDate) : 'Hari Ini'
  }`;
  doc.text(`Periode: ${periodLabel} | Dicetak: ${formatDateTime(new Date().toISOString())}`, 14, 24);

  autoTable(doc, {
    startY: 30,
    head: [['Ringkasan Periode', 'Nilai']],
    body: [
      ['Omzet Bersih (Lunas, Tanpa Refund)', formatRupiah(summary.omzetBersih)],
      ['Jumlah Transaksi Pembayaran Lunas', String(summary.jumlahTransaksi)],
      ['Total Pembayaran Tunai', formatRupiah(summary.totalTunai)],
      ['Total Pembayaran Non-Tunai (Simulasi)', formatRupiah(summary.totalNonTunai)],
      ['Jumlah Pesanan Dibatalkan', String(summary.jumlahBatal)],
      ['Total Nominal Refund', formatRupiah(summary.totalRefund)],
    ],
    headStyles: { fillColor: [184, 92, 56], textColor: [255, 255, 255] },
    styles: { fontSize: 9, textColor: [44, 30, 26] },
    columnStyles: { 1: { halign: 'right', fontStyle: 'bold' } },
  });

  const dailyStartY = (doc.lastAutoTable?.finalY || 75) + 10;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(44, 30, 26);
  doc.text('Rekap Penjualan Harian (Omzet Bersih)', 14, dailyStartY);

  autoTable(doc, {
    startY: dailyStartY + 4,
    head: [['Tanggal', 'Transaksi', 'Tunai', 'Non-Tunai', 'Omzet Bersih']],
    body:
      dailyRows.length > 0
        ? dailyRows.map((row) => [
            formatDate(row.tanggal),
            String(row.jumlah_transaksi),
            formatRupiah(row.total_tunai),
            formatRupiah(row.total_non_tunai),
            formatRupiah(row.omzet_bersih),
          ])
        : [['Tidak ada transaksi lunas pada periode ini', '-', '-', '-', 'Rp 0']],
    headStyles: { fillColor: [243, 237, 226], textColor: [44, 30, 26] },
    styles: { fontSize: 8.5, textColor: [44, 30, 26] },
    columnStyles: {
      1: { halign: 'right' },
      2: { halign: 'right' },
      3: { halign: 'right' },
      4: { halign: 'right', fontStyle: 'bold' },
    },
  });

  const bestStartY = (doc.lastAutoTable?.finalY || dailyStartY + 30) + 10;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Menu Terlaris', 14, bestStartY);

  autoTable(doc, {
    startY: bestStartY + 4,
    head: [['Peringkat', 'Nama Menu', 'Kategori', 'Terjual', 'Total Omzet']],
    body:
      bestSellers.length > 0
        ? bestSellers.map((item, idx) => [
            String(idx + 1),
            item.nama_menu,
            item.nama_kategori,
            `${item.total_terjual} porsi`,
            formatRupiah(item.total_omzet),
          ])
        : [['-', 'Belum ada data penjualan menu', '-', '-', 'Rp 0']],
    headStyles: { fillColor: [243, 237, 226], textColor: [44, 30, 26] },
    styles: { fontSize: 8.5, textColor: [44, 30, 26] },
    columnStyles: { 3: { halign: 'right' }, 4: { halign: 'right' } },
  });

  if (cancelledRows.length > 0) {
    const cancelStartY = (doc.lastAutoTable?.finalY || bestStartY + 30) + 10;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('Rekap Pembatalan & Refund', 14, cancelStartY);

    autoTable(doc, {
      startY: cancelStartY + 4,
      head: [['Kode Pesanan', 'Pelanggan', 'Status Bayar', 'Alasan Batal', 'Total']],
      body: cancelledRows.map((row) => [
        row.kode_pesanan,
        row.nama_pelanggan,
        row.status_bayar === 'refund' ? 'Refund' : 'Belum Bayar',
        row.alasan_batal || '-',
        formatRupiah(row.total),
      ]),
      headStyles: { fillColor: [254, 226, 226], textColor: [153, 27, 27] },
      styles: { fontSize: 8, textColor: [44, 30, 26] },
      columnStyles: { 4: { halign: 'right' } },
    });
  }

  doc.save(`laporan-penjualan-${startDate || 'awal'}_sd_${endDate || 'akhir'}.pdf`);
}

export function downloadSalesReportExcel({
  startDate,
  endDate,
  summary,
  dailyRows,
  bestSellers,
  cancelledRows,
}) {
  const wb = XLSX.utils.book_new();

  const summarySheet = XLSX.utils.json_to_sheet([
    { Indikator: 'Periode', Nilai: `${startDate || 'Awal'} s.d. ${endDate || 'Hari Ini'}` },
    { Indikator: 'Omzet Bersih (Tanpa Refund)', Nilai: Math.round(summary.omzetBersih) },
    { Indikator: 'Jumlah Transaksi Lunas', Nilai: summary.jumlahTransaksi },
    { Indikator: 'Total Tunai', Nilai: Math.round(summary.totalTunai) },
    { Indikator: 'Total Non-Tunai (Simulasi)', Nilai: Math.round(summary.totalNonTunai) },
    { Indikator: 'Jumlah Pesanan Dibatalkan', Nilai: summary.jumlahBatal },
    { Indikator: 'Total Refund', Nilai: Math.round(summary.totalRefund) },
  ]);
  XLSX.utils.book_append_sheet(wb, summarySheet, 'Ringkasan');

  const dailySheet = XLSX.utils.json_to_sheet(
    dailyRows.map((row) => ({
      Tanggal: row.tanggal,
      Jumlah_Transaksi: row.jumlah_transaksi,
      Jumlah_Pesanan: row.jumlah_pesanan,
      Tunai_IDR: Math.round(Number(row.total_tunai || 0)),
      Non_Tunai_IDR: Math.round(Number(row.total_non_tunai || 0)),
      Omzet_Bersih_IDR: Math.round(Number(row.omzet_bersih || 0)),
    }))
  );
  XLSX.utils.book_append_sheet(wb, dailySheet, 'Penjualan Harian');

  const menuSheet = XLSX.utils.json_to_sheet(
    bestSellers.map((item, idx) => ({
      Peringkat: idx + 1,
      Nama_Menu: item.nama_menu,
      Kategori: item.nama_kategori,
      Harga_Satuan_IDR: Math.round(Number(item.harga || 0)),
      Total_Terjual: Number(item.total_terjual || 0),
      Total_Omzet_IDR: Math.round(Number(item.total_omzet || 0)),
    }))
  );
  XLSX.utils.book_append_sheet(wb, menuSheet, 'Menu Terlaris');

  const cancelSheet = XLSX.utils.json_to_sheet(
    cancelledRows.map((row) => ({
      Kode_Pesanan: row.kode_pesanan,
      Tanggal: row.tanggal,
      Nama_Pelanggan: row.nama_pelanggan,
      Status_Bayar: row.status_bayar,
      Alasan_Batal: row.alasan_batal || '-',
      Total_IDR: Math.round(Number(row.total || 0)),
    }))
  );
  XLSX.utils.book_append_sheet(wb, cancelSheet, 'Pembatalan & Refund');

  XLSX.writeFile(wb, `laporan-penjualan-${startDate || 'awal'}_sd_${endDate || 'akhir'}.xlsx`);
}
