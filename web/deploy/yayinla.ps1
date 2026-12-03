# YonetPro (apartman) - sunucuya yayinla (https://aiotechs.cloud/apartman/)
#
#   .\deploy\yayinla.ps1
#
# Statik site: npm run build -> dist/ arsivlenir -> scp -> public_html/apartman.
# Sunucuya ~/.ssh/config icindeki "genctek" kaydiyla (anahtar) baglanilir.
# Eski surum public_html/apartman.onceki klasorune yedeklenir (geri almak icin).
# Dosya bilerek yalnizca ASCII: PowerShell 5.1 BOM'suz UTF-8'i bozuk okuyor.

$ErrorActionPreference = "Stop"
$proje = Split-Path -Parent $PSScriptRoot
Set-Location $proje

Write-Host "==> [1/3] Derleniyor" -ForegroundColor Cyan
npm run build
if ($LASTEXITCODE -ne 0) { Write-Host "!!! Derleme basarisiz." -ForegroundColor Red; exit 1 }

Write-Host "==> [2/3] Arsiv hazirlaniyor" -ForegroundColor Cyan
$arsiv = Join-Path $env:TEMP "apartman-dist.tar.gz"
if (Test-Path $arsiv) { Remove-Item $arsiv }
tar -czf $arsiv -C dist .
if ($LASTEXITCODE -ne 0) { Write-Host "!!! Arsiv olusturulamadi." -ForegroundColor Red; exit 1 }

Write-Host "==> [3/3] Sunucuya gonderiliyor" -ForegroundColor Cyan
scp $arsiv genctek:/tmp/apartman-dist.tar.gz
if ($LASTEXITCODE -ne 0) { Write-Host "!!! Gonderim basarisiz." -ForegroundColor Red; exit 1 }
$uzak = 'set -e; D=/home/admin/domains/aiotechs.cloud/public_html; ' +
        'rm -rf $D/apartman.yeni; mkdir $D/apartman.yeni; tar -xzf /tmp/apartman-dist.tar.gz -C $D/apartman.yeni; ' +
        'chown -R admin:admin $D/apartman.yeni; find $D/apartman.yeni -type d -exec chmod 755 {} +; find $D/apartman.yeni -type f -exec chmod 644 {} +; ' +
        'rm -rf $D/apartman.onceki; if [ -d $D/apartman ]; then mv $D/apartman $D/apartman.onceki; fi; mv $D/apartman.yeni $D/apartman; rm -f /tmp/apartman-dist.tar.gz'
ssh genctek $uzak
if ($LASTEXITCODE -ne 0) { Write-Host "!!! Kurulum basarisiz." -ForegroundColor Red; exit 1 }
Remove-Item $arsiv

Write-Host ""
Write-Host "==> Tamamlandi: https://aiotechs.cloud/apartman/" -ForegroundColor Green
