import type { Bi } from "./i18n-core";

// The stack on /technology as one flow: measure, process, decide, act, and
// measure again. Each question lights up the technologies that answer it.
// Values in the answers are examples. Drawn by components/TechnologyFlow.tsx.

export type StageId = "measure" | "process" | "decide" | "act";

/** Work in the field that people do, next to what the systems do by themselves. */
export const PEOPLE = "people";

export const STAGES: { id: StageId; name: Bi; items: string[] }[] = [
  { id: "measure", name: { en: "Measure", id: "Mengukur" }, items: ["iot", "uav", "multispectral", "hyperspectral", "eis"] },
  { id: "process", name: { en: "Process", id: "Mengolah" }, items: ["weather", "geospatial", "ml", "vision"] },
  { id: "decide", name: { en: "Decide", id: "Memutuskan" }, items: ["dss"] },
  { id: "act", name: { en: "Act", id: "Bertindak" }, items: ["irrigation", PEOPLE, "climate-control"] },
];

export type Question = {
  id: string;
  ask: Bi;
  /** What happens in each stage. */
  steps: Record<StageId, Bi>;
  /** What the decision support shows at the end. */
  answer: Bi;
  path: string[];
};

export const QUESTIONS: Question[] = [
  {
    id: "water",
    ask: { en: "When does the field need water?", id: "Kapan lahan perlu disiram?" },
    steps: {
      measure: { en: "Sensors record soil moisture, heat, wind and sunlight.", id: "Sensor mencatat lengas tanah, suhu, angin, dan sinar matahari." },
      process: { en: "The weather data shows how much water the crop used today.", id: "Data cuaca menunjukkan berapa air yang dipakai tanaman hari ini." },
      decide: { en: "The soil is below its limit, so the system sets a watering time.", id: "Lengas tanah di bawah batas, jadi sistem menentukan lama penyiraman." },
      act: { en: "The sprinklers run and stop once the soil is moist enough.", id: "Sprinkler menyala dan berhenti saat tanah sudah cukup lembap." },
    },
    answer: { en: "Water for 14 minutes this afternoon", id: "Siram 14 menit sore ini" },
    path: ["iot", "weather", "dss", "irrigation"],
  },
  {
    id: "gate",
    ask: { en: "When should the water gate open?", id: "Kapan pintu air perlu dibuka?" },
    steps: {
      measure: { en: "Stations along the canal record rain and water level.", id: "Stasiun di sepanjang saluran mencatat hujan dan muka air." },
      process: { en: "A forecast shows how much water will reach the canal.", id: "Prakiraan menunjukkan berapa air yang akan masuk ke saluran." },
      decide: { en: "Supply is compared with what the fields need.", id: "Air yang tersedia dibandingkan dengan kebutuhan sawah." },
      act: { en: "The operator approves, then the gate moves.", id: "Operator menyetujui, lalu pintu air bergerak." },
    },
    answer: { en: "Open the gate by 20 cm", id: "Buka pintu air 20 cm" },
    path: ["iot", "weather", "dss", "irrigation"],
  },
  {
    id: "planting",
    ask: { en: "When is the right time to plant?", id: "Kapan waktu tanam yang tepat?" },
    steps: {
      measure: { en: "Weather stations and water level sensors build up a long record.", id: "Stasiun cuaca dan sensor muka air mengumpulkan catatan panjang." },
      process: { en: "The season forecast is laid over the map of the fields.", id: "Prakiraan musim dipadukan dengan peta lahan." },
      decide: { en: "Several planting dates are compared for the risk of water shortage.", id: "Beberapa tanggal tanam dibandingkan risiko kekurangan airnya." },
      act: { en: "Farmers plant together on the agreed date.", id: "Petani menanam serentak pada waktu yang disepakati." },
    },
    answer: { en: "Plant in the second week of November", id: "Tanam pada minggu kedua November" },
    path: ["iot", "weather", "geospatial", "dss", PEOPLE],
  },
  {
    id: "fertiliser",
    ask: { en: "Where is more fertiliser needed?", id: "Di mana pupuk perlu ditambah?" },
    steps: {
      measure: { en: "A drone photographs the whole field, in near infrared too.", id: "Drone memotret seluruh lahan, termasuk dalam cahaya inframerah dekat." },
      process: { en: "The photos become one map, and a model rates each plot.", id: "Foto disatukan menjadi peta, lalu model menilai setiap petak." },
      decide: { en: "Plots with the same need are grouped into zones.", id: "Petak dengan kebutuhan yang sama dikelompokkan menjadi zona." },
      act: { en: "Farmers give each zone its own dose.", id: "Petani memupuk setiap zona sesuai dosisnya." },
    },
    answer: { en: "Zone B needs a higher dose", id: "Zona B perlu dosis lebih tinggi" },
    path: ["uav", "multispectral", "geospatial", "ml", "dss", PEOPLE],
  },
  {
    id: "trees",
    ask: { en: "How many trees are in the orchard?", id: "Berapa pohon yang ada di kebun?" },
    steps: {
      measure: { en: "A drone flies over the orchard and takes overlapping photos.", id: "Drone terbang di atas kebun dan mengambil foto yang saling tumpang tindih." },
      process: { en: "The photos become one map, and every crown on it is counted.", id: "Foto disatukan menjadi peta, lalu setiap tajuk dihitung." },
      decide: { en: "The count is compared with the planting plan to find gaps.", id: "Jumlahnya dibandingkan dengan rencana tanam untuk menemukan celah." },
      act: { en: "Farmers check the gaps and replant.", id: "Petani memeriksa celah itu dan menanam ulang." },
    },
    answer: { en: "412 trees, 18 gaps to replant", id: "412 pohon, 18 celah perlu ditanami" },
    path: ["uav", "geospatial", "vision", "dss", PEOPLE],
  },
  {
    id: "stress",
    ask: { en: "Is the lettuce under stress?", id: "Apakah selada mengalami cekaman?" },
    steps: {
      measure: { en: "Light and a small current read the leaves, sensors read the air.", id: "Cahaya dan arus listrik kecil membaca daun, sensor membaca udara." },
      process: { en: "Models look for early signs that are still hard to see.", id: "Model mencari tanda awal yang masih sulit dilihat mata." },
      decide: { en: "The signs are compared with the conditions in the room.", id: "Tanda itu dibandingkan dengan kondisi di dalam ruangan." },
      act: { en: "Temperature and humidity are brought back to target.", id: "Suhu dan kelembapan dikembalikan ke target." },
    },
    answer: { en: "Air too dry, raise humidity to 70%", id: "Udara terlalu kering, naikkan kelembapan ke 70%" },
    path: ["iot", "hyperspectral", "eis", "ml", "vision", "dss", "climate-control"],
  },
];
