# 🛒 DuoMart — Co-op Supermarket (PWA)

Game co-op mengelola supermarket berdua bergaya **Overcooked**, berorientasi **landscape**, tempo santai namun memacu adrenalin saat **Jam Ramai (Rush Hour)**!

## ✨ Fitur Utama
- **3 Mode Bermain**:
  - **Main Solo (+ Partner AI)**: Tetap seru berdua dengan partner otomatis yang bisa dimatikan/nyalakan.
  - **Co-op Online (2 HP via Room Code)**: Pemain 1 membuat ruangan dan membagikan kode 4 huruf ke Pemain 2 lewat WebSocket real-time.
  - **Lokal 2 Pemain (1 Layar)**: P1 (`WASD` + `Space` + `Shift`) dan P2 (`Panah` + `Enter` + `Right Shift`).
- **Mekanik Supermarket Seru**:
  - Ambil kardus stok dari gudang (`Roti`, `Susu`, `Buah`, dan `Minuman`).
  - Isi rak sebelum kosong! Muncul indikator `TIPIS!` / `HABIS!`.
  - Layani antrean kasir dengan tahan/tap tombol **SCAN!** untuk combo & tips cepat.
  - Bersihkan tumpahan lantai dengan **Alat Pel** supaya tidak terpeleset saat dash.
  - **Jam Ramai (32 detik terakhir)**: Arus pelanggan lebih cepat & bonus tips `+25%`.
- **Progres Tycoon & Upgrade Toko**:
  - Simpan progres otomatis di perangkat (`localStorage`).
  - Upgrade bersama: `Rak Minuman`, `Kasir Kedua`, `Sepatu Kilat`, `Scanner Turbo`, `Rak Jumbo`, dan `Bot Pembantu`.
- **PWA Siap Install (Android & iOS)**:
  - `manifest.json` (`fullscreen` + `landscape`), `sw.js` offline cache, dan ikon khusus.

## 🚀 Cara Menjalankan Lokal
```bash
npm install
npm start
```
Buka di browser: `http://localhost:3000`

## 📲 Cara Install di Android & iOS (PWA)
Supaya bisa dimainkan berdua dari HP berbeda secara online, deploy folder proyek ini ke hosting Node.js yang mendukung WebSocket & HTTPS (mis. **Render**, **Railway**, atau **Fly.io** — semuanya punya tier gratis/murah):
- **Android (Chrome)**: Buka URL game → klik tombol **Install App** (atau menu `⋮` → *Tambahkan ke layar utama*).
- **iOS (Safari)**: Buka URL game → klik ikon **Share** → pilih **Add to Home Screen**.
