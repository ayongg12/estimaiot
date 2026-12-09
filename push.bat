@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo ============================================================
echo   Push EstimaIoT v2  -^>  github.com/ayongg12/estimaiot
echo ============================================================
echo.
where git >nul 2>nul
if errorlevel 1 (
  echo [X] Git belum terpasang. Install dari https://git-scm.com lalu jalankan lagi.
  pause
  exit /b 1
)
if exist .git rmdir /s /q .git
git init
git config user.email "ayongg12@users.noreply.github.com"
git config user.name "ayongg12"
git add -A
git commit -m "EstimaIoT v2: AI (Gemini) + harga realtime, Cloudflare Pages Functions + KV"
git branch -M main
git remote add origin https://github.com/ayongg12/estimaiot.git
echo.
echo Mengunggah (force push, mengganti isi repo dengan v2)...
echo Jika muncul jendela login GitHub, selesaikan di situ.
git push -f origin main
echo.
if errorlevel 1 (
  echo [X] Push gagal. Beri tahu Claude pesan error di atas.
) else (
  echo [OK] Berhasil! Repo sudah terisi v2. Lanjut setup Cloudflare Pages.
)
pause
