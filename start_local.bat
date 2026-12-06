@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo Raid to Nowhere - локальный запуск
python -m http.server 8000
pause
