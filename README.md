# Platform Tryout CPNS 2026–2027 (Sistem CAT Online)

Platform web layanan Tryout SKD CPNS 2026–2027 berbasis **Computer Assisted Test (CAT)** dengan sistem jadwal batch harian (maksimal 7 batch/hari, 100 peserta/batch), pembayaran QRIS statis dengan nominal unik, pengawasan anti-cheating berlapis, penilaian otomatis (TWK, TIU, TKP), ranking realtime, dan export Excel.

## Arsitektur & Teknologi
- **Frontend**: React 18, Vite, React Router, Tailwind CSS, Axios, React Hook Form + Zod, Socket.IO Client, Recharts.
- **Backend**: Node.js, Express.js, Sequelize ORM, MySQL 8.0, Socket.IO, JWT, Bcrypt, NodeMailer, ExcelJS, Multer, Helmet, CORS, Rate Limiting.

## Prasyarat
- Node.js v20+
- MySQL 8.0+

## Instalasi & Menjalankan Lokal

### 1. Setup Database MySQL
Buat database MySQL:
```sql
CREATE DATABASE cpns_tryout_2026 CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

### 2. Setup Backend
```bash
cd backend
cp .env.example .env
# Sesuaikan konfigurasi DB_*, JWT_*, dan SMTP_* di .env
npm install
npm run migrate
npm run seed
npm run dev
```
Backend berjalan di `http://localhost:5000`.

**Akun Demo Hasil Seeder:**
- **Super Admin**: `admin@tryoutcpns.id` / `Admin123!`
- **Verifikator QRIS**: `verifikator@tryoutcpns.id` / `Admin123!`
- **Peserta**: `peserta@tryoutcpns.id` / `Peserta123!`

### 3. Setup Frontend
```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```
Frontend berjalan di `http://localhost:5173`.

## Menjalankan Automated Test & Load Test
```bash
cd backend
npm test
node tests/loadTest100.js
```

## Docker Compose (Opsional)
```bash
docker-compose up -d --build
```
