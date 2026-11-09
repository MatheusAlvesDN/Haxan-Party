@echo off
chcp 65001 >nul
title Haxan Party - APP
set "ROOT_DIR=%~dp0.."
cd /d "%ROOT_DIR%\Haxan-Party-APP"
echo 🚀 Iniciando Haxan-Party-APP (Dev Server)...
npm run dev

