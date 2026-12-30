# 🛒 DuoMart — Co-op Supermarket (PWA)

Game co-op mengelola supermarket berdua bergaya **Overcooked**, berorientasi **landscape**, tempo santai namun memacu adrenalin saat **Jam Ramai (Rush Hour)**!

## 🌐 Main Online (GitHub Pages + P2P)
Versi statis otomatis ter-deploy melalui GitHub Actions (`.github/workflows/pages.yml`) ke:
`https://defriyandagusmann.github.io/duomart/`

Multiplayer 2 HP otomatis memakai **PeerJS (WebRTC P2P)** saat di GitHub Pages (tanpa server berbayar / tanpa tidur), dan otomatis memakai **WebSocket relay** saat dijalankan dengan server Node.js (`npm start`).

## ✨ Fitur Utama
- **3 Mode Bermain**:
  - **Solo (+ Partner AI)**: Tetap seru berdua dengan partner otomatis yang bisa dimatikan/nyalakan.
  - **Online (2 HP via Room Code)**: Pemain 1 membuat ruangan dan membagikan kode 4 huruf ke Pemain 2.
  - **Lokal (1 Layar)**: P1 (`WASD` + `Space` + `Shift`) dan P2 (`Panah` + `Enter` + `Right Shift`).
- **Mekanik Supermarket Seru**:
  - Ambil kardus stok dari gudang (`Roti`, `Susu`, `Buah`, dan `Minum`).
  - Isi rak sebelum kosong! Muncul indikator `TIPIS!` / `HABIS!`.
  - Layani antrean kasir dengan tahan/tap tombol **SCAN!** untuk combo & tips cepat.
  - Bersihkan tumpahan lantai dengan **Alat Pel** supaya tidak terpeleset saat dash.
  - **Jam Ramai (32 detik terakhir)**: Arus pelanggan lebih cepat & bonus tips `+25%`.
- **Progres Tycoon & Upgrade Toko**:
  - Simpan progres otomatis di perangkat (`localStorage`).
  - Upgrade bersama: `Rak Minuman`, `Kasir Kedua`, `Sepatu Kilat`, `Scanner Turbo`, `Rak Jumbo`, dan `Bot Pembantu`.
- **PWA Siap Install (Android & iOS)**:
  - `manifest.json` (`fullscreen` + `landscape`), `sw.js` offline cache, dan ikon khusus.

## 📲 Cara Install di Android & iOS (PWA)
- **Android (Chrome)**: Buka URL HTTPS game → klik tombol **Install App** (atau menu `⋮` → *Tambahkan ke layar utama*).
- **iOS (Safari)**: Buka URL HTTPS game → klik ikon **Share** → pilih **Add to Home Screen**.

## 🚀 Cara Menjalankan Lokal (Mode WebSocket Server)
```bash
npm install
npm start
```
Buka di browser: `http://localhost:3000`
