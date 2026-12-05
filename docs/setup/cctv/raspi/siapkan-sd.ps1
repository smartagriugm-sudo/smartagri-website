# Menyalin paket penjembatan CCTV ke kartu microSD Raspberry Pi yang baru ditulis
# Raspberry Pi Imager (partisi "bootfs"). Jalankan di PC penjembatan lama, dari root repo:
#
#   powershell -ExecutionPolicy Bypass -File docs\setup\cctv\raspi\siapkan-sd.ps1
#
# Ikut tersalin: program dan pengaturan dari repo, plus file rahasia dari folder
# penjembatan lama (secret.yaml, cctv-secret.txt) dan token Cloudflare Tunnel bila
# terbaca. Isi file rahasia tidak pernah ditampilkan. install.sh di Pi memindahkannya
# ke /etc/cctv-bridge lalu menghapusnya dari kartu.

param(
  [string]$Drive,       # huruf drive kartu, mis. "E:". Kosongkan untuk mencari "bootfs" otomatis.
  [string]$BridgeDir    # folder penjembatan lama. Kosongkan untuk mencari otomatis.
)
$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$cctv = Split-Path -Parent $here

if (-not $Drive) {
  $vol = Get-Volume | Where-Object { $_.FileSystemLabel -eq 'bootfs' } | Select-Object -First 1
  if (-not $vol) { throw "Kartu dengan partisi 'bootfs' tidak ditemukan. Colokkan kartu yang sudah ditulis Raspberry Pi Imager, atau isi -Drive E:" }
  # Windows kadang tidak memberi huruf drive; alamat volume (\\?\Volume{...}) tetap bisa ditulis.
  $Drive = if ($vol.DriveLetter) { "$($vol.DriveLetter):" } else { $vol.Path.TrimEnd('\') }
}
$Drive = $Drive.TrimEnd('\')
if (-not [IO.File]::Exists("$Drive\config.txt")) { throw "$Drive bukan partisi boot Raspberry Pi (config.txt tidak ada)." }

if (-not $BridgeDir) {
  $BridgeDir = @("$env:USERPROFILE\cctv-bridge", 'C:\cctv-bridge') | Where-Object { Test-Path "$_\secret.yaml" } | Select-Object -First 1
}
$dest = "$Drive\cctv-bridge"
[void][IO.Directory]::CreateDirectory($dest)
Write-Host "Menyalin ke $dest" -ForegroundColor Cyan

# File teks untuk Linux: baris harus LF, bukan CRLF.
function Copy-Lf($from, $name) {
  $text = [IO.File]::ReadAllText($from) -replace "`r`n", "`n"
  [IO.File]::WriteAllText("$dest\$name", $text, (New-Object Text.UTF8Encoding $false))
  Write-Host "  OK  $name"
}
foreach ($f in 'install.sh', 'cctv-cek', 'cctv-kamera', 'cctv-go2rtc.service', 'cctv-gateway.service', 'cctv-tunnel.service', 'cctv-deteksi.service', 'deteksi.py') { Copy-Lf "$here\$f" $f }
foreach ($f in 'go2rtc.yaml', 'cctv-gateway.mjs') { Copy-Lf "$cctv\$f" $f }

$missing = @()
if ($BridgeDir) {
  foreach ($f in 'secret.yaml', 'cctv-secret.txt') {
    if (Test-Path "$BridgeDir\$f") { Copy-Lf "$BridgeDir\$f" $f } else { $missing += $f }
  }
} else { $missing += 'secret.yaml', 'cctv-secret.txt' }

$token = 'C:\ProgramData\cloudflared\token'
try {
  Copy-Lf $token 'tunnel-token'
} catch {
  Write-Host "  --  tunnel-token tidak terbaca dari $token (butuh PowerShell Administrator)." -ForegroundColor Yellow
  Write-Host "      Tidak apa-apa: install.sh akan meminta token saat dijalankan di Pi." -ForegroundColor Yellow
}

if ($missing.Count) {
  Write-Host "`nBelum ada: $($missing -join ', '). Isi -BridgeDir dengan folder penjembatan lama." -ForegroundColor Red
  exit 1
}
Write-Host "`nSelesai. Keluarkan kartu dengan aman (Eject), pasang di Raspberry Pi, lalu lanjut ke langkah 3 panduan." -ForegroundColor Green
