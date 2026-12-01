@echo off
title Pagina Inistare Sorteos (solo en este PC)
cd /d "%~dp0"
if not exist node_modules (
  echo Instalando la pagina por primera vez. Espera unos minutos...
  call npm install
)
echo.
echo  La pagina se abre en http://localhost:3000  (solo en este computador)
echo  La pagina publica para todos es: https://rifas-colombia-rose.vercel.app
echo  Para detenerla cierra esta ventana.
echo.
start "" http://localhost:3000
call npm run dev
pause
