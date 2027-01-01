# smartagri · Website

Situs Smart Agriculture Research Center UGM, live di smart-agri.id.
Baca file ini sebelum membuat atau mengubah kode apa pun, dan ikuti aturan brand di bawah secara ketat.
Ringkasan naratif semua fitur yang sudah dibangun ada di `docs/STATUS-PENGEMBANGAN.md`.

## Stack
- Aplikasi ada di subfolder **`web/`**; semua path di bawah relatif terhadap `web/`.
  Folder induk hanya berisi `README.md`, `CLAUDE.md`, dan `docs/` (status pengembangan, panduan
  setup `docs/setup/SETUP-*.md`, brief konten `docs/konten/`, rancangan fitur).
- TanStack Start v1, React 19, TypeScript, Tailwind v4, framer-motion, lucide-react.
  Versi `@tanstack/*` dan `nitro` dikunci exact di `package.json`; naikkan dengan sengaja, bukan `latest`.
- Server: route Nitro berbasis file di `server/api/` (mis. `server/api/ai/chat.post.ts` = `POST /api/ai/chat`);
  middleware Nitro di `server/middleware/` (mis. pengalihan host agrosphere).
- Data: Supabase (Auth, Postgres, pgvector) via **anon key** saja; migrasi SQL di `supabase/`,
  dijalankan manual. JANGAN pernah memasukkan `service_role` key atau secret apa pun ke repo (repo publik).
- AI Assistant (`/ai/*`, dipagari login): Ollama on-prem lewat `lib/ai/`, RAG pgvector + bge-m3.
- Routes (`src/routes/`, routing berbasis file):
  - Situs publik: `index` (landing), `research`, `technology`, `impact`, `publications`, `field-notes`,
    `gallery`, `team`, `exhibition`, `demo`, `about-us`, `contact-us` (peta + form yang membuka
    draf email via `mailto:`), `privacy-policy`, `terms-of-use`.
  - Aplikasi: `ai/*` (disembunyikan lewat `AI_ASSISTANT_ENABLED` di `lib/features.ts`), `sign-in`, `sign-up`,
    `forgot-password`/`reset-password`, `indoor-farming*` (termasuk dashboard operator),
    `inventory*`, `guestbook*`, `links*`, `newsroom*`, `kanban*`, `erp*` (ERP Plant Factory).
  - agrosphere: `agrosphere` (launcher), `agrosphere.settings.access`, `agrosphere_.sign-in`,
    `agrosphere_.sign-up` (lihat bagian agrosphere di bawah).
- Header sticky `SiteHeader` dipakai semua halaman smartagri (mode `overlay` khusus landing;
  halaman agrosphere memakai `AgroHeader` atau shell dashboard masing-masing);
  halaman non-landing: `SiteHeader` + `PageHero` + konten + `Footer` (CTA banner hanya di landing).
- Data bersama di `src/lib/` (mis. `notes.ts`, `publications.ts`, `research.ts`, `partners.ts`,
  `team.ts`, `technology.ts`, `indoor-farming.ts`, `indoor-dashboard.ts`).
- Konten Field Notes, Publications, dan Gallery: file JSON per-entri di `src/content/{notes,publications,gallery}/`,
  di-load via `import.meta.glob` di `lib/notes.ts`/`lib/publications.ts`/`lib/gallery.ts`,
  dikelola admin lewat CMS `/admin` (Sveltia, config di `public/admin/config.yml`;
  setup eksternal: lihat `docs/setup/SETUP-ADMIN-CMS.md`). Jangan tulis data artikel/publikasi
  hardcoded di komponen.
- Ruang berita `/newsroom` (login): anggota yang diberi akses admin (`/newsroom/access`, tabel `news_access`) menulis
  berita; admin, atau penulis dengan hak terbit untuk beritanya sendiri, menerbitkan lewat
  `POST /api/news/publish` yang meng-commit file Field Note ke repo. Aturan di `lib/news.ts`, data di `lib/news-data.ts`,
  izin di `supabase/news.sql`, setup di `docs/setup/SETUP-NEWSROOM.md`. Kategori dan tag di `lib/note-options.ts`
  (samakan dengan `public/admin/config.yml` dan `scripts/import-wp.mjs`).
- `/technology`: peta teknologi ada di `components/TechnologyExplorer.tsx`. Tiap teknologi punya minimal tiga ilustrasi dari topik riset
  berbeda; daftar topik, penjelasan, dan bukti risetnya di `lib/technology-story.ts` (dijaga tes), gambarnya didaftarkan di
  `components/TechnologyScenes.tsx` (dimuat terpisah dari halaman). Sebagian dipakai bersama halaman riset.
  Bagian "Seluruh teknologi kami" adalah alur mengukur, mengolah, memutuskan, bertindak: tahap dan pertanyaannya di
  `lib/technology-flow.ts` (dijaga tes), tampilannya di `components/TechnologyFlow.tsx`.
- `/research/$slug`: setiap bidang punya lanskap Ikhtisar (`components/ResearchOverview*.tsx`) dan satu ilustrasi bergerak per
  kapabilitas (`components/ResearchStory.tsx`, adegan di `Research*Scenes.tsx`, sebagian di `Academy*Visuals.tsx`); teksnya di
  `lib/research-story.ts`, satu entri per kapabilitas di `lib/research.ts` (dijaga tes).
  Bagian gambar realistis dipakai ulang dari `*-real.tsx`: `field-real` (lahan, orang, pohon, tiang), `water-real` (saluran, lengan),
  `estate-real` (sawit), `land-real` (baris tanaman, surveyor), `vtol-real` (drone), `indoor-real` (selada, petugas indoor, `Still`),
  `village-real` (kopi, rumah, karung, warga); adegan berat dibungkus `Still` agar tetap lancar.
  Alat ukur digambar sesuai alat aslinya (Felix F-750, SPAD-502) di `research-instruments.tsx`; drone riset selalu VTOL, bukan quadcopter.
  Setiap gerak punya sebab yang terlihat, bisa dijeda, dan berhenti saat pengunjung memilih gerak minimal; angka di gambar hanya contoh.
- Berita juga masuk otomatis dari WordPress lama lewat `scripts/import-wp.mjs`
  (GitHub Actions, commit langsung ke `main`). Selalu mulai kerja dari `main` terbaru.
- Komponen di `src/components/`, aset di `src/lib/assets.ts`

## agrosphere (merek dashboard)
- Semua dashboard operasional (ERP Plant Factory, dashboard indoor, lokasi greenhouse dan open field) bermerek
  **agrosphere** dan dibuka di `agrosphere.smart-agri.id`; situs publik tetap smartagri.
  Rencana: `docs/agrosphere/RENCANA-AGROSPHERE.md`, setup: `docs/setup/SETUP-AGROSPHERE.md`.
- Wordmark selalu huruf kecil `agrosphere`; logo lewat `A.agrosphereLogo`/`agrosphereIcon`/
  `agrosphereWordmark`. Palet, font, dan aturan tipografi sama dengan smartagri di bawah.
- Satu app untuk dua host: `lib/agrosphere-host.ts` memetakan alamat pendek (`/plant-factory`,
  `/greenhouse`, `/indoor`, `/sign-in`, `/settings/access`) ke route yang ada, lewat `rewrite`
  router (`router.tsx`) dan `server/middleware/agrosphere-host.ts`. Tautan ditulis dengan route
  internal (`/erp`, `/agrosphere`); router yang mengubahnya menjadi alamat host yang benar.
  Untuk `<a href>` biasa, pakai `router.buildLocation(...).publicHref`.
- Izin per dashboard dijaga RLS (`supabase/agrosphere.sql`): hanya admin lab yang otomatis
  melihat semua; peneliti hanya yang diberikan; mitra (`lab_role` `mitra`) tidak pernah
  mendapat Plant Factory atau Indoor, dan tidak dihitung anggota lab (`is_lab_member()` false), jadi alat
  lab (buku tamu, inventaris, Kanban, knowledge base, AI) menolaknya; yang boleh untuk semua akun
  disetujui memakai `is_approved_account()`. Halaman memakai `AgroGate app="..."`; dashboard baru
  didaftarkan di `AGRO_APPS` (`lib/agrosphere.ts`), `agro_my_apps()`, dan peta host.
- Greenhouse dan Open Field sama-sama lokasi edge (`edge_site.kind` = `greenhouse`/`open-field`,
  `supabase/edge-sync.sql`), berbagi dashboard lapangan yang sama (`/greenhouse?site=...`) dan
  izin per lokasi; launcher memberi tiap jenis kartu dan nama sendiri.
- Plant Factory punya dua versi. Operasional (`/plant-factory`) hanya menampilkan data asli
  Supabase: tanpa angka contoh, dengan keadaan kosong yang jujur bila belum ada sensor atau
  catatan. Showcase (`/plant-factory-showcase` di agrosphere, `/erp-showcase` di situs utama
  dan dev; alamat lama `-demo` dialihkan ke sini; di kode disebut demo) memakai route `/erp`
  yang sama, tetapi `db()` (`lib/pf/foundation.ts`) mengembalikan klien palsu di memori
  (`lib/pf/demo/`) yang menolak semua tulisan dengan pesan netral; tanpa label "Demo" di
  layar, CCTV tetap mengikuti izin Plant Factory. Terbuka untuk semua akun yang disetujui,
  termasuk mitra. Data contoh baru masuk ke `lib/pf/demo/`, jangan ke SQL atau ke halaman
  operasional.
- Sesi Supabase disimpan di cookie `.smart-agri.id` (`lib/auth/cookie-storage.ts`), satu login
  untuk semua subdomain. Jangan arahkan subdomain smart-agri.id ke layanan pihak ketiga.

## Brand (WAJIB diikuti)
- Tipografi: sistem satu-suara ala Linear: **Inter** (Google Fonts) untuk semua peran,
  didefinisikan di `src/lib/fonts.ts` (pakai object `display`/`body`/`serif`/`accent`,
  jangan hardcode fontFamily):
  - Heading: weight 600 (judul kartu 500), tracking negatif agresif
    (H1/page-hero −0.035em, H2 besar −0.03em, H2 sedang −0.025em; baseline
    `h1,h2,h3 { letter-spacing: -0.02em }` ada di `styles.css`)
  - Body & tombol: weight 400/500, ukuran 14–18px, leading 1.5
  - Eyebrow: 13px weight 500 tracking +0.03em (TANPA uppercase)
  - Kata aksen (`accent`): BUKAN italic, melainkan penekanan warna teal `#14919B`
    (override ke mint `#45DFB1`/`#80ED99` di latar gelap), weight 600
  - Display 700+ dihindari; tanpa font kedua
- Palet warna: pakai inline hex / arbitrary Tailwind value. JANGAN membuat sistem design-token.
  - teal900 `#0B6477`, teal600 `#14919B`, cyan500 `#0AD1C8`, mint400 `#45DFB1`, green300 `#80ED99`
  - kartu gelap: `#08313A`
- Wordmark selalu huruf kecil: `smartagri`
- CTA utama: background `#45DFB1`, teks `#0B2A22`, hover `#80ED99`

## Aset
- Semua media direferensikan HANYA lewat `src/lib/assets.ts` (object `A` dan helper
  `indoorFarmingPhoto`, `partnerLogo`, `teamPhoto`, dst.; BASE = `/brand`).
- File fisik ada di `public/brand/` (logo/ikon SVG, `hero.webp`, subfolder `indoor-farming/`,
  `partners/`, `team/`, `uploads/`). Gambar baru disimpan sebagai WebP.
- Jangan hardcode URL eksternal untuk aset.

## Aturan implementasi
- Ikuti spesifikasi animasi & layout di prompt secara PERSIS: nilai delay, easing,
  breakpoint (sm/md/lg), dan ukuran seperti tertulis.
- Mobile-responsive penuh. Halaman harus scroll natural: hero full-bleed, lalu seksi putih.
- Backend hanya Supabase (anon key) dan route Nitro di `server/api/`; jangan menambah layanan
  pihak ketiga baru tanpa diskusi. Tanpa localStorage.
- JANGAN gunakan em dash (—) di teks mana pun (konten situs, komentar kode, dokumen).
  Pakai koma, titik dua, titik, tanda kurung, atau separator `·`/`|` sesuai konteks.
  En dash (–) hanya untuk rentang angka/tanggal (mis. 14–18px, 19–20).
  Importer berita menormalkan em dash otomatis (`noEmDash` di `scripts/import-wp.mjs`).
- Situs publik dua bahasa (EN/ID) lewat `src/lib/i18n.tsx`: bahasa disimpan di cookie `smartagri_lang`
  (default dari `Accept-Language`); pemilihnya menu globe di `SiteHeader` dan switch di `Footer`
  (`components/LanguageToggle.tsx`). Teks baru di halaman publik
  WAJIB ditulis dua bahasa: `const t = useT(); t({ en: "...", id: "..." })`; data di `src/lib`
  tetap berbentuk Inggris dengan overlay Indonesia (`localize`, mis. `researchAreasFor(lang)`);
  judul `head()` pakai `headLang(matches)`. Istilah teknis yang lazim (IoT, AI, indoor farming,
  plant factory, dashboard) dan tagline tetap bahasa Inggris. Dashboard agrosphere (ERP, Indoor,
  Greenhouse, hub) ikut aturan yang sama; fungsi di `src/lib/pf/` yang mengembalikan teks tampilan
  menerima `lang` opsional (default `"en"`) dan mengimpor dari `i18n-core.ts`, bukan `i18n.tsx`.
- Inject font Google Fonts lewat `head()` route root; pastikan `src/styles.css` meng-`@import "tailwindcss";`
  dan berisi keyframes `marquee` + class `.animate-marquee`.

## Perintah (dari `web/`, Node sesuai `.nvmrc`)
- Dev: `npm run dev` (port 3000)
- Build: `npm run build`
- Typecheck: `npx tsc --noEmit`
- Test: `npm test`
