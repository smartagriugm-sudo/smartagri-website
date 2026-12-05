#!/usr/bin/env bash
# Memasang penjembatan CCTV smartagri di Raspberry Pi 5 (Raspberry Pi OS Lite 64-bit).
# Panduan lengkap: docs/setup/SETUP-CCTV-RASPI.md. Jalankan sekali, dari folder ini:
#
#   sudo bash /boot/firmware/cctv-bridge/install.sh
#
# Yang dipasang:
#   /opt/cctv-bridge/   go2rtc, go2rtc.yaml, cctv-gateway.mjs
#   /usr/local/bin/     cctv-cek (pemeriksaan), cctv-kamera (tambah/ganti kamera)
#   /etc/cctv-bridge/   secret.yaml, cctv-secret.txt, tunnel-token (hanya root dan user cctv)
#   systemd             cctv-go2rtc, cctv-gateway, cctv-tunnel (menyala sendiri saat boot)
# File rahasia di kartu (partisi bootfs) dihapus setelah dipindahkan.
# Aman dijalankan ulang, mis. untuk memperbarui cctv-gateway.mjs (lihat kirim-ke-pi.ps1).

set -euo pipefail

GO2RTC_VERSION="1.9.15"
SRC="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP=/opt/cctv-bridge
ETC=/etc/cctv-bridge

say()  { printf '\n\033[1;36m==> %s\033[0m\n' "$*"; }
ok()   { printf '    \033[32mOK\033[0m  %s\n' "$*"; }
warn() { printf '    \033[33m!!\033[0m  %s\n' "$*"; }
die()  { printf '\n\033[31mBerhenti: %s\033[0m\n' "$*" >&2; exit 1; }

[ "$(id -u)" -eq 0 ] || die "jalankan dengan sudo: sudo bash $0"
[ "$(uname -m)" = "aarch64" ] || die "butuh Raspberry Pi OS 64-bit (aarch64), terdeteksi $(uname -m)"

say "1/6 Memeriksa internet"
curl -fsS --max-time 10 https://github.com -o /dev/null || die "Pi belum tersambung ke internet. Cek kabel LAN ke router."
ok "internet tersambung"

say "2/6 Memasang paket sistem (Node.js, FFmpeg, curl)"
apt-get update -qq
# FFmpeg dipakai go2rtc untuk gambar diam (/api/frame.jpeg); video live tidak membutuhkannya.
DEBIAN_FRONTEND=noninteractive apt-get install -y -qq nodejs ffmpeg curl netcat-openbsd ca-certificates >/dev/null
NODE_MAJOR="$(node -p 'process.versions.node.split(".")[0]')"
[ "$NODE_MAJOR" -ge 18 ] || die "Node.js $(node -v) terlalu lama, butuh 18 atau lebih baru"
ok "Node.js $(node -v)"

say "3/6 Memasang go2rtc $GO2RTC_VERSION dan cloudflared"
id cctv >/dev/null 2>&1 || useradd --system --no-create-home --shell /usr/sbin/nologin cctv
install -d -m 755 "$APP"
install -d -m 750 -o root -g cctv "$ETC"
if [ ! -x "$APP/go2rtc" ] || ! "$APP/go2rtc" -version 2>/dev/null | grep -q "$GO2RTC_VERSION"; then
  curl -fsSL "https://github.com/AlexxIT/go2rtc/releases/download/v${GO2RTC_VERSION}/go2rtc_linux_arm64" -o "$APP/go2rtc.new"
  chmod 755 "$APP/go2rtc.new" && mv "$APP/go2rtc.new" "$APP/go2rtc"
fi
ok "go2rtc di $APP/go2rtc"
if ! command -v cloudflared >/dev/null; then
  curl -fsSL https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-arm64.deb -o /tmp/cloudflared.deb
  dpkg -i /tmp/cloudflared.deb >/dev/null && rm -f /tmp/cloudflared.deb
fi
ok "$(cloudflared --version | head -n1)"

say "4/6 Menyalin program dan pengaturan"
for f in go2rtc.yaml cctv-gateway.mjs; do
  [ -f "$SRC/$f" ] || die "$f tidak ada di $SRC (jalankan siapkan-sd.ps1 di Windows dulu)"
  install -m 644 "$SRC/$f" "$APP/$f"
done
install -m 755 "$SRC/cctv-cek" /usr/local/bin/cctv-cek
install -m 755 "$SRC/cctv-kamera" /usr/local/bin/cctv-kamera
for u in cctv-go2rtc cctv-gateway cctv-tunnel; do install -m 644 "$SRC/$u.service" "/etc/systemd/system/$u.service"; done
ok "program di $APP, layanan di /etc/systemd/system"

say "5/6 Memindahkan file rahasia"
move_secret() { # $1 nama file
  if [ -f "$SRC/$1" ]; then
    install -m 640 -o root -g cctv "$SRC/$1" "$ETC/$1"
    shred -u "$SRC/$1" 2>/dev/null || rm -f "$SRC/$1"
    ok "$1 dipindahkan ke $ETC dan dihapus dari kartu"
  elif [ -f "$ETC/$1" ]; then
    ok "$1 sudah ada di $ETC"
  else
    return 1
  fi
}
move_secret secret.yaml    || die "secret.yaml tidak ada. Salin dari PC penjembatan lama (lihat panduan langkah 2)."
move_secret cctv-secret.txt || die "cctv-secret.txt tidak ada. Salin dari PC penjembatan lama (lihat panduan langkah 2)."
if ! move_secret tunnel-token; then
  echo
  echo "    Token Cloudflare Tunnel belum ada. Ambil di Cloudflare Zero Trust:"
  echo "    Networks > Tunnels > tunnel CCTV > Edit > pilih Debian 64-bit,"
  echo "    salin teks panjang setelah 'install' (diawali 'eyJ')."
  read -rsp "    Tempel token di sini lalu Enter (tidak tampil di layar): " TOKEN; echo
  [ "${#TOKEN}" -gt 50 ] || die "token terlalu pendek, ulangi install.sh"
  ( umask 027; printf '%s' "$TOKEN" > "$ETC/tunnel-token" ); chgrp cctv "$ETC/tunnel-token"; unset TOKEN
  ok "token disimpan di $ETC/tunnel-token"
fi
sed -i 's/\r$//' "$ETC/secret.yaml" "$ETC/cctv-secret.txt" "$ETC/tunnel-token"
chown root:cctv "$ETC"/*; chmod 640 "$ETC"/*

say "6/6 Menyalakan layanan"
systemctl daemon-reload
systemctl enable --now cctv-go2rtc cctv-gateway cctv-tunnel >/dev/null 2>&1
systemctl restart cctv-go2rtc cctv-gateway cctv-tunnel
sleep 6
for u in cctv-go2rtc cctv-gateway cctv-tunnel; do
  if systemctl is-active --quiet "$u"; then ok "$u berjalan"; else warn "$u gagal: lihat 'journalctl -u $u -n 30'"; fi
done

echo
/usr/local/bin/cctv-cek || true
echo
echo "Selesai. Cek kapan saja dengan:  cctv-cek"
