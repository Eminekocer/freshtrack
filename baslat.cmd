@echo off
chcp 65001 >nul
title FreshTrack
cd /d "%~dp0mobil"

where node >nul 2>nul
if errorlevel 1 goto node_yok

rem Hiç kurulmamışsa ya da proje güncellenip yeni paket geldiyse kurulur.
call npm ls --depth=0 >nul 2>nul
if not errorlevel 1 goto baslat
echo Paketler indiriliyor, birkaç dakika sürebilir.
call npm ci
if errorlevel 1 goto indirme_hatasi

:baslat
echo.
echo   Telefon ve bilgisayar aynı Wi-Fi ağında olsun.
echo.
echo   Android: Expo Go uygulamasını aç, "Scan QR code" ile aşağıdaki kareyi okut.
echo   iPhone:  Kamerayla aşağıdaki kareyi okut. İlk seferden önce Expo hesabı gerekir, README.md dosyasına bak.
echo.
node tools\start.cjs
goto son

:node_yok
echo Node.js bulunamadı. https://nodejs.org adresinden LTS sürümünü kur, sonra bu dosyayı yeniden aç.
goto son

:indirme_hatasi
echo Paketler indirilemedi. İnternet bağlantısını kontrol edip bu dosyayı yeniden aç.

:son
echo.
pause
