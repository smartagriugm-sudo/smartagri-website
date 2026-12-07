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
  ├─ cctv-gateway   127.0.0.1:1985  cek tiket, teruskan video, PTZ, jumlah orang
  ├─ cctv-deteksi   127.0.0.1:1986  deteksi orang (YOLOX-nano), hanya angka dan posisi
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
| `cctv-go2rtc.service`, `cctv-gateway.service`, `cctv-tunnel.service`, `cctv-deteksi.service` | Layanan systemd, menyala sendiri saat Pi boot |
| `deteksi.py` | (Pi) deteksi orang di setiap kamera, lihat [Deteksi orang](#deteksi-orang) |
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
  OK    layanan cctv-deteksi berjalan
  OK    plant_factory: kamera 192.168.1.108 menjawab di port RTSP 8554
  OK    plant_factory: go2rtc mendapat gambar (18131 byte)
  OK    deteksi orang :1986 menjawab
  info  plant_factory: 0 orang terlihat
  OK    gerbang lokal :1985 sehat
  OK    https://cctv.smart-agri.id/health sehat (tunnel)
Semua beres (9/9).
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

Masuk ke Pi: `ssh smartagri@cctv-bridge.local` dari jaringan yang sama, atau `ssh cctv-bridge` lewat
Tailscale dari mana pun (lihat "Akses dari jauh").

| Keperluan | Perintah |
|---|---|
| Cek kesehatan | `sudo cctv-cek` |
| Lihat catatan | `journalctl -u cctv-go2rtc -n 50` (ganti `cctv-gateway` / `cctv-tunnel` / `cctv-deteksi`) |
| Restart semua | `sudo systemctl restart cctv-go2rtc cctv-gateway cctv-tunnel cctv-deteksi` |
| Daftar kamera | `sudo cctv-kamera daftar` |
| Ganti IP kamera | `sudo cctv-kamera ganti-ip plant_factory 192.168.1.x` |
| Ganti password kamera | `sudo cctv-kamera hapus <nama>`, lalu `sudo cctv-kamera tambah <nama> <IP>` |
| Tambah domain yang boleh memutar video | `sudo systemctl edit --full cctv-gateway`, ubah `CCTV_ORIGINS`, simpan |
| Matikan Pi dengan aman | `sudo poweroff`, tunggu lampu hijau mati, baru cabut daya |

**Memakai Pi yang sama untuk tugas lain** (mis. lengan robot): CCTV boleh
dibiarkan menyala (sekitar 300 MB RAM). Untuk mematikannya sementara:

```bash
sudo systemctl disable --now cctv-go2rtc cctv-gateway cctv-tunnel cctv-deteksi   # matikan, tidak menyala saat boot
sudo systemctl enable --now cctv-go2rtc cctv-gateway cctv-tunnel cctv-deteksi    # nyalakan lagi
```

Selama dimatikan, ERP menampilkan kamera **Offline**. Itu wajar.

**Memperbarui Pi** setelah file di `docs/setup/cctv/` berubah: dari PC yang
satu jaringan dengan Pi, di root repo:

```powershell
powershell -ExecutionPolicy Bypass -File docs\setup\cctv\raspi\kirim-ke-pi.ps1
```

Skrip mengirim program terbaru lewat jaringan lalu menjalankan `install.sh` di
Pi. Password Pi diminta dua kali (sekali bila login SSH sudah memakai kunci). File
rahasia yang sudah terpasang tetap dipakai. Dari luar jaringan Pi, lewat Tailscale
(bagian berikut), tambahkan `-Pi cctv-bridge`.

> **Urutan saat format tiket berubah** (mis. tiket bercakupan `view`/`ptz`,
> Desember 2026): perbarui **Pi dulu**, baru deploy situs. Gerbang baru masih
> menerima tiket lama (hanya untuk menonton), tetapi gerbang lama menolak tiket
> baru, sehingga deploy situs lebih dulu membuat semua kamera Offline.

## Akses dari jauh (Tailscale)

Router, Pi, dan kamera ditaruh di plant factory (basement), sedangkan PC perawat di
lab lantai 2. Jaringan `192.168.1.x` hanya ada di basement, dan eduroam tidak
mengizinkan perangkat saling menyambung. Karena itu Pi bergabung ke Tailscale: alamat
tetap yang bisa dijangkau dari mana pun selama Pi tersambung ke internet (eduroam).
Tailscale hanya untuk SSH perawatan; video dan data ERP tetap lewat tunnel Cloudflare.

Pasang sekali, selagi PC masih satu jaringan dengan Pi:

1. Pasang dan login (tautan `login.tailscale.com` yang muncul dibuka di browser, masuk
   dengan akun Tailscale lab):
   ```powershell
   ssh -t smartagri@192.168.1.107 "curl -fsSL https://tailscale.com/install.sh | sudo sh && sudo tailscale up --hostname=cctv-bridge --accept-dns=false && tailscale ip -4"
   ```
   `--accept-dns=false` membiarkan DNS eduroam apa adanya. Tailscale di Linux tidak
   mengambil rute lain, jadi jalur ke kamera di eth0 tidak berubah.
2. Di admin Tailscale (**Machines > cctv-bridge > ... > Disable key expiry**), matikan
   kedaluwarsa kunci. Tanpa ini Pi keluar dari Tailscale setelah 180 hari dan hanya
   bisa dipulihkan di basement.
3. Di PC, tambahkan ke `~/.ssh/config`:
   ```
   Host cctv-bridge
       HostName cctv-bridge
       User smartagri
       IdentityFile ~/.ssh/id_ed25519
       ServerAliveInterval 30
   ```
4. Pasang kunci SSH PC di Pi (password Pi sekali):
   ```powershell
   Get-Content $env:USERPROFILE\.ssh\id_ed25519.pub | ssh cctv-bridge "mkdir -p ~/.ssh && chmod 700 ~/.ssh && cat >> ~/.ssh/authorized_keys && chmod 600 ~/.ssh/authorized_keys"
   ```
5. Pastikan `ssh cctv-bridge` masuk tanpa password, lalu matikan login SSH dengan
   password (`sshd -t` memeriksa dulu, jadi salah ketik tidak mengunci Anda):
   ```powershell
   ssh -t cctv-bridge "echo 'PasswordAuthentication no' | sudo tee /etc/ssh/sshd_config.d/10-key-only.conf && echo 'KbdInteractiveAuthentication no' | sudo tee -a /etc/ssh/sshd_config.d/10-key-only.conf && sudo sshd -t && sudo systemctl reload ssh"
   ```
   Password Pi tetap dipakai untuk `sudo`.
6. Uji seperti di basement: cabut kabel LAN Pi sebentar, lalu `ssh cctv-bridge` dari
   PC. Pasang lagi kabelnya, lalu `sudo cctv-cek`.

Sehari-hari: `ssh cctv-bridge`, lalu `sudo cctv-cek`. Memperbarui Pi:

```powershell
powershell -ExecutionPolicy Bypass -File docs\setup\cctv\raspi\kirim-ke-pi.ps1 -Pi cctv-bridge
```

Perangkat lain (laptop, HP) bisa SSH setelah ikut Tailscale **dan** kuncinya
ditambahkan ke `~/.ssh/authorized_keys` di Pi dari PC yang sudah bisa masuk. Bila
eduroam di basement putus, akses dari jauh dan video ERP ikut putus; Pi lalu hanya
bisa diperiksa di tempat (sambungkan laptop ke router `sumberairpegunungan`, lalu
`ssh smartagri@192.168.1.107` dengan kunci yang sama).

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

## Deteksi orang

`cctv-deteksi` menghitung orang di setiap kamera, langsung di Pi. Model
[YOLOX-nano](https://github.com/Megvii-BaseDetection/YOLOX) (lisensi Apache-2.0,
sekitar 3,6 MB) dijalankan dengan OpenCV DNN pada stream HD, sekitar sekali per
detik per kamera. Gambar HD dibagi dua potong (kiri dan kanan, saling tumpang 12%),
sehingga orang yang jauh dari kamera tampil hampir dua kali lebih besar bagi model
dibanding memakai gambar SD utuh.

Jumlah orang adalah angka yang tercapai **minimal 2 kali dari 5 deteksi terakhir**.
Orang jauh yang hanya kadang terdeteksi tetap terhitung, sedangkan satu deteksi keliru
tidak membuat angka melonjak.

**Yang terlihat di ERP** (panel kamera di model 3D, juga kartu kecil di atas model):

- Lencana di pojok kanan atas video: **"2 people" / "2 orang"**, atau
  **"No one" / "Tidak ada orang"**. Lencana hijau berarti ada orang.
- Di panel kamera, tombol orang menandai setiap orang dengan kotak di atas video.
  Kotak berasal dari deteksi sekitar satu detik sebelumnya, jadi bisa sedikit
  tertinggal ketika orang bergerak cepat.
- Baris di bawah video: siapa yang terlihat sekarang, atau kapan terakhir ada orang
  (sejak Pi terakhir menyala).

Bila Pi belum punya deteksi orang (gerbang versi lama, atau `cctv-deteksi` mati),
ERP tetap memutar video dan hanya tidak menampilkan jumlah orang.

**Memasang** di Pi yang sudah berjalan: perbarui dengan `kirim-ke-pi.ps1` (lihat
Pemakaian sehari-hari). Pemasang menambah paket `python3-opencv` (sekitar 5 menit
dan beberapa ratus MB pada pemasangan pertama), mengunduh model ke
`/opt/cctv-bridge/models/`, dan menyalakan `cctv-deteksi`. Kamera baru dari
`cctv-kamera tambah` ikut dideteksi dalam satu menit.

**Beban Pi:** satu potong sekitar 120 ms, jadi satu pengamatan dua potong sekitar
250 ms; ditambah membuka (decode) stream HD tiap kamera. `sudo cctv-cek` menampilkan
waktu pengamatan per kamera dan beban CPU. Layanan dibatasi dua inti CPU dan 700 MB
RAM, dan mengalah pada video live bila CPU sibuk. Dengan dua kamera, Pi 5 butuh kipas
(Active Cooler).

**Kamera yang dipasang terbalik** (di langit-langit): model dilatih dengan orang tegak,
jadi gambar terbalik membuatnya jauh lebih sering meleset. Cara terbaik adalah
**Flip Screen** di aplikasi Tuya: kamera memutar gambarnya sendiri, video di ERP dan
gambar untuk deteksi sama-sama tegak. Bila Flip Screen tidak dipakai, putar gambar
khusus untuk deteksi dengan `DETEKSI_PUTAR` (di bawah); kotak di ERP tetap tepat
di atas video yang terbalik. Jangan pakai keduanya sekaligus. Arahkan kamera miring
ke ruangan, bukan lurus ke bawah: dari atas, orang hanya terlihat kepala dan bahu,
dan model jarang mengenalinya.

**Mengatur:** tanpa mengubah program: `sudo systemctl edit cctv-deteksi`, lalu tambahkan
baris yang perlu saja, mis.

```ini
[Service]
Environment=DETEKSI_PUTAR=control_room
Environment=DETEKSI_SKOR=0.4
```

| Pengaturan | Default | Kapan diubah |
|---|---|---|
| `DETEKSI_PUTAR` | (kosong) | Nama kamera yang terbalik tanpa Flip Screen, dipisah koma |
| `DETEKSI_SKOR` | `0.35` | Naikkan (mis. `0.45`) bila ada benda terhitung sebagai orang |
| `DETEKSI_JEDA` | `1` | Detik antar pengamatan per kamera; naikkan bila Pi terlalu panas |
| `DETEKSI_STREAM` | `hd` | `sd` bila CPU terlalu sibuk (lebih ringan, orang jauh lebih sering terlewat) |
| `DETEKSI_POTONG` | `2` | `1` untuk satu gambar utuh (lebih ringan, kurang teliti untuk orang jauh) |

Simpan, lalu `sudo systemctl restart cctv-deteksi`. Catatan layanan
(`journalctl -u cctv-deteksi -n 20`) menampilkan pengaturan yang dipakai.

**Riwayat di ERP:** setiap menit Pi mengirim jumlah orang terbanyak di menit itu ke
ERP, seperti sensor lain (`POST /api/pf/ingest`). Panel kamera lalu menampilkan grafik
24 jam terakhir (batang per jam, berapa lama ada orang, jam paling ramai), dan halaman
**Kondisi** plant factory punya bacaan **Orang**. Menyiapkannya sekali:

1. Jalankan `web/supabase/pf-presence.sql` di Supabase SQL Editor (setelah
   `pf-monitoring.sql`). Ini menambah ruang kontrol (`CR01`) dan dua perangkat kamera,
   `CCTV-GROW` dan `CCTV-CONTROL`, dengan kode yang sama dengan kamera di model 3D.
2. Di **agrosphere > Pemantauan > Perangkat**, buka `CCTV-GROW`, tekan **Buat token**,
   salin tokennya (diawali `pfd_`, tampil sekali).
3. Di Pi, tempel token itu (tidak tampil di layar):
   ```bash
   sudo cctv-kamera token plant_factory
   ```
4. Ulangi langkah 2 dan 3 untuk `CCTV-CONTROL` dengan `sudo cctv-kamera token control_room`.
5. Dalam satu menit, `sudo cctv-cek` menampilkan `riwayat terkirim ke ERP` untuk
   tiap kamera, dan perangkatnya di halaman Perangkat berstatus tersambung.

Bila internet putus, kiriman diantre di Pi sampai dua hari lalu dikirim ulang; kiriman
ganda diabaikan ERP. Kamera yang tidak mengirim selama tiga menit tampil berhenti di
halaman Perangkat, sekaligus tanda bila Pi atau deteksi mati.

**Peringatan di luar jam kerja:** jalankan `web/supabase/pf-after-hours.sql` (setelah
`pf-presence.sql`). Tiap kamera lalu punya aturan alarm **Orang**: bila ada orang terlihat
tiga menit berturut-turut di luar Senin–Jumat 07:00–17:00 (WIB), muncul alarm
**Peringatan** di **agrosphere > Pemantauan > Alarm** dan di dashboard. Di dalam jam kerja
aturan itu diam, dan alarm malam tertutup sendiri saat jam kerja dimulai (tetap tercatat
di Riwayat). Jam, hari kerja, dan lama tunggu diubah lewat **Ubah** pada aturannya.
Hari libur nasional belum dikenali: matikan aturannya sementara bila lab kerja di hari
itu, atau biarkan alarmnya lalu tekan **Saya tangani**.

**Privasi (UU PDP):**

- Yang keluar dari Pi hanya **jumlah orang dan kotak posisinya**. Tidak ada gambar
  yang disimpan, tidak ada pengenalan wajah, tidak ada identitas.
- Data hanya bisa dibaca dengan tiket yang sama dengan video (pengguna ERP yang
  punya akses Plant Factory).
- Pasang **pemberitahuan CCTV** di pintu ruang tanam dan ruang kontrol, mis.
  "Area ini dipantau CCTV dan penghitung orang otomatis".
- Mematikan deteksi tanpa mematikan video: `sudo systemctl disable --now cctv-deteksi`.

## Status kamera dan alarm offline

Gerbang memeriksa setiap kamera setiap 60 detik: apakah kamera menjawab di port
RTSP, dan apakah go2rtc mendapat gambar darinya. Pemeriksaan ini terpisah dari
deteksi orang, jadi tetap jalan walau `cctv-deteksi` mati. Hasilnya dipakai di dua
tempat:

- **Panel kamera di ERP.** Saat video Offline, panel bertanya ke gerbang
  (`/api/status`) lalu menjelaskan penyebabnya: Pi tidak menjawab (mati atau tanpa
  internet), atau Pi menyala tetapi kamera tertentu tidak memberi gambar sejak jam
  berapa dan kenapa.
- **Alarm di ERP.** Untuk kamera yang punya token di `ingest-tokens` (token yang
  sama dengan riwayat jumlah orang, `sudo cctv-kamera token <nama>`), gerbang
  mengirim bacaan `kamera_online` (1 atau 0) tiap menit lewat `POST /api/pf/ingest`.

Pengaturannya ada di `supabase/pf-presence.sql` (jalankan setelah
`pf-monitoring.sql`, aman diulang): bacaan **Camera online** ditambahkan ke perangkat
`CCTV-GROW` dan `CCTV-CONTROL`, dan aturan alarm **kritis bila di bawah 1 selama 3
menit** dibuat untuk PF01 dan CR01. Aturan bisa diubah di halaman Alarm.

| Kejadian | Yang tampil di ERP |
|---|---|
| Kamera mati, IP berubah, atau password salah, lebih dari 3 menit | Alarm kritis "Camera offline at PF01" untuk kamera itu, tertutup sendiri saat kamera kembali |
| Pi mati, gerbang berhenti, atau internet plant factory putus | Perangkat kamera **Stopped sending** di dashboard dan halaman Perangkat (setelah 3 menit) |

Cek apakah laporan sampai: `journalctl -u cctv-gateway -n 30`. Gerbang hanya
mencatat perubahan, mis. `camera control_room: offline, ...` atau
`report plant_factory: 401 ...` (token salah atau sudah diganti).

## Keamanan

- File rahasia hanya ada di `/etc/cctv-bridge/` (pemilik `root`, grup `cctv`,
  izin `640`). Pemasang menghapusnya dari partisi `bootfs` setelah dipindahkan,
  karena partisi itu terbaca dari komputer mana pun.
- Keempat layanan berjalan sebagai user sistem `cctv` tanpa login dan tanpa hak
  tulis ke sistem.
- go2rtc dan gerbang hanya mendengarkan `127.0.0.1`; tidak ada port yang
  dibuka ke jaringan. Akses dari internet hanya lewat tunnel ke port 1985.
- Ganti password user `smartagri` bila pernah dibagikan: `passwd`.
- SSH hanya menerima kunci, bukan password (`/etc/ssh/sshd_config.d/10-key-only.conf`).
  Dari luar basement Pi dijangkau lewat Tailscale saja; tidak ada port yang dibuka ke
  internet.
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
| Semua OK, gerbang menolak tiket | `CCTV_SECRET` di Vercel beda dengan Pi, atau gerbang di Pi lebih lama dari situs (belum mengenal tiket bercakupan) | Samakan isi `/etc/cctv-bridge/cctv-secret.txt` dengan Vercel |
| Deteksi orang tidak menjawab | Model belum terunduh, atau OpenCV belum terpasang | `journalctl -u cctv-deteksi -n 30`; jalankan `kirim-ke-pi.ps1` lagi |
| ERP tidak menampilkan jumlah orang, video jalan | Gerbang di Pi masih versi lama, atau `cctv-deteksi` mati | Perbarui Pi dengan `kirim-ke-pi.ps1`, lalu `sudo cctv-cek` |
| `cctv-cek`: riwayat "token DITOLAK ERP" | Token diganti di ERP, atau perangkat dipensiunkan | Buat token baru di Perangkat, lalu `sudo cctv-kamera token <nama>` |
| Benda terhitung sebagai orang | Ambang terlalu rendah | Naikkan `DETEKSI_SKOR` (lihat Deteksi orang) |
| Orang di kamera langit-langit jarang terdeteksi | Gambar terbalik | Flip Screen di aplikasi Tuya, atau `DETEKSI_PUTAR` (lihat Deteksi orang) |
| Pi restart sendiri | Daya kurang | Pakai adaptor resmi 27 W |
| Log gerbang: `report <kamera>: refused: metrik kamera_online tidak terdaftar` | `pf-presence.sql` versi terbaru belum dijalankan | Jalankan `pf-monitoring.sql` lalu `pf-presence.sql` di Supabase |
| Alarm kamera tidak pernah muncul, perangkat "Not sending yet" | Token belum disimpan di Pi | `sudo cctv-kamera token <nama>` (token dari halaman Perangkat) |
| `cctv-bridge.local` tidak ditemukan | Windows belum mengenali nama `.local` | Pakai IP Pi dari halaman admin router |
