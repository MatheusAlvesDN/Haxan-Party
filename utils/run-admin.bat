@echo off
chcp 65001 >nul
title Haxan Party - ADMIN

set "ROOT_DIR=%~dp0.."
cd /d "%ROOT_DIR%\Haxan-Party-ADMIN"
echo Iniciando Haxan-Party-ADMIN (porta 9997)...
npm run dev
