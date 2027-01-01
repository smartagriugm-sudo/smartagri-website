import type { Bi } from "./i18n-core";
import { RESEARCH_STORY } from "./research-story";

// The moving pictures on /technology. Each technology shows several, taken from
// different research topics. A picture that also appears on a research page
// (`capability`) shares its explanation and proof with that page; the others
// have their own. Drawings: components/TechnologyScenes.tsx.

export type Topic = {
  title: Bi;
  how: Bi;
  /** The work behind it, as written in lib/research-evidence.ts. */
  proof: Bi;
  /** Slug of the research area it belongs to. */
  area: string;
  /** Slug of the field note that reports the work; the proof then links there instead of to the area. */
  note?: string;
};

const OPEN = "open-field-technology";
const WATER = "irrigation-modernization";
const ESTATE = "smart-estate-technology";
const UAV = "smart-uav-technology";
const INDOOR = "indoor-farming-technology";
const DATA = "agro-informatics";

const shared = (area: string, capability: number, title: Bi, proof?: Bi): Topic => {
  const step = RESEARCH_STORY[area][capability];
  return { title, how: step.how, proof: proof ?? step.proof, area };
};

export const TOPICS = {
  // Shared with the research pages.
  sprinkler: shared(OPEN, 0, { en: "Watering on sand", id: "Irigasi lahan pasir" }),
  tractor: shared(OPEN, 1, { en: "Tractor tracks", id: "Jalur traktor" }),
  bird: shared(OPEN, 2, { en: "Bird pests", id: "Hama burung" }),
  fruit: shared(OPEN, 3, { en: "Fruit sweetness", id: "Kadar gula buah" }),
  sipasi: shared(WATER, 0, { en: "Irrigation service", id: "Layanan irigasi" }),
  discharge: shared(WATER, 1, { en: "Canal forecast", id: "Prakiraan debit" }),
  gate: shared(WATER, 2, { en: "Water gates", id: "Pintu air" }),
  operator: shared(WATER, 3, { en: "Operator insight", id: "Pengalaman operator" }),
  dose: shared(ESTATE, 0, { en: "Oil palm fertiliser", id: "Dosis pupuk sawit" }),
  soil: shared(ESTATE, 1, { en: "Estate soil moisture", id: "Lengas tanah kebun" }),
  fertilizer: shared(ESTATE, 2, { en: "Fertiliser check", id: "Uji mutu pupuk" }),
  palm: shared(ESTATE, 3, { en: "Oil palm stress", id: "Cekaman sawit" }),
  papaya: shared(UAV, 0, { en: "Tree counting", id: "Hitung pohon" }),
  canopy: shared(UAV, 1, { en: "Crop health map", id: "Peta kesehatan tanaman" }),
  plots: shared(UAV, 2, { en: "Rice plot rating", id: "Penilaian petak sawah" }),
  zones: shared(UAV, 3, { en: "Fertiliser zones", id: "Zona pemupukan" }),
  vpd: shared(INDOOR, 0, { en: "Greenhouse air", id: "Udara greenhouse" }),
  aeroponic: shared(INDOOR, 1, { en: "Aeroponic mist", id: "Kabut aeroponik" }),
  signal: shared(INDOOR, 2, { en: "Three plant signals", id: "Tiga sinyal tanaman" }),
  tipburn: shared(INDOOR, 3, { en: "Tipburn in lettuce", id: "Tipburn selada" }, { en: "Early tipburn in lettuce detected with YOLO", id: "Tipburn dini pada selada dideteksi dengan YOLO" }),
  cooperative: shared(DATA, 0, { en: "Coffee cooperative", id: "Koperasi kopi" }),
  knowledge: shared(DATA, 1, { en: "Village knowledge", id: "Pengetahuan desa" }),
  trace: shared(DATA, 2, { en: "Rice traceability", id: "Ketertelusuran beras" }),
  air: shared(DATA, 3, { en: "Workshop air", id: "Udara tempat kerja" }),

  // Only on /technology.
  calibration: {
    title: { en: "Sensor calibration", id: "Kalibrasi sensor" },
    how: { en: "A sensor gives a raw number, not a water content. Weighing wet and dried soil gives the line that turns one into the other.", id: "Sensor memberi angka mentah, bukan kadar air. Menimbang tanah basah dan kering menghasilkan garis yang mengubah angka itu menjadi kadar air." },
    proof: { en: "Three soil moisture sensors on coastal sand calibrated with R² 0.93–0.97", id: "Tiga sensor lengas tanah di lahan pasir pantai dikalibrasi dengan R² 0,93–0,97" },
    area: OPEN,
  },
  uniformity: {
    title: { en: "Even sprinkling", id: "Keseragaman sprinkler" },
    how: { en: "Cans between the sprinklers catch the water. When the pressure is too low some stay almost empty, and with more pressure they fill evenly.", id: "Wadah di antara sprinkler menampung air. Saat tekanan terlalu rendah sebagian hampir kosong, dan dengan tekanan lebih tinggi semuanya terisi merata." },
    proof: { en: "Uniformity rose from 77.9% to 92.8% with higher pressure in Glagah, Kulon Progo", id: "Keseragaman naik dari 77,9% menjadi 92,8% dengan tekanan lebih tinggi di Glagah, Kulon Progo" },
    area: OPEN,
  },
  demand: {
    title: { en: "Crop water need", id: "Kebutuhan air tanaman" },
    how: { en: "Sun, wind, heat and humidity tell how much water a crop used each day. Watering then gives back the amount that was lost.", id: "Matahari, angin, suhu, dan kelembapan menunjukkan air yang dipakai tanaman setiap hari. Penyiraman lalu mengganti sebanyak yang hilang." },
    proof: { en: "Watering set from evapotranspiration brought sandy soil to field capacity in about 33 minutes", id: "Penyiraman berdasarkan evapotranspirasi membawa tanah pasir ke kapasitas lapang dalam sekitar 33 menit" },
    area: OPEN,
  },
  station: {
    title: { en: "Field station care", id: "Perawatan stasiun" },
    how: { en: "Dust, a blocked rain gauge or weeds each leave their own mark in the data. Knowing those marks shows what has to be cleaned.", id: "Debu, penakar hujan yang tersumbat, atau gulma meninggalkan tanda yang berbeda pada data. Dari tanda itu terlihat apa yang harus dibersihkan." },
    proof: { en: "SIPASI runs with SmartAWS weather and SmartAWLMS water level instruments", id: "SIPASI berjalan dengan instrumen cuaca SmartAWS dan muka air SmartAWLMS" },
    area: WATER,
  },
  planting: {
    title: { en: "Planting date", id: "Waktu tanam" },
    how: { en: "The same field needs water at different times depending on when it is planted. Comparing dates with the forecast shows which one fits.", id: "Lahan yang sama membutuhkan air pada waktu berbeda, tergantung kapan ditanami. Membandingkan tanggal tanam dengan prakiraan menunjukkan pilihan yang cocok." },
    proof: { en: "The 2026 forecast for DI Sapon showed enough water for the planned cropping pattern", id: "Prakiraan 2026 untuk DI Sapon menunjukkan air cukup bagi pola tanam yang direncanakan" },
    area: WATER,
  },
  mission: {
    title: { en: "Mapping flight", id: "Misi pemetaan" },
    how: { en: "The aircraft takes off straight up, then flies parallel lines like a plane. Every photo overlaps the one before, so nothing is missed.", id: "Wahana lepas landas tegak lurus, lalu terbang dalam garis sejajar seperti pesawat. Setiap foto tumpang tindih dengan sebelumnya sehingga tidak ada yang terlewat." },
    proof: { en: "Papaya orchards mapped with a Trinity Pro VTOL", id: "Kebun pepaya dipetakan dengan VTOL Trinity Pro" },
    area: UAV,
  },
  mosaic: {
    title: { en: "One map from photos", id: "Foto menjadi peta" },
    how: { en: "Points that appear in several photos pull them together into one map. A grey panel on the ground keeps their brightness equal.", id: "Titik yang muncul di beberapa foto menyatukannya menjadi satu peta. Panel abu-abu di tanah menjaga kecerahannya tetap sama." },
    proof: { en: "Orthomosaics are the base for our papaya tree counts", id: "Ortomosaik menjadi dasar penghitungan pohon pepaya kami" },
    area: UAV,
  },
  offline: {
    title: { en: "When the signal drops", id: "Saat sinyal terputus" },
    how: { en: "A storm can cut the connection. The device then keeps its readings and sends them later with their original time, so the record has no gap.", id: "Badai dapat memutus koneksi. Perangkat lalu menyimpan pembacaannya dan mengirimnya kemudian dengan waktu asli, sehingga catatan tidak berlubang." },
    proof: { en: "Local computing keeps greenhouse monitoring and control running when internet is limited", id: "Komputasi lokal menjaga pemantauan dan kendali greenhouse tetap berjalan saat internet terbatas" },
    area: INDOOR,
  },
  quality: {
    title: { en: "Checking the data", id: "Pemeriksaan data" },
    how: { en: "Missing, impossible and repeated values are taken out before a model or a dashboard sees them. Gaps stay visible instead of being hidden.", id: "Nilai yang hilang, mustahil, atau berulang dikeluarkan sebelum dipakai model atau dashboard. Celahnya tetap terlihat, tidak disembunyikan." },
    proof: { en: "Soil moisture readings reach a decision support dashboard through the Agrieye cloud", id: "Data lengas tanah masuk ke dashboard pendukung keputusan melalui cloud Agrieye" },
    area: ESTATE,
  },
  learning: {
    title: { en: "Testing a model", id: "Menguji model" },
    how: { en: "A model that only memorises looks good until it meets a new field. Testing on a plot it has never seen shows what it really learned.", id: "Model yang hanya menghafal tampak bagus sampai bertemu lahan baru. Pengujian di petak yang belum pernah dilihatnya menunjukkan apa yang benar-benar dipelajari." },
    proof: { en: "Rice model: a gap of only 0.027 between validation and test R²", id: "Model padi: selisih R² validasi dan uji hanya 0,027" },
    area: UAV,
  },
  light: {
    title: { en: "Light and nutrients", id: "Cahaya dan nutrisi" },
    how: { en: "A light meter shows that plants in the middle of a rack receive more light than those at the edge. Small doses keep the nutrient solution on target.", id: "Pengukur cahaya menunjukkan tanaman di tengah rak menerima lebih banyak cahaya daripada di tepi. Dosis kecil menjaga larutan nutrisi sesuai target." },
    proof: { en: "Our plant factory runs with LED racks, water sensors and dosing pumps", id: "Plant factory kami berjalan dengan rak LED, sensor air, dan pompa dosis" },
    area: INDOOR,
  },
  stomata: {
    title: { en: "Healthy or stressed", id: "Sehat atau tercekam" },
    how: { en: "A stressed plant closes its pores and its leaves get warmer, while it still looks green. That change can be measured before it can be seen.", id: "Tanaman yang tercekam menutup stomatanya dan daunnya menghangat, padahal masih tampak hijau. Perubahan itu dapat diukur sebelum terlihat." },
    proof: { en: "Stomatal conductance of lettuce modelled from temperature, humidity and CO2 with R² 0.880", id: "Konduktansi stomata selada dimodelkan dari suhu, kelembapan, dan CO2 dengan R² 0,880" },
    area: INDOOR,
  },
  tissue: {
    title: { en: "Current through tissue", id: "Arus dalam jaringan" },
    how: { en: "At a low frequency the current flows around the cells, at a high one it passes through them. The difference tells how the tissue is doing.", id: "Pada frekuensi rendah arus mengalir di sela sel, pada frekuensi tinggi arus menembusnya. Perbedaannya menunjukkan kondisi jaringan." },
    proof: { en: "Lettuce impedance fitted with a median R² of 0.943 by the best circuit model", id: "Impedansi selada dimodelkan dengan median R² 0,943 oleh model rangkaian terbaik" },
    area: INDOOR,
  },
  stress: {
    title: { en: "Nutrient or water stress", id: "Kurang nutrisi atau air" },
    how: { en: "Plants short of nutrients and plants short of water answer the current differently, so one measurement may tell the two apart.", id: "Tanaman yang kurang nutrisi dan yang kurang air menanggapi arus secara berbeda, sehingga satu pengukuran berpeluang membedakan keduanya." },
    proof: { en: "Early signs at 1 kHz for nutrients and 4 kHz for water; a larger sample is still needed", id: "Tanda awal pada 1 kHz untuk nutrisi dan 4 kHz untuk air; sampel lebih besar masih diperlukan" },
    area: INDOOR,
  },
  hypercube: {
    title: { en: "Chilli leaf scan", id: "Pindai daun cabai" },
    how: { en: "The Specim IQ stands still while its sensor reads the plant line by line, next to a white panel that corrects for the light. Each pixel keeps 204 bands from 400 to 1,000 nm, so leaves that look alike can still be told apart.", id: "Specim IQ diam di tempat, sementara sensornya membaca tanaman baris demi baris di samping panel putih untuk mengoreksi cahaya. Setiap piksel menyimpan 204 pita dari 400 sampai 1.000 nm, sehingga daun yang tampak serupa tetap dapat dibedakan." },
    proof: { en: "Specim IQ tried on chilli plants at the KWT Teratai Mekar garden, November 2026", id: "Specim IQ diuji coba pada tanaman cabai di kebun KWT Teratai Mekar, November 2026" },
    area: OPEN,
    note: "2026-11-04-smartagri-ugm-uji-coba-kamera-hiperspektral-untuk-riset-fisiologi-tanaman-c",
  },
  spectral: {
    title: { en: "Low-cost light sensor", id: "Sensor cahaya murah" },
    how: { en: "A small sensor with fourteen colour bands is checked against an expensive spectrometer. Once they agree, it can watch the plant every day.", id: "Sensor kecil dengan empat belas pita warna dicocokkan dengan spektrometer yang mahal. Setelah hasilnya sesuai, sensor itu dapat memantau tanaman setiap hari." },
    proof: { en: "Calibrated against a reference spectrometer with R² 0.957–0.974, then run for 14 days", id: "Dikalibrasi terhadap spektrometer acuan dengan R² 0,957–0,974, lalu dijalankan 14 hari" },
    area: INDOOR,
  },
} satisfies Record<string, Topic>;

export type TopicId = keyof typeof TOPICS;

/** Pictures per technology (ids of lib/technology.ts); the first one is shown first. */
export const TECHNOLOGY_TOPICS: Record<string, TopicId[]> = {
  iot: ["soil", "offline", "calibration", "station", "air"],
  uav: ["mission", "papaya", "mosaic", "plots", "palm"],
  multispectral: ["canopy", "palm", "plots", "zones"],
  hyperspectral: ["hypercube", "spectral", "fruit"],
  vision: ["tipburn", "bird", "papaya"],
  ml: ["plots", "learning", "discharge", "dose", "fertilizer", "quality"],
  eis: ["tissue", "stress", "signal"],
  "climate-control": ["vpd", "light", "aeroponic", "stomata"],
  irrigation: ["sprinkler", "uniformity", "demand", "gate"],
  geospatial: ["zones", "mosaic", "canopy", "tractor"],
  weather: ["discharge", "planting", "demand", "station"],
  dss: ["sipasi", "dose", "cooperative", "knowledge", "operator", "trace"],
};
