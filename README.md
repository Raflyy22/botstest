# KEBUN SULTAN - Bot Telegram Game
Fitur: Kebun, Ternak, Deposit QRIS Manual (DANA/GoPay/SeaBank), VIP Rp 15.000 Permanen, WD Hanya ke DANA

## Cara Pasang di HP Android (10 Menit, Gratis)

### 1. Buat Bot
Telegram > cari @BotFather > /newbot > dapat TOKEN

### 2. Buat Firebase (Gratis)
firebase.google.com > Buat Project > Aktifkan Firestore (test mode) + Storage
Project Settings > Service Accounts > Generate new private key > Download JSON
Ambil: project_id, client_email, private_key

### 3. Hosting Gratis - Render
render.com > New Web Service > Connect GitHub
Upload folder ini ke GitHub, pilih repo itu di Render
Build: npm install | Start: npm start
Isi Env: BOT_TOKEN, ADMIN_ID, FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY
Deploy

### 4. Cari Telegram ID Kamu (ADMIN_ID)
Chat @userinfobot di Telegram

### 5. Upload QRIS (Admin)
Di bot ketik /admin, lalu kirim foto QRIS dengan caption:
/qris_dana  atau  /qris_gopay  atau  /qris_seabank
Bisa juga tambah nama: /qris_dana Budi

### 6. Test
/start > Tanam > Panen > Deposit > WD
WD: /wd 20000 081234567890

### Ubah Harga?
Edit src/config.js saja, lalu Redeploy di Render.

### Penting
Deposit untuk beli Diamond & Item Virtual, bukan investasi. Diamond tidak bisa diuangkan.
WD hanya ke DANA. Deposit manual, admin WAJIB cek mutasi sebelum Approve.
