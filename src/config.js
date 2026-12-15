module.exports = {
  KOIN_PER_RP: 10000,
  MIN_WD_BIASA: 20000,
  MIN_WD_VIP: 10000,
  MAX_WD_BIASA: 50000,
  MAX_WD_VIP: 100000,
  FEE_WD_BIASA: 2000,
  FEE_WD_VIP: 0,
  VIP_PRICE: 15000,
  BIBIT: {
    padi: { nama: 'Padi', hargaKoin: 100, waktuJam: 1, hasilKoin: 180 },
    jagung: { nama: 'Jagung', hargaKoin: 500, waktuJam: 3, hasilKoin: 950 },
    cabai: { nama: 'Cabai', hargaKoin: 1200, waktuJam: 6, hasilKoin: 2600 },
    stroberi: { nama: 'Stroberi', hargaKoin: 3000, waktuJam: 12, hasilKoin: 7500 },
    stroberi_emas: { nama: 'Stroberi Emas (VIP)', hargaDiamond: 150, waktuJam: 12, hasilKoin: 20000, vipOnly: true }
  },
  HEWAN: {
    ayam: { nama: 'Ayam', hargaKoin: 5000, hasilKoin: 300, intervalJam: 2 },
    ayam_super: { nama: 'Ayam Super (VIP)', hargaKoin: 15000, hasilKoin: 600, intervalJam: 1, vipOnly: true },
    sapi: { nama: 'Sapi', hargaKoin: 50000, hasilKoin: 2500, intervalJam: 8 }
  },
  PAKET_DEPOSIT: [
    { id: 'tani', nama: 'Paket Tani', harga: 10000, diamond: 100 },
    { id: 'juragan', nama: 'Paket Juragan', harga: 25000, diamond: 280 },
    { id: 'sultan', nama: 'Paket Sultan', harga: 50000, diamond: 600 },
    { id: 'raja', nama: 'Paket Raja Kebun', harga: 100000, diamond: 1300 }
  ],
  ITEM_DIAMOND: {
    pupuk_instan: { nama: 'Pupuk Instan', diamond: 20, desc: 'Panen langsung 1 lahan' },
    traktor: { nama: 'Traktor Mini 1 Hari', diamond: 100, desc: 'Panen semua lahan 1 klik + hasil +10%' },
    kandang_auto: { nama: 'Kandang Auto', diamond: 300, desc: 'Auto kasih makan & panen ternak' },
    lahan_premium: { nama: 'Lahan Premium', diamond: 500, desc: 'Hasil panen x2' },
    skin_sultan: { nama: 'Skin Kebun Sultan', diamond: 200, desc: 'Gaya doang, biar kelihatan Sultan' }
  }
};
