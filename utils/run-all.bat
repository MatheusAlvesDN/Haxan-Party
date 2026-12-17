@echo off
chcp 65001 >nul
title Haxan Party - Iniciar Todos os Servicos

set "ROOT_DIR=%~dp0.."

echo ===================================================
echo  Iniciando todos os servicos do Häxan Party
echo ===================================================
echo.
echo Abrindo janelas dedicadas para cada servico:
echo  1. Haxan-Party-BackEnd (porta 9999)
echo  2. Haxan-Party-WEB (porta 9998)
echo  3. Haxan-Party-ADMIN (porta 9997)
echo  4. Haxan-Party-APP (porta 5174)
echo.

start "Häxan Party - BackEnd" cmd /k "cd /d "%ROOT_DIR%\Haxan-Party-BackEnd" && npm run dev"
timeout /t 2 /nobreak >nul

start "Häxan Party - WEB" cmd /k "cd /d "%ROOT_DIR%\Haxan-Party-WEB" && npm run dev"
timeout /t 1 /nobreak >nul

start "Häxan Party - ADMIN" cmd /k "cd /d "%ROOT_DIR%\Haxan-Party-ADMIN" && npm run dev"
timeout /t 1 /nobreak >nul

start "Häxan Party - APP" cmd /k "cd /d "%ROOT_DIR%\Haxan-Party-APP" && npm run dev"

echo Todos os servicos foram iniciados em janelas separadas.

