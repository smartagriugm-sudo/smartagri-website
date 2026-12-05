# Memperbarui penjembatan CCTV di Raspberry Pi yang sudah terpasang, langsung dari PC
# ini lewat jaringan (tanpa mencabut microSD). Jalankan dari root repo:
#
#   powershell -ExecutionPolicy Bypass -File docs\setup\cctv\raspi\kirim-ke-pi.ps1
#
# Mengirim program dan pengaturan terbaru dari repo ke ~/cctv-bridge-update di Pi, lalu
# menjalankan install.sh di sana. File rahasia tidak dikirim: yang sudah ada di
# /etc/cctv-bridge tetap dipakai. Password Pi diminta dua kali (kirim, lalu jalankan).

param(
  [string]$Pi = 'smartagri@cctv-bridge.local'
)
$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$cctv = Split-Path -Parent $here
$tmp = Join-Path $env:TEMP 'cctv-bridge-update'
if (Test-Path $tmp) { Remove-Item -Recurse -Force $tmp }
[void][IO.Directory]::CreateDirectory($tmp)

# File untuk Linux: baris harus LF.
function Copy-Lf($from, $name) {
  $text = [IO.File]::ReadAllText($from) -replace "`r`n", "`n"
  [IO.File]::WriteAllText("$tmp\$name", $text, (New-Object Text.UTF8Encoding $false))
}
foreach ($f in 'install.sh', 'cctv-cek', 'cctv-kamera', 'cctv-go2rtc.service', 'cctv-gateway.service', 'cctv-tunnel.service', 'cctv-deteksi.service', 'deteksi.py') { Copy-Lf "$here\$f" $f }
foreach ($f in 'go2rtc.yaml', 'cctv-gateway.mjs') { Copy-Lf "$cctv\$f" $f }

Write-Host "Mengirim ke $Pi (masukkan password Pi)..." -ForegroundColor Cyan
scp -r -q $tmp "${Pi}:~/"
if ($LASTEXITCODE) { throw "Gagal mengirim. Cek Pi menyala dan alamat $Pi benar." }
Remove-Item -Recurse -Force $tmp

Write-Host "Menjalankan install.sh di Pi (masukkan password Pi lagi bila diminta)..." -ForegroundColor Cyan
ssh -t $Pi 'sudo bash ~/cctv-bridge-update/install.sh && rm -rf ~/cctv-bridge-update'
