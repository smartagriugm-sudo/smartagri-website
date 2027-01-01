import type { Bi } from "./i18n-core";

// What each capability of a research area means in plain words, in the order of
// `capabilities` in lib/research.ts. `how` explains the moving picture above it,
// `proof` names the work behind it and follows lib/research-evidence.ts.

export type ResearchStep = { how: Bi; proof: Bi };

export const RESEARCH_STORY: Record<string, ResearchStep[]> = {
  "open-field-technology": [
    {
      how: { en: "Sensors read how dry the sand is and a weather station reads the day. The controller then waters only as long as the crop needs.", id: "Sensor membaca seberapa kering pasir dan stasiun cuaca membaca kondisi hari itu. Pengendali lalu menyiram hanya selama yang dibutuhkan tanaman." },
      proof: { en: "16.9% less water than farmers' own watering in a three-day trial", id: "Hemat air 16,9% dibanding penyiraman petani dalam uji tiga hari" },
    },
    {
      how: { en: "GPS records where a tractor really drove, so missed and doubled strips show up. Auto-steering then keeps the next passes straight.", id: "GPS merekam jalur traktor yang sebenarnya sehingga bagian yang terlewat atau tergarap dua kali terlihat. Auto-steering lalu menjaga lintasan berikutnya tetap lurus." },
      proof: { en: "Shown to students and farmers with a driverless auto-steering tractor", id: "Didemonstrasikan kepada mahasiswa dan petani dengan traktor auto-steering tanpa pengemudi" },
    },
    {
      how: { en: "A camera learns what pest birds look like. When it sees them over the crop, it triggers an ultrasonic sound that drives them off.", id: "Kamera dilatih mengenali burung hama. Saat burung terlihat di atas tanaman, kamera memicu suara ultrasonik yang mengusirnya." },
      proof: { en: "YOLO detection with a harmonic ultrasonic deterrent, as part of integrated pest management", id: "Deteksi YOLO dan pengusir ultrasonik harmonik, bagian dari pengendalian hama terpadu" },
    },
    {
      how: { en: "Light shone on a leaf or fruit comes back changed by what is inside. A model turns that reflection into sugar content or leaf health.", id: "Cahaya yang mengenai daun atau buah memantul kembali dengan membawa informasi isinya. Model mengubah pantulan itu menjadi kadar gula atau kesehatan daun." },
      proof: { en: "Sugar content of peeled salak read with R² 0.946", id: "Kadar gula salak kupas terbaca dengan R² 0,946" },
    },
  ],
  "irrigation-modernization": [
    {
      how: { en: "A report from the field, the water available and the decision of the officer meet in one system before a gate is moved.", id: "Laporan lapangan, ketersediaan air, dan keputusan petugas bertemu dalam satu sistem sebelum pintu air digerakkan." },
      proof: { en: "In use in the Wadaslintang, Mrican and Way Sekampung irrigation areas", id: "Digunakan di Daerah Irigasi Wadaslintang, Mrican, dan Way Sekampung" },
    },
    {
      how: { en: "Rain reaches the canal with a delay. A model that has read the past 30 days can tell how much water the next days will bring.", id: "Air hujan sampai ke saluran dengan jeda. Model yang telah membaca 30 hari terakhir dapat memperkirakan debit air hari-hari berikutnya." },
      proof: { en: "Primary canal discharge at DI Sapon forecast with R² 0.974", id: "Debit saluran primer DI Sapon diprakirakan dengan R² 0,974" },
    },
    {
      how: { en: "Opening a gate at once sends a wave down the canal. We model that wave and let a controller move the gate in small steps.", id: "Pintu yang dibuka sekaligus mengirim gelombang ke hilir saluran. Kami memodelkan gelombang itu dan membiarkan pengendali menggerakkan pintu sedikit demi sedikit." },
      proof: { en: "Model error 0.55–4.16% against field data; the control itself is simulated", id: "Galat model 0,55–4,16% terhadap data lapangan; kendalinya masih berupa simulasi" },
    },
    {
      how: { en: "Good operators weigh many signs without writing them down. We measure how much each sign counts, so the next operator can learn from it.", id: "Operator yang baik menimbang banyak tanda tanpa mencatatnya. Kami mengukur pengaruh setiap tanda agar operator berikutnya dapat belajar darinya." },
      proof: { en: "Correlation of 0.83–0.95 between measured and predicted discharge at six gates", id: "Korelasi 0,83–0,95 antara debit terukur dan prediksi di enam pintu air" },
    },
  ],
  "smart-estate-technology": [
    {
      how: { en: "Years of records on soil, rain and yield teach a model what each block needs. An agronomist checks the dose before it is used.", id: "Catatan tanah, hujan, dan produksi bertahun-tahun melatih model mengenali kebutuhan tiap blok. Agronom memeriksa dosisnya sebelum dipakai." },
      proof: { en: "Doses modelled for six nutrients: N, P, K, Mg, Ca and B", id: "Dosis dimodelkan untuk enam unsur hara: N, P, K, Mg, Ca, dan B" },
    },
    {
      how: { en: "Rain wets the surface quickly and the roots only later. Sensors at several depths show when water runs short where the roots are.", id: "Hujan cepat membasahi permukaan, tetapi baru kemudian mencapai akar. Sensor di beberapa kedalaman menunjukkan kapan air di zona akar mulai kurang." },
      proof: { en: "Live readings through the Agrieye cloud and a decision support dashboard", id: "Data real-time melalui cloud Agrieye dan dashboard pendukung keputusan" },
    },
    {
      how: { en: "A sample from each sack is mixed and its N, P and K are read on the spot. Fertiliser that falls short never reaches the palms.", id: "Sampel dari tiap karung diaduk lalu kandungan N, P, dan K dibaca di tempat. Pupuk yang kurang tidak sampai ke pohon sawit." },
      proof: { en: "A field unit with NPK sensor, mixer, screen and printer", id: "Unit lapangan dengan sensor NPK, pengaduk, layar, dan printer" },
    },
    {
      how: { en: "A drone sees light the eye cannot. Together with weather data, its images show which part of a block is under stress and should be visited.", id: "Drone menangkap cahaya yang tidak terlihat mata. Bersama data cuaca, citranya menunjukkan bagian blok yang mengalami cekaman dan perlu didatangi." },
      proof: { en: "NDVI compared from UAV, WorldView-2 and Sentinel-2", id: "NDVI dibandingkan dari UAV, WorldView-2, dan Sentinel-2" },
    },
  ],
  "smart-uav-technology": [
    {
      how: { en: "The drone photographs the block from above and a neural network finds each tree, so nobody has to count them row by row.", id: "Drone memotret blok dari atas dan jaringan saraf menemukan setiap pohon, sehingga tidak perlu dihitung baris demi baris." },
      proof: { en: "Papaya trees counted on Trinity Pro VTOL orthomosaics", id: "Pohon pepaya dihitung dari ortomosaik VTOL Trinity Pro" },
    },
    {
      how: { en: "Readings taken by hand at a few points teach a model what the colours in the image mean, and the map then covers the whole field.", id: "Pengukuran manual di beberapa titik mengajari model arti warna pada citra, lalu petanya mencakup seluruh lahan." },
      proof: { en: "Rice stomatal conductance mapped from the air with R² 0.69", id: "Konduktansi stomata padi dipetakan dari udara dengan R² 0,69" },
    },
    {
      how: { en: "Every plot gets its own vegetation indices from one flight. A model compares them and rates how well each plot is being managed.", id: "Dari satu penerbangan, setiap petak memperoleh indeks vegetasinya. Model membandingkannya dan menilai seberapa baik petak itu dikelola." },
      proof: { en: "93 rice plots rated, F1 score 0.79", id: "93 petak sawah dinilai, skor F1 0,79" },
    },
    {
      how: { en: "The field is divided into a grid and each cell is marked as needing fertiliser or not. The map changes as the rice grows.", id: "Lahan dibagi menjadi grid dan setiap sel ditandai perlu pupuk atau tidak. Petanya berubah seiring pertumbuhan padi." },
      proof: { en: "1,600 cells mapped at planting, tillering and booting", id: "1.600 sel dipetakan pada fase tanam, anakan, dan bunting" },
    },
  ],
  "indoor-farming-technology": [
    {
      how: { en: "Plants lose water faster in dry air. We watch that dryness, called VPD, and cool the greenhouse before the crop has to close its pores.", id: "Tanaman lebih cepat kehilangan air di udara kering. Kami memantau kekeringan udara itu, yang disebut VPD, dan mendinginkan greenhouse sebelum tanaman menutup stomatanya." },
      proof: { en: "Running on multi-node monitoring with an evaporative air cooler", id: "Berjalan dengan pemantauan multi-node dan pendingin udara evaporatif" },
    },
    {
      how: { en: "Without soil, roots hang in a closed chamber. Fine mist brings them water, nutrients and air at the same time.", id: "Tanpa tanah, akar menggantung di ruang tertutup. Kabut halus memberinya air, nutrisi, dan udara sekaligus." },
      proof: { en: "The ultrasonic atomiser uses less water than mist nozzles", id: "Pengabut ultrasonik memakai lebih sedikit air daripada nozel kabut" },
    },
    {
      how: { en: "A plant can react inside before its leaves change. We read that reaction through its electrical signals, its tissue and the light it reflects.", id: "Tanaman dapat bereaksi dari dalam sebelum daunnya berubah. Kami membaca reaksi itu lewat sinyal listrik, jaringan, dan cahaya yang dipantulkannya." },
      proof: { en: "Low-cost spectral sensor matched to a reference with R² up to 0.974", id: "Sensor spektral berbiaya rendah setara alat acuan, R² hingga 0,974" },
    },
    {
      how: { en: "A camera passes over every plant and a model looks for brown leaf edges, so a disorder is caught while it is still small.", id: "Kamera melintas di atas setiap tanaman dan model mencari tepi daun yang cokelat, sehingga gangguan ditemukan selagi masih kecil." },
      proof: { en: "Tipburn detected with YOLO; photosynthesis predicted with R² 0.985", id: "Tipburn dideteksi dengan YOLO; fotosintesis diprediksi dengan R² 0,985" },
    },
  ],
  "agro-informatics": [
    {
      how: { en: "Every sack a farmer delivers is recorded once. The same record feeds the daily books, the reports and the decisions of the board.", id: "Setiap karung yang disetor petani cukup dicatat sekali. Catatan yang sama mengisi pembukuan harian, laporan, dan keputusan pengurus." },
      proof: { en: "Designed for a smallholder coffee cooperative in Badung, Bali", id: "Dirancang untuk koperasi petani kopi di Badung, Bali" },
    },
    {
      how: { en: "What people know is collected and sorted by topic. Empty shelves show what is still missing and who could fill them.", id: "Pengetahuan warga dikumpulkan dan disusun per topik. Rak yang kosong menunjukkan apa yang belum ada dan siapa yang dapat mengisinya." },
      proof: { en: "Piloted at Agrotechno Edu Park Sriharjo", id: "Diuji coba di Agrotechno Edu Park Sriharjo" },
    },
    {
      how: { en: "Each time rice changes hands, a new record is locked to the one before. If someone alters an old record, the chain shows it.", id: "Setiap kali beras berpindah tangan, catatan baru dikunci ke catatan sebelumnya. Jika catatan lama diubah, rantainya akan menunjukkannya." },
      proof: { en: "Seven supply-chain actors on one network, usability score 87.8 (A+)", id: "Tujuh pelaku rantai pasok dalam satu jaringan, skor kegunaan 87,8 (A+)" },
    },
    {
      how: { en: "A sensor watches the air while tofu is being cooked. When smoke passes the limit, a coloured light warns the workers.", id: "Sensor memantau udara selama tahu dimasak. Saat asap melewati batas, lampu berwarna memperingatkan para pekerja." },
      proof: { en: "Run for seven days with tofu makers in Sambak, Magelang", id: "Dijalankan tujuh hari bersama perajin tahu di Sambak, Magelang" },
    },
  ],
};

/** The three beats every overview landscape runs through. */
export const OVERVIEW_BEATS: readonly Bi[] = [{ en: "Sense", id: "Mengindera" }, { en: "Model", id: "Memodelkan" }, { en: "Decide", id: "Memutuskan" }];

/** What happens in the overview landscape of each area; `label` describes it to a screen reader. */
export const RESEARCH_OVERVIEW: Record<string, { label: Bi; steps: readonly [Bi, Bi, Bi] }> = {
  "open-field-technology": {
    label: { en: "Illustration: a farm with an irrigated sand plot, ripe rice and a tractor. Sensors send data to the cloud, which answers by starting the sprinkler and driving birds off the rice", id: "Ilustrasi: lahan dengan petak pasir beririgasi, padi menguning, dan traktor. Sensor mengirim data ke cloud, yang lalu menyalakan penyiram dan mengusir burung dari padi" },
    steps: [
      { en: "Soil, weather and pests are read on site.", id: "Tanah, cuaca, dan hama dibaca di lahan." },
      { en: "The cloud works out what each plot needs.", id: "Cloud menghitung kebutuhan tiap petak." },
      { en: "Water and bird control start when needed.", id: "Penyiraman dan pengusir burung bekerja saat perlu." },
    ],
  },
  "irrigation-modernization": {
    label: { en: "Illustration: rain falls above an irrigation canal and its level is measured. The discharge ahead is forecast, then an operator opens the gate and water reaches the next rice plots", id: "Ilustrasi: hujan turun di hulu saluran irigasi dan tinggi airnya diukur. Debit ke depan diprakirakan, lalu operator membuka pintu air dan air sampai ke petak sawah berikutnya" },
    steps: [
      { en: "Rain and water level are measured.", id: "Hujan dan tinggi muka air diukur." },
      { en: "Canal discharge is forecast.", id: "Debit saluran diprakirakan." },
      { en: "The operator sets the gate in time.", id: "Operator mengatur pintu air tepat waktu." },
    ],
  },
  "smart-estate-technology": {
    label: { en: "Illustration: a VTOL aircraft scans an oil palm block. The weak palms and the nutrient they lack are found, a worker brings fertiliser and the palms turn green again", id: "Ilustrasi: pesawat VTOL memindai blok sawit. Pohon yang lemah dan unsur hara yang kurang ditemukan, petugas membawa pupuk, lalu daunnya kembali hijau" },
    steps: [
      { en: "VTOL imagery and soil sensors read the block.", id: "Citra VTOL dan sensor tanah membaca blok." },
      { en: "Weak palms and missing nutrients show up.", id: "Pohon lemah dan hara yang kurang terlihat." },
      { en: "Fertiliser goes where it is needed.", id: "Pupuk diberikan di tempat yang perlu." },
    ],
  },
  "smart-uav-technology": {
    label: { en: "Illustration: a VTOL aircraft photographs farmland while readings are taken on the ground. The pictures rise as a crop map and then as a map of dose zones, and a worker walks to the marked spot", id: "Ilustrasi: pesawat VTOL memotret lahan sementara pengukuran dilakukan di darat. Citranya naik menjadi peta tanaman lalu peta zona dosis, dan petugas berjalan ke titik yang ditandai" },
    steps: [
      { en: "The VTOL flies while the ground is measured.", id: "VTOL terbang, tanaman diukur di darat." },
      { en: "Images become a map of crop health.", id: "Citra menjadi peta kesehatan tanaman." },
      { en: "Zones show where to go and what to give.", id: "Zona menunjukkan lokasi dan dosis." },
    ],
  },
  "indoor-farming-technology": {
    label: { en: "Illustration: a growing room with lettuce on a rack under LED light. Electrodes read the signal of one plant, the signal is analysed, and light and mist are adjusted", id: "Ilustrasi: ruang tanam dengan selada di rak di bawah lampu LED. Elektroda membaca sinyal satu tanaman, sinyalnya dianalisis, lalu cahaya dan kabut disesuaikan" },
    steps: [
      { en: "The plant itself is read, not only the air.", id: "Tanaman dibaca langsung, bukan hanya udaranya." },
      { en: "Its signals show how it is doing.", id: "Sinyalnya menunjukkan kondisi tanaman." },
      { en: "Light and mist follow the plant.", id: "Cahaya dan kabut mengikuti tanaman." },
    ],
  },
  "agro-informatics": {
    label: { en: "Illustration: a farm, a cooperative, a plant factory and a village workshop send records to one shared database. Its layers light up and each of them gets an answer back", id: "Ilustrasi: kebun, koperasi, plant factory, dan industri desa mengirim catatan ke satu basis data bersama. Lapisannya menyala lalu masing-masing menerima jawaban" },
    steps: [
      { en: "Farms and businesses record once.", id: "Kebun dan usaha cukup mencatat sekali." },
      { en: "One database connects the records.", id: "Satu basis data menghubungkan catatan." },
      { en: "Everyone gets the answer they need.", id: "Setiap orang menerima jawaban yang perlu." },
    ],
  },
};
