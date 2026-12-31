# Setup Ruang Berita (`/newsroom`)

Halaman tempat anggota lab menulis berita tanpa akun GitHub. Admin lab menentukan siapa
yang boleh menulis, dan siapa yang boleh menerbitkan tanpa tinjauan. Berita terbit menjadi file di `web/src/content/notes/`,
sama seperti hasil CMS `/admin`, lalu hosting membangun ulang situs (sekitar 1 sampai 3 menit).

## Akses

Admin lab mengaturnya di tab **Akses penulis** (`/newsroom/access`):

| Tingkat | Yang bisa dilakukan |
| --- | --- |
| Tanpa akses (bawaan) | Tidak melihat menu maupun isi ruang berita |
| Menulis | Menulis dan mengajukan berita sendiri; admin yang menerbitkan |
| Menulis dan terbit | Menerbitkan, menyunting, dan menurunkan berita sendiri tanpa tinjauan |

Admin lab selalu punya akses penuh. Mitra dan akun yang belum disetujui tidak bisa diberi
akses, dan akses berhenti saat akun ditangguhkan. Menu **Ruang berita** hanya muncul di menu
akun milik orang yang punya akses.

## Alur

1. Penulis masuk, membuka menu akun, memilih **Ruang berita**, lalu **Tulis berita**.
2. Draf tersimpan otomatis. Setelah siap, penulis memilih **Ajukan**, atau langsung
   **Terbitkan** bila punya hak terbit.
3. Admin lab membuka berita berstatus "Menunggu tinjauan", lalu **Terbitkan** atau **Minta revisi**.
4. Berita terbit bisa disunting lagi (versi lama tetap tampil sampai perubahan diterbitkan)
   atau diturunkan dari situs, oleh admin atau penulis yang punya hak terbit.

## Yang perlu dilakukan sekali

### 1. Database
Jalankan `web/supabase/news.sql` di Supabase SQL Editor, setelah `accounts.sql` dan
`security-hardening.sql`. File ini membuat tabel `news_post` dan `news_access`, izin, dan bucket foto `news`.
Aman dijalankan ulang; jalankan lagi setiap kali file ini berubah.

### 2. Token GitHub
1. GitHub → Settings → Developer settings → **Fine-grained tokens** → Generate.
2. Repository access: hanya `smartagriugm-sudo/smartagri-website`.
3. Permissions → Repository → **Contents: Read and write**. Tidak perlu izin lain.
4. Di Vercel → Settings → Environment Variables, tambahkan `NEWS_GITHUB_TOKEN` (Production),
   lalu deploy ulang. Jangan simpan token di repo.

Pastikan token boleh push langsung ke `main` bila branch itu dilindungi.

Opsional: `NEWS_GITHUB_REPO` (bawaan `smartagriugm-sudo/smartagri-website`) dan
`NEWS_GITHUB_BRANCH` (bawaan `main`), misalnya untuk uji coba di branch lain.

### 3. Terjemahan (opsional)
Tombol terjemahan memakai server AI yang sama dengan AI Assistant (`AI_API_BASE_URL`,
`AI_MODEL`, `AI_API_KEY`). Tanpa server itu, tombolnya memberi pesan bahwa server tidak aktif
dan fitur lain tetap berjalan.

## Catatan

- Foto draf berada di bucket publik dengan alamat acak. Jangan unggah foto rahasia.
- Berita yang dibuat di sini sebaiknya disunting di sini juga: menerbitkan ulang akan
  menimpa perubahan yang dibuat lewat `/admin` pada file yang sama.
- Di dev server tanpa Supabase, halaman memakai contoh di memori; tidak ada yang tersimpan.
  Tambahkan `?as=writer`, `?as=publisher`, atau `?as=none` untuk melihatnya sebagai peran itu.
