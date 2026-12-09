# Padel Host
Alat untuk host sesi **Mexicano / Americano** padel. PWA statis tanpa server; data di localStorage.

Menyelesaikan masalah host:
- **Partner dikunci sebagian** (🔒): pasangan tetap satu tim, sisanya berotasi.
- **Pemain telat / pulang duluan**: tandai Hadir/Belum kapan saja; ronde yang belum diisi skor disusun ulang otomatis.
- **Tetap adil**: peringkat = rata-rata poin per laga; pemain istirahat bergantian (yang paling sedikit main didahulukan).
- Hindari partner & lawan berulang; tukar pemain manual; salin klasemen ke WhatsApp.

- **Impor dari Reclub**: tempel link `reclub.co/m/KODE`; hanya peserta terkonfirmasi diambil. Reclub memblokir akses langsung dari browser, jadi tersedia ambil lewat proxy publik (best-effort) atau tempel manual data/daftar nama.

Tes: `node test.js` (mesin), `node test-reclub.js` (parser).
