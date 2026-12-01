@echo off
title Publicar cambios en internet
cd /d "%~dp0"
echo Cambios pendientes:
git status --short
echo.
set /p MSG=Describe el cambio (Enter para "cambios"): 
if "%MSG%"=="" set MSG=cambios
git add -A
git commit -m "%MSG%"
git push
echo.
echo Listo. Vercel publica la nueva version en 1 o 2 minutos:
echo https://rifas-colombia-rose.vercel.app
pause
