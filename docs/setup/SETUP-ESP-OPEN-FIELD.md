# Menambah sensor lapangan (ESP) ke agrosphere tanpa PC edge

Panduan ini untuk sensor di lahan (open field atau greenhouse) yang **tidak punya PC edge**: mikrokontroler
ESP32/ESP8266 mengirim bacaannya sendiri langsung ke smart-agri.id. Server tidak membedakan ESP dan PC edge,
jadi kontraknya sama dengan [API-EDGE-SYNC.md](../indoor-farming/API-EDGE-SYNC.md). Di sini ESP itulah "edge"-nya.

```
[sensor tanah, suhu, hujan] -> [ESP32]  --HTTPS, tiap 10 menit-->  POST https://www.smart-agri.id/api/edge/ingest
                                                                     (Authorization: Bearer edg_...)
                                                                              v
                                              agrosphere: kartu Open Field + dashboard lapangan
```

Yang perlu diketahui sebelum mulai:

| Hal | Isi |
|---|---|
| Token `edg_...` | Identitas **lokasi**, bukan sensor. Satu lokasi satu token. Semua ESP di lokasi itu memakai token yang sama |
| `source_id` | Identitas **perangkat** di dalam lokasi, ditulis di firmware (mis. `soil-1`). Wajib, harus unik per lokasi, dan tidak boleh berubah |
| Id lokasi | **Tidak** ditulis di firmware. Server mengenali lokasi dari tokennya |
| Mendaftarkan perangkat | Tidak perlu di website. Perangkat terdaftar otomatis pada kiriman pertamanya |

Gambar di panduan ini diambil dari server pengembangan dengan data contoh, jadi nama lokasi lain
("SGH Lab (sample)") dan nilai bacaannya hanya ilustrasi.

## Langkah 0. Pasang SQL (sekali, oleh admin database)

Jenis lokasi Open Field butuh kolom `edge_site.kind`. Di Supabase Dashboard > SQL Editor, jalankan isi
`web/supabase/edge-sync.sql`, lalu `web/supabase/agrosphere.sql`. Keduanya aman dijalankan ulang. Lewati
langkah ini kalau sudah pernah dilakukan setelah fitur Open Field dirilis.

## Langkah 1. Daftarkan lokasi

Login sebagai **admin lab** di `agrosphere.smart-agri.id`, buka salah satu kartu lokasi (Greenhouse atau
Open Field), lalu pilih menu **Kelola lokasi** di sisi kiri.

![Form lokasi baru di Kelola lokasi](img/open-field-02-lokasi-baru.webp)

| No | Isi |
|---|---|
| 1 | Menu **Kelola lokasi** (hanya tampil untuk admin lab) |
| 2 | **+ Lokasi baru**. Kalau lokasinya sudah ada, pilih namanya saja dan lanjut ke langkah 2 |
| 3 | **Kode**: huruf kecil, angka, tanda hubung, 2–40 karakter (mis. `lahan-kebun-a`). Dipakai di alamat `?site=` |
| 4 | **Nama** yang tampil di kartu dan dashboard |
| 5 | **Lokasi**: desa atau kabupaten, tampil di bawah nama |
| 6 | **Jenis**: pilih **Open Field** untuk lahan terbuka (atau Greenhouse) |
| 7 | **Kirim tiap (detik)**: samakan dengan interval kirim ESP (contoh firmware di bawah: `600`). Lokasi dianggap offline setelah 3 kali interval tanpa kiriman |
| 8 | **Tambah lokasi** untuk menyimpan |

## Langkah 2. Buat token dan atur akses

Setelah tersimpan, lokasi terpilih otomatis dan dua kotak muncul di bawah form.

![Token dan akses lokasi](img/open-field-03-token-akses.webp)

| No | Isi |
|---|---|
| 1 | Lokasi yang sedang dipilih |
| 2 | Tekan **Buat token**. Token `edg_...` tampil **sekali saja**; yang disimpan server hanya hash-nya |
| 3 | **Salin**, lalu tempel ke firmware (`TOKEN` di kode di bawah). Simpan juga di tempat aman (pengelola sandi tim) |
| 4 | **Akses** (opsional): email peneliti atau mitra yang boleh melihat lokasi ini. Akunnya harus sudah mendaftar dan disetujui. Admin lab selalu melihat semua lokasi |

Menekan **Buat token** lagi langsung mematikan token lama. Kalau ada beberapa ESP di lokasi ini, semuanya
harus diperbarui bersamaan.

## Langkah 3. Uji token dari komputer (sebelum flash ESP)

Satu kiriman uji dari PowerShell memastikan token dan lokasinya benar, sebelum menyentuh firmware.
Ganti `edg_...` dengan token dari langkah 2:

```powershell
$ts = (Get-Date).ToUniversalTime().ToString("yyyy-MM-ddTHH:mm:ssZ"); $body = '{"devices":[{"source_id":"soil-1","name":"Sensor tanah 1","kind":"other","zone":"Petak A","metrics":["soil_moisture","temperature"]}],"readings":[{"device":"soil-1","metric":"soil_moisture","value":34.5,"ts":"' + $ts + '"},{"device":"soil-1","metric":"temperature","value":31.2,"ts":"' + $ts + '"}]}'; Invoke-RestMethod -Method Post -Uri "https://www.smart-agri.id/api/edge/ingest" -Headers @{ Authorization = "Bearer edg_..." } -ContentType "application/json" -Body $body
```

Jawaban yang benar berisi `accepted: 2` dan `rejected: 0`. Bacaan uji ini tersimpan seperti bacaan asli,
jadi pakai `source_id` yang memang akan dipakai ESP.

## Langkah 4. Program ESP

Contoh untuk ESP32 (Arduino core 2.x/3.x). Ganti bagian **WAJIB DIUBAH** dan fungsi pembacaan sensor.

```cpp
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <time.h>

// ---------------- WAJIB DIUBAH ----------------
const char* WIFI_SSID = "nama-wifi";
const char* WIFI_PASS = "sandi-wifi";
const char* TOKEN     = "edg_...";            // dari Kelola lokasi > Buat token
const char* DEVICE_ID = "soil-1";             // source_id: unik per lokasi, jangan diubah setelah dipakai
const char* DEVICE_NAME = "Sensor tanah 1";   // nama yang tampil di dashboard
const char* ZONE      = "Petak A";            // pengelompokan di dashboard
const uint32_t INTERVAL_MS = 600000;          // 10 menit, samakan dengan "Kirim tiap" di Kelola lokasi
// ----------------------------------------------

const char* URL = "https://www.smart-agri.id/api/edge/ingest";  // pakai www: alamat tanpa www dialihkan (308)

// Sertifikat root Let's Encrypt (ISRG Root X1), dari https://letsencrypt.org/certs/isrgrootx1.pem
// Tempel isi file .pem di antara tanda petik, baris demi baris.
const char* ROOT_CA = R"EOF(
-----BEGIN CERTIFICATE-----
...
-----END CERTIFICATE-----
)EOF";

// Antrean kiriman yang gagal karena jaringan, supaya tidak ada data hilang saat sinyal putus.
const int QUEUE_MAX = 36;  // 36 x 10 menit = 6 jam
String queue[QUEUE_MAX];
int queued = 0;
bool tokenRejected = false;

float readSoilMoisture() { return 34.0; }  // ganti dengan pembacaan sensor sebenarnya (%)
float readAirTemp()      { return 31.2; }  // ganti (°C)

String isoNow() {
  time_t now = time(nullptr);
  struct tm t;
  gmtime_r(&now, &t);
  char buf[25];
  strftime(buf, sizeof buf, "%Y-%m-%dT%H:%M:%SZ", &t);
  return String(buf);
}

String reading(const char* metric, float value, const String& ts) {
  return String("{\"device\":\"") + DEVICE_ID + "\",\"metric\":\"" + metric + "\",\"value\":" + String(value, 2) +
         ",\"ts\":\"" + ts + "\"}";
}

String buildBody() {
  String ts = isoNow();
  return String("{\"devices\":[{\"source_id\":\"") + DEVICE_ID + "\",\"name\":\"" + DEVICE_NAME +
         "\",\"kind\":\"other\",\"zone\":\"" + ZONE + "\",\"metrics\":[\"soil_moisture\",\"temperature\"]}]," +
         "\"readings\":[" + reading("soil_moisture", readSoilMoisture(), ts) + "," +
         reading("temperature", readAirTemp(), ts) + "]}";
}

// 200 = diterima, 401 = token salah/diganti, 400/413 = isi salah, lainnya = coba lagi nanti.
int post(const String& body) {
  WiFiClientSecure client;
  client.setCACert(ROOT_CA);
  HTTPClient http;
  http.setTimeout(15000);
  if (!http.begin(client, URL)) return -1;
  http.addHeader("Content-Type", "application/json");
  http.addHeader("Authorization", String("Bearer ") + TOKEN);
  int code = http.POST(body);
  http.end();
  return code;
}

void connectWifi() {
  if (WiFi.status() == WL_CONNECTED) return;
  WiFi.begin(WIFI_SSID, WIFI_PASS);
  for (int i = 0; i < 60 && WiFi.status() != WL_CONNECTED; i++) delay(500);
}

void setup() {
  Serial.begin(115200);
  connectWifi();
  configTime(0, 0, "pool.ntp.org", "time.google.com");  // ts wajib waktu ukur yang benar (UTC)
  while (time(nullptr) < 1700000000) delay(500);
}

void loop() {
  if (tokenRejected) {  // jangan terus mengirim dengan token yang ditolak
    Serial.println("Token ditolak (401). Perbarui TOKEN lalu flash ulang.");
    delay(INTERVAL_MS);
    return;
  }

  // Bacaan baru masuk antrean; yang paling lama dibuang bila antrean penuh.
  if (queued == QUEUE_MAX) {
    for (int i = 1; i < QUEUE_MAX; i++) queue[i - 1] = queue[i];
    queued--;
  }
  queue[queued++] = buildBody();

  connectWifi();
  while (queued > 0 && WiFi.status() == WL_CONNECTED) {
    int code = post(queue[0]);
    Serial.printf("Kirim: HTTP %d\n", code);
    if (code == 401) { tokenRejected = true; break; }
    if (code != 200 && code != 400 && code != 413) break;  // jaringan/server: coba lagi putaran berikutnya
    for (int i = 1; i < queued; i++) queue[i - 1] = queue[i];  // 200/400/413: buang dari antrean
    queued--;
  }

  delay(INTERVAL_MS);
}
```

Catatan firmware:

- **Metrik** yang dikenali dashboard untuk lahan terbuka: `soil_moisture` (%), `soil_temp` (°C),
  `temperature` (°C), `humidity` (%), `rainfall` (mm), `solar_radiation` (W/m²), `wind_speed` (m/s),
  `wind_dir` (°), `pressure` (hPa), `battery` (V). Nama lain tetap diterima (huruf kecil, angka, garis
  bawah), tetapi tampil tanpa label dan satuan.
- **Kirim nilai fisik** (persen, °C), bukan nilai ADC mentah. Kalibrasi dilakukan di firmware.
- **`ts` adalah waktu ukur**, dalam UTC. Bacaan ditolak bila lebih dari 5 menit di masa depan atau lebih
  dari 90 hari lalu, jadi NTP wajib jalan. Pada ESP dengan modem GSM, ambil jam dari jaringan seluler.
- **Kirim ulang aman**: bacaan dengan perangkat, metrik, dan `ts` yang sama menimpa nilai lama, tidak
  menggandakan.
- **HTTPS**: `setCACert` memeriksa bahwa yang dihubungi benar-benar smart-agri.id. Jangan memakai
  `setInsecure()` di lapangan, karena token bisa disadap.
- **ESP8266**: pakai `BearSSL::WiFiClientSecure` dengan `setTrustAnchors`. Alurnya sama.

## Langkah 5. Cek data masuk

Setelah kiriman pertama, buka kartu lokasi di launcher agrosphere, lalu menu **Sensor**.

![Sensor dari ESP di dashboard lapangan](img/open-field-04-sensor.webp)

| No | Isi |
|---|---|
| 1 | Penanda **Open Field**: jenis lokasi sudah benar |
| 2 | Perangkat tampil dengan `DEVICE_NAME`, dikelompokkan per `ZONE` |
| 3 | Status lokasi. Label "Edge PC online" berarti ESP mengirim tepat waktu; menjadi offline setelah 3 kali interval tanpa kiriman |
| 4 | Status per perangkat |

Di halaman depan agrosphere, lokasi itu tampil sebagai kartu **Open Field** dengan bacaan terbarunya:

![Kartu Open Field di launcher agrosphere](img/open-field-01-launcher.webp)

## Menambah sensor berikutnya

| Kasus | Yang dilakukan |
|---|---|
| Sensor tambahan di **ESP yang sama** | Tambah metriknya di `metrics` dan `readings`. Kalau perlu dipisah di dashboard, kirim sebagai perangkat kedua di `devices` dengan `source_id` lain |
| **ESP lain di lokasi yang sama** | Flash firmware yang sama dengan **token yang sama**, ganti `DEVICE_ID` (mis. `soil-2`), `DEVICE_NAME`, dan `ZONE`. Tidak ada yang perlu diubah di website |
| **Lokasi baru** (lahan lain) | Ulangi langkah 1 dan 2: lokasi baru, token baru |
| Token bocor atau ESP hilang | **Buat token** baru di lokasi itu, lalu flash ulang semua ESP di lokasi tersebut |

## Jika data tidak muncul

| Gejala (Serial Monitor) | Penyebab dan perbaikan |
|---|---|
| `HTTP 401` | Token salah, salah salin, atau sudah diganti. Salin token terbaru |
| `HTTP 308` atau `-1` berulang | URL tanpa `www`, atau sertifikat root tidak cocok. Pakai `https://www.smart-agri.id/...` dan ISRG Root X1 |
| `HTTP 200` tetapi `rejected` > 0 | `ts` di luar batas (jam ESP salah, cek NTP) atau nilai bukan angka |
| `HTTP 400` | JSON tidak valid. Bandingkan dengan contoh PowerShell di langkah 3 |
| `HTTP 503` | Database sedang tidak terjangkau. Firmware menyimpan di antrean dan mengirim ulang sendiri |
| Lokasi selalu "offline" padahal data masuk | **Kirim tiap (detik)** di Kelola lokasi lebih kecil dari interval ESP. Samakan |
| Kartu tidak tampil untuk mitra | Email mitra belum ditambahkan di kotak **Akses** (langkah 2, no. 4) |
