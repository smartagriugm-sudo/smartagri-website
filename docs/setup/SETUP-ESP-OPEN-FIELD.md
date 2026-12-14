# Menambah sensor lahan terbuka (Open Field) ke agrosphere

Panduan ini untuk memasang sensor di **lahan terbuka** yang tidak punya PC edge: sebuah ESP32 membaca
sensor tanah dan cuaca, lalu mengirim bacaannya sendiri langsung ke smart-agri.id. Server tidak membedakan
ESP dan PC edge, jadi kontraknya sama dengan [API-EDGE-SYNC.md](../indoor-farming/API-EDGE-SYNC.md).
Di sini ESP itulah "edge"-nya.

```
[kelembapan tanah, suhu tanah, penakar hujan, baterai] -> [ESP32]
        --HTTPS, tiap 10 menit-->  POST https://www.smart-agri.id/api/edge/ingest  (Authorization: Bearer edg_...)
                                          v
                        agrosphere: kartu Open Field + dashboard lapangan
```

## Siapa mengerjakan apa

| Peran | Langkah | Butuh |
|---|---|---|
| **Admin lab** | 0–2: siapkan lokasi Open Field, buat token, atur siapa yang boleh melihat | Akun admin lab di agrosphere |
| **Pemasang alat** (teknisi, mahasiswa, rekan tim) | 3–6: uji token, rakit dan program ESP, pasang di lahan, cek data | Paket serah terima dari admin (di bawah), Arduino IDE, ESP32 dan sensornya. **Tidak perlu** akun admin |

Kalau Anda pemasang alat dan sudah menerima paket dari admin, langsung ke **Langkah 3**.

### Paket serah terima (admin ke pemasang alat)

Admin mengirim lima hal ini. Token dikirim lewat pesan pribadi atau pengelola sandi tim, **jangan** di
grup chat, karena siapa pun yang memegangnya bisa mengirim data atas nama lokasi itu.

| Hal | Contoh | Dipakai di |
|---|---|---|
| Nama dan kode lokasi | `Lahan Kebun A` / `lahan-kebun-a` | Memastikan data masuk ke lokasi yang benar |
| Token lokasi | `edg_...` | `TOKEN` di firmware |
| Interval kirim | `600` detik | `INTERVAL_MS` di firmware (`600000`) |
| `source_id` yang sudah terpakai di lokasi itu | `soil-1` | Pilih `DEVICE_ID` baru yang belum ada, mis. `soil-2` |
| Zona atau petak | `Petak A` | `ZONE` di firmware |

### Istilah penting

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

Login sebagai **admin lab** di `agrosphere.smart-agri.id`. Kalau belum ada lokasi Open Field, launcher
menampilkan kartu kosong **Tambah lokasi Open Field**; tekan kartu itu. Kalau sudah ada, buka kartu lokasi
mana pun (Greenhouse atau Open Field), lalu pilih menu **Kelola lokasi** di sisi kiri.

![Form lokasi baru di Kelola lokasi](img/open-field-02-lokasi-baru.webp)

| No | Isi |
|---|---|
| 1 | Menu **Kelola lokasi** (hanya tampil untuk admin lab) |
| 2 | **+ Lokasi baru**. Kalau lokasinya sudah ada, pilih namanya saja dan lanjut ke langkah 2 |
| 3 | **Kode**: huruf kecil, angka, tanda hubung, 2–40 karakter (mis. `lahan-kebun-a`). Dipakai di alamat `?site=` |
| 4 | **Nama** yang tampil di kartu dan dashboard |
| 5 | **Lokasi**: desa atau kabupaten, tampil di bawah nama |
| 6 | **Jenis**: pilih **Open Field**. Jenis ini yang membuat kartunya berlabel Open Field dan berikon tanaman |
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
| 4 | **Akses** (opsional): email peneliti atau mitra yang boleh melihat lokasi ini. Akunnya harus sudah mendaftar dan disetujui. Admin lab selalu melihat semua lokasi. Pemasang alat yang ingin memantau data juga ditambahkan di sini |

Menekan **Buat token** lagi langsung mematikan token lama. Kalau ada beberapa ESP di lokasi ini, semuanya
harus diperbarui bersamaan.

Setelah itu, kirim **paket serah terima** (lihat di atas) ke pemasang alat.

## Langkah 3. Uji token dari komputer (sebelum merakit)

Satu kiriman uji dari PowerShell memastikan token dan lokasinya benar, sebelum menyentuh firmware.
Ganti `edg_...` dengan token dari paket serah terima, dan `soil-1` dengan `DEVICE_ID` Anda:

```powershell
$ts = (Get-Date).ToUniversalTime().ToString("yyyy-MM-ddTHH:mm:ssZ"); $body = '{"devices":[{"source_id":"soil-1","name":"Sensor tanah 1","kind":"other","zone":"Petak A","metrics":["soil_moisture","soil_temp"]}],"readings":[{"device":"soil-1","metric":"soil_moisture","value":34.5,"ts":"' + $ts + '"},{"device":"soil-1","metric":"soil_temp","value":28.2,"ts":"' + $ts + '"}]}'; Invoke-RestMethod -Method Post -Uri "https://www.smart-agri.id/api/edge/ingest" -Headers @{ Authorization = "Bearer edg_..." } -ContentType "application/json" -Body $body
```

Jawaban yang benar berisi `accepted: 2` dan `rejected: 0`. Bacaan uji ini tersimpan seperti bacaan asli,
jadi pakai `source_id` yang memang akan dipakai ESP. Kalau jawabannya `401`, token salah salin: minta
ulang ke admin sebelum lanjut.

## Langkah 4. Rakit dan kalibrasi

### 4a. Komponen dan pengkabelan

Contoh ini memakai empat sensor yang umum di lahan terbuka. Yang tidak dipakai cukup dihapus dari firmware.

| Sensor | Pin sensor | Ke ESP32 | Catatan |
|---|---|---|---|
| Kelembapan tanah kapasitif (v1.2/v2.0) | VCC, GND, AOUT | 3V3, GND, **GPIO34** | Jangan pakai sensor resistif dua garpu: cepat berkarat di tanah |
| Suhu tanah DS18B20 tahan air | merah, hitam, kuning | 3V3, GND, **GPIO4** | Resistor **4,7 kΩ** antara kuning (data) dan 3V3 |
| Penakar hujan tipping bucket (reed switch) | dua kabel | **GPIO27** dan GND | Tanpa resistor, firmware memakai pull-up internal |
| Tegangan baterai | + baterai | **GPIO35** lewat pembagi 100 kΩ / 100 kΩ ke GND | Untuk memantau baterai/aki surya. Maksimum 6,6 V; aki 12 V butuh pembagi lain |

Pin analog harus dari **ADC1 (GPIO32–39)**. Pin ADC2 tidak bisa dibaca saat WiFi menyala.

Untuk di lahan: masukkan ESP dalam kotak tahan air (IP65), arahkan kabel keluar dari bawah, tanam sensor
tanah tegak sampai batas garis di badannya, dan pasang penakar hujan rata (pakai waterpass) di tempat
terbuka, jauh dari pohon dan atap.

### 4b. Kalibrasi sensor kelembapan tanah

Setiap sensor kapasitif berbeda, jadi ukur dua titik sebelum dipasang. Upload sketsa kecil ini:

```cpp
void setup() { Serial.begin(115200); }
void loop() { Serial.println(analogRead(34)); delay(1000); }
```

1. Sensor di udara, kering: catat angkanya (mis. `3000`). Ini `SOIL_ADC_DRY`.
2. Sensor dicelup ke air sampai garis batas: catat angkanya (mis. `1200`). Ini `SOIL_ADC_WET`.

Hasilnya dimasukkan ke firmware di 4c. Tanpa kalibrasi, angka persen di dashboard tidak bisa dibandingkan
antar sensor.

### 4c. Program ESP

Untuk ESP32 dengan Arduino core 2.x atau 3.x. Pasang library **OneWire** dan **DallasTemperature** lewat
Library Manager. Ganti bagian **WAJIB DIUBAH** dan **SESUAIKAN**.

```cpp
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <OneWire.h>
#include <DallasTemperature.h>
#include <time.h>

// ---------------- WAJIB DIUBAH (dari paket serah terima) ----------------
const char* WIFI_SSID   = "nama-wifi";
const char* WIFI_PASS   = "sandi-wifi";
const char* TOKEN       = "edg_...";          // token lokasi
const char* DEVICE_ID   = "soil-1";           // source_id: unik per lokasi, jangan diubah setelah dipakai
const char* DEVICE_NAME = "Sensor tanah 1";   // nama yang tampil di dashboard
const char* ZONE        = "Petak A";          // pengelompokan di dashboard
const uint32_t INTERVAL_MS = 600000;          // 10 menit, samakan dengan "Kirim tiap" di Kelola lokasi

// ---------------- SESUAIKAN (dari langkah 4a dan 4b) ----------------
const int PIN_SOIL = 34;          // kelembapan tanah (ADC1)
const int PIN_SOIL_TEMP = 4;      // DS18B20
const int PIN_RAIN = 27;          // penakar hujan
const int PIN_BATT = 35;          // tegangan baterai (ADC1)
const int SOIL_ADC_DRY = 3000;    // hasil kalibrasi di udara
const int SOIL_ADC_WET = 1200;    // hasil kalibrasi di air
const float RAIN_MM_PER_TIP = 0.2;   // lihat spesifikasi penakar hujan (umumnya 0,2 atau 0,2794 mm)
const float BATT_DIVIDER = 2.0;      // pembagi 100k/100k
// --------------------------------------------------------------------

const char* URL = "https://www.smart-agri.id/api/edge/ingest";  // pakai www: alamat tanpa www dialihkan (308)

// Sertifikat root Let's Encrypt (ISRG Root X1), dari https://letsencrypt.org/certs/isrgrootx1.pem
// Tempel isi file .pem di antara tanda petik, baris demi baris.
const char* ROOT_CA = R"EOF(
-----BEGIN CERTIFICATE-----
...
-----END CERTIFICATE-----
)EOF";

OneWire oneWire(PIN_SOIL_TEMP);
DallasTemperature soilTemp(&oneWire);

// Hujan dihitung terus lewat interupsi, juga saat ESP sedang menunggu interval berikutnya.
volatile uint32_t rainTips = 0;
volatile uint32_t lastTipMs = 0;
void IRAM_ATTR onRainTip() {
  uint32_t now = millis();
  if (now - lastTipMs > 200) {  // abaikan pantulan reed switch
    rainTips++;
    lastTipMs = now;
  }
}

// Antrean kiriman yang gagal karena jaringan, supaya tidak ada data hilang saat sinyal putus.
const int QUEUE_MAX = 36;  // 36 x 10 menit = 6 jam
String queue[QUEUE_MAX];
int queued = 0;
bool tokenRejected = false;

float readSoilMoisture() {  // persen, dirata-rata 16 kali
  long sum = 0;
  for (int i = 0; i < 16; i++) { sum += analogRead(PIN_SOIL); delay(5); }
  float adc = sum / 16.0;
  float pct = (SOIL_ADC_DRY - adc) * 100.0 / (SOIL_ADC_DRY - SOIL_ADC_WET);
  return constrain(pct, 0.0, 100.0);
}

float readSoilTemp() {  // °C, NAN bila sensor tidak terbaca (kabel lepas)
  soilTemp.requestTemperatures();
  float c = soilTemp.getTempCByIndex(0);
  return c == DEVICE_DISCONNECTED_C ? NAN : c;
}

float takeRainfall() {  // mm sejak kiriman sebelumnya
  noInterrupts();
  uint32_t tips = rainTips;
  rainTips = 0;
  interrupts();
  return tips * RAIN_MM_PER_TIP;
}

float readBattery() {  // volt
  return analogReadMilliVolts(PIN_BATT) / 1000.0 * BATT_DIVIDER;
}

String isoNow() {
  time_t now = time(nullptr);
  struct tm t;
  gmtime_r(&now, &t);
  char buf[25];
  strftime(buf, sizeof buf, "%Y-%m-%dT%H:%M:%SZ", &t);
  return String(buf);
}

String buildBody() {
  String ts = isoNow();
  String readings = "";
  auto add = [&](const char* metric, float value) {
    if (isnan(value)) return;  // sensor yang gagal dibaca dilewati, bukan dikirim sebagai 0
    if (readings.length()) readings += ",";
    readings += String("{\"device\":\"") + DEVICE_ID + "\",\"metric\":\"" + metric +
                "\",\"value\":" + String(value, 2) + ",\"ts\":\"" + ts + "\"}";
  };
  add("soil_moisture", readSoilMoisture());
  add("soil_temp", readSoilTemp());
  add("rainfall", takeRainfall());
  add("battery", readBattery());
  return String("{\"devices\":[{\"source_id\":\"") + DEVICE_ID + "\",\"name\":\"" + DEVICE_NAME +
         "\",\"kind\":\"other\",\"zone\":\"" + ZONE +
         "\",\"metrics\":[\"soil_moisture\",\"soil_temp\",\"rainfall\",\"battery\"]}]," +
         "\"readings\":[" + readings + "]}";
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
  soilTemp.begin();
  pinMode(PIN_RAIN, INPUT_PULLUP);
  attachInterrupt(digitalPinToInterrupt(PIN_RAIN), onRainTip, FALLING);
  connectWifi();
  configTime(0, 0, "pool.ntp.org", "time.google.com");  // ts wajib waktu ukur yang benar (UTC)
  while (time(nullptr) < 1700000000) delay(500);
}

void loop() {
  if (tokenRejected) {  // jangan terus mengirim dengan token yang ditolak
    Serial.println("Token ditolak (401). Minta token terbaru ke admin, lalu flash ulang.");
    delay(INTERVAL_MS);
    return;
  }

  // Bacaan baru masuk antrean; yang paling lama dibuang bila antrean penuh.
  if (queued == QUEUE_MAX) {
    for (int i = 1; i < QUEUE_MAX; i++) queue[i - 1] = queue[i];
    queued--;
  }
  queue[queued++] = buildBody();
  Serial.println(queue[queued - 1]);  // tampilkan isi kiriman di Serial Monitor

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
  `temperature` (°C, suhu udara), `humidity` (%), `rainfall` (mm), `solar_radiation` (W/m²),
  `wind_speed` (m/s), `wind_dir` (°), `pressure` (hPa), `battery` (V). Nama lain tetap diterima (huruf
  kecil, angka, garis bawah), tetapi tampil tanpa label dan satuan.
- **`rainfall` adalah curah hujan selama satu interval** (mm per 10 menit di contoh ini), bukan total harian.
- **Kirim nilai fisik** (persen, °C), bukan nilai ADC mentah. Kalibrasi dilakukan di firmware.
- **`ts` adalah waktu ukur**, dalam UTC. Bacaan ditolak bila lebih dari 5 menit di masa depan atau lebih
  dari 90 hari lalu, jadi NTP wajib jalan. Pada ESP dengan modem GSM, ambil jam dari jaringan seluler.
- **Kirim ulang aman**: bacaan dengan perangkat, metrik, dan `ts` yang sama menimpa nilai lama, tidak
  menggandakan.
- **HTTPS**: `setCACert` memeriksa bahwa yang dihubungi benar-benar smart-agri.id. Jangan memakai
  `setInsecure()` di lapangan, karena token bisa disadap.
- **Antrean hilang saat ESP mati** (disimpan di RAM). Karena itu firmware ini tidak memakai deep sleep.
- **ESP8266**: pakai `BearSSL::WiFiClientSecure` dengan `setTrustAnchors`, dan sensor analog di `A0`.
  Alurnya sama.

## Langkah 5. Uji di meja, lalu pasang di lahan

Sebelum dibawa ke lahan, nyalakan ESP di dekat WiFi dengan Serial Monitor terbuka (115200 baud):

- [ ] Muncul `Kirim: HTTP 200` dan isi kiriman memuat keempat metrik.
- [ ] `soil_moisture` sekitar 0 di udara dan mendekati 100 saat dicelup air.
- [ ] `soil_temp` masuk akal (suhu ruang); kalau tidak muncul, cek resistor 4,7 kΩ.
- [ ] Menggerakkan jungkitan penakar hujan dengan tangan menaikkan `rainfall` di kiriman berikutnya.
- [ ] Perangkat sudah tampil di dashboard (langkah 6).

Di lahan, pastikan sinyal WiFi (atau hotspot/modem) sampai ke kotak ESP: buka WiFi di ponsel di titik
pemasangan. Lalu tunggu satu interval dan cek lagi dashboard dari ponsel.

## Langkah 6. Cek data masuk

Setelah kiriman pertama, buka kartu lokasi di launcher agrosphere, lalu menu **Sensor**. Pemasang alat
yang bukan admin baru bisa membuka lokasi ini setelah emailnya ditambahkan di kotak **Akses** (langkah 2).

![Sensor dari ESP di dashboard lapangan](img/open-field-04-sensor.webp)

| No | Isi |
|---|---|
| 1 | Penanda **Open Field**: jenis lokasi sudah benar |
| 2 | Perangkat tampil dengan `DEVICE_NAME`, dikelompokkan per `ZONE` |
| 3 | Status lokasi. Label "Edge PC online" juga berlaku untuk ESP: artinya ESP mengirim tepat waktu. Menjadi offline setelah 3 kali interval tanpa kiriman |
| 4 | Status per perangkat |

Di halaman depan agrosphere, lokasi itu tampil sebagai kartu **Open Field** dengan bacaan terbarunya:

![Kartu Open Field di launcher agrosphere](img/open-field-01-launcher.webp)

## Menambah sensor berikutnya

| Kasus | Yang dilakukan |
|---|---|
| Sensor tambahan di **ESP yang sama** | Tambah metriknya di `metrics` dan satu baris `add(...)` di `buildBody()`. Kalau perlu dipisah di dashboard, kirim sebagai perangkat kedua di `devices` dengan `source_id` lain |
| **ESP lain di lokasi yang sama** | Flash firmware yang sama dengan **token yang sama**, ganti `DEVICE_ID` (mis. `soil-2`), `DEVICE_NAME`, dan `ZONE`, lalu kalibrasi ulang sensor tanahnya (4b). Tidak ada yang perlu diubah di website. Kabari admin `source_id` barunya supaya tercatat |
| **Lokasi baru** (lahan lain) | Ulangi langkah 1 dan 2: lokasi baru, token baru |
| Token bocor atau ESP hilang | **Buat token** baru di lokasi itu, lalu flash ulang semua ESP di lokasi tersebut |

## Jika data tidak muncul

| Gejala (Serial Monitor) | Penyebab dan perbaikan |
|---|---|
| `HTTP 401` | Token salah, salah salin, atau sudah diganti. Minta token terbaru ke admin |
| `HTTP 308` atau `-1` berulang | URL tanpa `www`, atau sertifikat root tidak cocok. Pakai `https://www.smart-agri.id/...` dan ISRG Root X1 |
| `HTTP 200` tetapi `rejected` > 0 | `ts` di luar batas (jam ESP salah, cek NTP) atau nilai bukan angka |
| `HTTP 400` | JSON tidak valid. Bandingkan dengan contoh PowerShell di langkah 3 |
| `HTTP 503` | Database sedang tidak terjangkau. Firmware menyimpan di antrean dan mengirim ulang sendiri |
| Lokasi selalu "offline" padahal data masuk | **Kirim tiap (detik)** di Kelola lokasi lebih kecil dari interval ESP. Samakan |
| Kartu tidak tampil untuk mitra | Email mitra belum ditambahkan di kotak **Akses** (langkah 2, no. 4) |
| `soil_moisture` selalu 0 atau 100 | Belum dikalibrasi (4b), atau sensor di pin ADC2. Pindah ke GPIO32–39 |
| `soil_temp` tidak pernah muncul | Resistor 4,7 kΩ belum terpasang, atau kabel data bukan di `PIN_SOIL_TEMP` |
| `rainfall` selalu 0 saat hujan | Kabel penakar hujan bukan di `PIN_RAIN`, atau corong tersumbat daun/serangga |
| Data berhenti saat malam | Baterai atau panel surya kurang. Lihat grafik `battery` di menu Tren |
| Lokasi tidak tampil untuk pemasang alat | Emailnya belum ditambahkan di **Akses**, atau akunnya belum disetujui admin |
