@echo off
chcp 65001 >nul
title Haxan Party - Iniciar FrontEnd e BackEnd

set "ROOT_DIR=%~dp0.."

echo ===================================================
echo  Iniciando FrontEnd e BackEnd do Häxan Party
echo ===================================================
echo.
echo Abrindo janelas dedicadas para cada servico:
echo  1. Haxan-Party-BackEnd (porta 9999)
echo  2. Haxan-Party-WEB (porta 9998)
echo.

start "Häxan Party - BackEnd" cmd /k "cd /d "%ROOT_DIR%\Haxan-Party-BackEnd" && npm run dev"
timeout /t 2 /nobreak >nul

start "Häxan Party - WEB" cmd /k "cd /d "%ROOT_DIR%\Haxan-Party-WEB" && npm run dev"

echo Ambos os servicos foram iniciados em janelas separadas.

