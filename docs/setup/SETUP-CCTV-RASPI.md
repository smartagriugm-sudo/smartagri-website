# 📹 Penjembatan CCTV di Raspberry Pi 5

Memindahkan penjembatan CCTV plant factory (go2rtc, gerbang, Cloudflare Tunnel)
dari PC Windows ke **Raspberry Pi 5**, supaya kamera tampil di ERP agrosphere
24 jam tanpa PC yang harus menyala dan login. Cara kerja dan keamanannya sama
dengan [`SETUP-CCTV.md`](SETUP-CCTV.md); yang berubah hanya mesinnya.
Perkiraan waktu: 30 sampai 45 menit.

```
Kamera Bardi ──Wi-Fi──┐
                      ├── router sumberairpegunungan ── internet ── Cloudflare ── cctv.smart-agri.id
Raspberry Pi 5 ──LAN──┘
  ├─ cctv-go2rtc    127.0.0.1:1984  ambil video RTSP dari kamera
  ├─ cctv-gateway   127.0.0.1:1985  cek tiket, teruskan video, PTZ
  └─ cctv-tunnel    koneksi keluar ke Cloudflare (tanpa buka port)
```

Pengaturan di Vercel (`CCTV_BASE_URL`, `CCTV_SECRET`) dan di Cloudflare
**tidak berubah**: Pi memakai tunnel dan kunci bersama yang sama dengan PC.

## Yang perlu disiapkan

| Kebutuhan | Keterangan |
|---|---|
| Raspberry Pi 5 (4 GB) | Sudah ada |
| microSD 32 GB atau lebih | Kelas **A2** (mis. SanDisk Extreme/Ultra A2). Atau SSD NVMe/USB, lebih tahan |
| Adaptor daya resmi 27 W (USB-C 5V 5A) | Adaptor HP biasa sering kurang daya |
| Kabel LAN | Dari Pi ke router `sumberairpegunungan` |
| PC penjembatan lama (Windows) | Sumber file rahasia: `secret.yaml`, `cctv-secret.txt` |
| Pembaca kartu microSD | Di PC tersebut |
| [Raspberry Pi Imager](https://www.raspberrypi.com/software/) | Pasang di PC tersebut |

Semua file Pi ada di [`docs/setup/cctv/raspi/`](cctv/raspi/):

| File | Fungsi |
|---|---|
| `siapkan-sd.ps1` | (Windows) menyalin semua yang dibutuhkan ke kartu microSD |
| `install.sh` | (Pi) memasang Node.js, go2rtc, cloudflared, dan layanan otomatis |
| `cctv-go2rtc.service`, `cctv-gateway.service`, `cctv-tunnel.service` | Layanan systemd, menyala sendiri saat Pi boot |
| `cctv-cek` | (Pi) pemeriksaan kesehatan satu perintah, untuk setiap kamera |
| `cctv-kamera` | (Pi) tambah, ganti IP, atau hapus kamera tanpa membuka `secret.yaml` |
| `kirim-ke-pi.ps1` | (Windows) memperbarui Pi yang sudah terpasang lewat jaringan |

---

## Langkah 1: tulis sistem operasi ke microSD

1. Colokkan microSD ke PC, buka **Raspberry Pi Imager**.
2. **Raspberry Pi Device**: `Raspberry Pi 5`.
3. **Operating System**: `Raspberry Pi OS (other)` → **`Raspberry Pi OS Lite (64-bit)`**.
   Versi Lite tanpa desktop: lebih ringan, dan Pi ini tidak memakai layar.
4. **Storage**: pilih microSD. Pastikan benar, isinya akan dihapus.
5. Klik **Next** → **Edit Settings** (OS customisation), isi:

   | Tab | Isian |
   |---|---|
   | General | Hostname: **`cctv-bridge`** |
   | General | Username: **`smartagri`**, password: buat sendiri lalu simpan di password manager |
   | General | Wireless LAN: **kosongkan** (Pi memakai kabel LAN). Boleh diisi `sumberairpegunungan` sebagai cadangan, country `ID` |
   | General | Locale: Time zone **`Asia/Jakarta`**, keyboard `us` |
   | Services | **Enable SSH** → *Use password authentication* |

6. **Save** → **Yes** → tunggu proses tulis dan verifikasi selesai.

## Langkah 2: salin paket penjembatan ke microSD

Setelah Imager selesai, cabut lalu colokkan lagi microSD. Windows menampilkan
drive bernama **`bootfs`**. (Kalau Windows menawarkan *format* untuk partisi
lain, pilih **Cancel**: itu partisi Linux, memang tidak terbaca Windows.)

Buka PowerShell **sebagai Administrator** di root repo, lalu jalankan:

```powershell
powershell -ExecutionPolicy Bypass -File docs\setup\cctv\raspi\siapkan-sd.ps1
```

Skrip menyalin ke `bootfs\cctv-bridge\`:
- program dan pengaturan dari repo;
- `secret.yaml` dan `cctv-secret.txt` dari folder penjembatan lama
  (`%USERPROFILE%\cctv-bridge` atau `C:\cctv-bridge`, dicari otomatis);
- token Cloudflare Tunnel dari `C:\ProgramData\cloudflared\token` (butuh
  Administrator; kalau tidak terbaca, `install.sh` akan memintanya nanti).

Isi file rahasia tidak ditampilkan. Kalau folder lama ada di tempat lain:
`... siapkan-sd.ps1 -BridgeDir D:\folder\lain`.

Lalu **Eject** microSD dari Windows.

## Langkah 3: nyalakan Pi dan masuk lewat SSH

1. Pasang microSD di Pi, sambungkan **kabel LAN ke router
   `sumberairpegunungan`**, lalu colokkan adaptor daya.
2. Tunggu 2 sampai 3 menit (boot pertama lebih lama).
3. Dari PC yang tersambung ke router yang sama, buka PowerShell:
   ```powershell
   ssh smartagri@cctv-bridge.local
   ```
   Ketik `yes` saat ditanya *fingerprint*, lalu password dari langkah 1.

   Kalau `cctv-bridge.local` tidak ditemukan, cari IP Pi di halaman admin router
   (daftar perangkat, nama `cctv-bridge`), lalu `ssh smartagri@192.168.1.x`.

## Langkah 4: jalankan pemasang

Di jendela SSH:

```bash
sudo bash /boot/firmware/cctv-bridge/install.sh
```

Pemasang berjalan sekitar 3 sampai 5 menit dan menampilkan 6 tahap. Kalau
token tunnel belum ikut tersalin, pemasang memintanya:
Cloudflare → **Zero Trust → Networks → Tunnels** → tunnel CCTV → **Edit** →
pilih **Debian, 64-bit** → salin teks panjang setelah kata `install` (diawali
`eyJ`) → tempel di jendela SSH (klik kanan) → Enter. Token tidak tampil di layar.

Di akhir, pemasang menjalankan `cctv-cek`. Hasil yang diharapkan:

```
  OK    layanan cctv-go2rtc berjalan
  OK    layanan cctv-gateway berjalan
  OK    layanan cctv-tunnel berjalan
  OK    kamera 192.168.1.108 menjawab di port RTSP 8554
  OK    go2rtc mendapat gambar dari kamera (18131 byte)
  OK    gerbang lokal :1985 sehat
  OK    https://cctv.smart-agri.id/health sehat (tunnel)
Semua beres (7/7).
```

## Langkah 5: kunci IP di router

Buka admin router (`http://192.168.1.1`) → **DHCP → Address Reservation**,
lalu kunci:
- **kamera** di IP-nya sekarang (MAC `6C-22-1A-05-FB-98`, saat ini `192.168.1.108`);
- **Raspberry Pi** (`cctv-bridge`) di IP-nya sekarang.

Tanpa ini, IP kamera bisa berubah setelah router restart dan video berhenti
(seperti kejadian 4 Desember 2026, IP pindah dari `.105` ke `.108`).

## Langkah 6: cek di ERP

Buka `https://agrosphere.smart-agri.id/plant-factory`, login, lalu klik ikon
kamera di model 3D. Video harus tampil dengan label **Live**, dan tombol PTZ
memutar kamera.

## Langkah 7: matikan penjembatan di PC lama

Lakukan **setelah langkah 6 berhasil**. Selama keduanya menyala, Cloudflare
membagi pengunjung ke PC dan Pi, jadi tidak ada yang putus.

Di PC lama, PowerShell **sebagai Administrator**:

```powershell
Stop-Service Cloudflared; Set-Service Cloudflared -StartupType Disabled
Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -match 'cctv-bridge|go2rtc|cctv-gateway' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }
```

Lalu hapus pintasan `start-hidden.vbs` dari folder Startup (**Win+R** →
`shell:startup`), atau task `smartagri go2rtc` dan `smartagri cctv gateway`
bila memakai Cara B di `SETUP-CCTV.md`. Biarkan folder penjembatan lama sebagai
cadangan.

Terakhir, cek lagi dari HP (data seluler): `https://cctv.smart-agri.id/health`
tetap `{"ok":true}`. Sekarang jawabannya datang dari Pi.

---

## Pemakaian sehari-hari

Masuk ke Pi: `ssh smartagri@cctv-bridge.local`.

| Keperluan | Perintah |
|---|---|
| Cek kesehatan | `sudo cctv-cek` |
| Lihat catatan | `journalctl -u cctv-go2rtc -n 50` (ganti `cctv-gateway` / `cctv-tunnel`) |
| Restart semua | `sudo systemctl restart cctv-go2rtc cctv-gateway cctv-tunnel` |
| Daftar kamera | `sudo cctv-kamera daftar` |
| Ganti IP kamera | `sudo cctv-kamera ganti-ip plant_factory 192.168.1.x` |
| Ganti password kamera | `sudo cctv-kamera hapus <nama>`, lalu `sudo cctv-kamera tambah <nama> <IP>` |
| Tambah domain yang boleh memutar video | `sudo systemctl edit --full cctv-gateway`, ubah `CCTV_ORIGINS`, simpan |
| Matikan Pi dengan aman | `sudo poweroff`, tunggu lampu hijau mati, baru cabut daya |

**Memakai Pi yang sama untuk tugas lain** (mis. lengan robot): CCTV boleh
dibiarkan menyala (sekitar 300 MB RAM). Untuk mematikannya sementara:

```bash
sudo systemctl disable --now cctv-go2rtc cctv-gateway cctv-tunnel   # matikan, tidak menyala saat boot
sudo systemctl enable --now cctv-go2rtc cctv-gateway cctv-tunnel    # nyalakan lagi
```

Selama dimatikan, ERP menampilkan kamera **Offline**. Itu wajar.

**Memperbarui Pi** setelah file di `docs/setup/cctv/` berubah: dari PC yang
satu jaringan dengan Pi, di root repo:

```powershell
powershell -ExecutionPolicy Bypass -File docs\setup\cctv\raspi\kirim-ke-pi.ps1
```

Skrip mengirim program terbaru lewat jaringan lalu menjalankan `install.sh` di
Pi. Password Pi diminta dua kali. File rahasia yang sudah terpasang tetap dipakai.

## Menambah kamera

Gerbang mendukung beberapa kamera Bardi sekaligus. Setiap kamera punya nama
stream yang sama di Pi dan di ERP (`web/src/lib/pf/cctv.ts`):

| Nama stream | Kamera di model 3D | Letak |
|---|---|---|
| `plant_factory` | `CCTV-GROW` | Grow room (kamera pertama) |
| `control_room` | `CCTV-CONTROL` | Ruang kontrol (kamera kedua) |

1. **Pasang kamera di aplikasi Tuya Smart** dengan akun lab yang sama, lalu
   sambungkan ke Wi-Fi `sumberairpegunungan` (2,4 GHz). Ikuti langkah 1 di
   [`SETUP-CCTV.md`](SETUP-CCTV.md): aktifkan **ONVIF**, buat password **8 sampai
   12 huruf dan angka**, dan catat **IP** di halaman ONVIF.
2. **Kunci IP kamera baru di router** (langkah 5 di atas).
3. **Perbarui Pi** bila belum (`kirim-ke-pi.ps1`, lihat di atas). Versi lama
   gerbang hanya mengenal satu kamera.
4. **Daftarkan kamera di Pi** (lewat SSH):
   ```bash
   sudo cctv-kamera tambah control_room 192.168.1.x
   ```
   Ketik password ONVIF dua kali (tidak tampil). Perintah ini menambah dua baris
   ke `secret.yaml`, menjalankan ulang go2rtc dan gerbang, lalu mencoba mengambil
   gambar dari kamera baru.
5. **Cek:** `sudo cctv-cek` menampilkan dua baris untuk setiap kamera.
6. **Di ERP**, panel kamera (ikon kamera di strip kanan model 3D) punya pilihan
   **Grow room** dan **Control room**. Tombol kamera di halaman Plant factory
   berpindah ke kamera berikutnya setiap ditekan. Mengarahkan kursor ke kamera di
   model 3D memutar kamera itu.

Kamera ketiga dan seterusnya: tambahkan dulu objek kameranya di model 3D dan
entrinya di `CCTV_FEEDS` (`web/src/lib/pf/cctv.ts`), lalu ulangi langkah di atas
dengan nama stream yang baru.

Setiap kamera yang sedang ditonton memakai upload sekitar 0,5 sampai 1 Mbps (SD)
atau 2 sampai 4 Mbps (HD) dari internet router. Dua kamera HD sekaligus lewat 4G
bisa patah-patah; pakai SD, atau pindahkan Pi ke eduroam.

## Keamanan

- File rahasia hanya ada di `/etc/cctv-bridge/` (pemilik `root`, grup `cctv`,
  izin `640`). Pemasang menghapusnya dari partisi `bootfs` setelah dipindahkan,
  karena partisi itu terbaca dari komputer mana pun.
- Ketiga layanan berjalan sebagai user sistem `cctv` tanpa login dan tanpa hak
  tulis ke sistem.
- go2rtc dan gerbang hanya mendengarkan `127.0.0.1`; tidak ada port yang
  dibuka ke jaringan. Akses dari internet hanya lewat tunnel ke port 1985.
- Ganti password user `smartagri` bila pernah dibagikan: `passwd`.
- Pembaruan keamanan bulanan: `sudo apt update && sudo apt full-upgrade -y`.

## Kalau ada masalah

| Gejala (`cctv-cek`) | Penyebab | Solusi |
|---|---|---|
| `install.sh`: "Pi belum tersambung ke internet" | Kabel LAN atau router | Cek lampu port LAN, coba `ping -c3 1.1.1.1` |
| `install.sh`: "secret.yaml tidak ada" | Langkah 2 belum lengkap | Jalankan `siapkan-sd.ps1` lagi, atau salin dengan `scp` ke `/boot/firmware/cctv-bridge/` |
| Kamera tidak menjawab di port 8554 | IP kamera berubah, atau kamera mati | Cari IP baru di aplikasi Tuya (halaman ONVIF), lalu `sudo cctv-kamera ganti-ip <nama> <IP>`; kunci IP (langkah 5) |
| go2rtc belum mendapat gambar, kamera menjawab | Password ONVIF salah, atau FFmpeg belum ada | Lihat `journalctl -u cctv-go2rtc`; bila `wrong response on DESCRIBE`, `cctv-kamera hapus` lalu `tambah` dengan password benar. Bila FFmpeg hilang: `sudo apt install -y ffmpeg` |
| ERP: kamera ruang kontrol "Offline", grow room jalan | Kamera kedua belum didaftarkan, atau gerbang di Pi masih versi lama | `sudo cctv-kamera daftar`; perbarui Pi dengan `kirim-ke-pi.ps1` |
| Tunnel tidak menjawab | Token salah, atau tunnel dihapus | `journalctl -u cctv-tunnel -n 30`; ganti token: `sudo nano /etc/cctv-bridge/tunnel-token`, restart |
| Semua OK, ERP "Camera offline" | Domain ERP tidak ada di `CCTV_ORIGINS` | Tambahkan domainnya (lihat Pemakaian sehari-hari) |
| Semua OK, gerbang menolak tiket | `CCTV_SECRET` di Vercel beda dengan Pi | Samakan isi `/etc/cctv-bridge/cctv-secret.txt` dengan Vercel |
| Pi restart sendiri | Daya kurang | Pakai adaptor resmi 27 W |
| `cctv-bridge.local` tidak ditemukan | Windows belum mengenali nama `.local` | Pakai IP Pi dari halaman admin router |
