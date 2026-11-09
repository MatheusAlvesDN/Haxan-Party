@echo off
chcp 65001 >nul
title Haxan Party - WEB
set "ROOT_DIR=%~dp0.."
cd /d "%ROOT_DIR%\Haxan-Party-WEB"
echo 🚀 Iniciando Haxan-Party-WEB...
npm run dev

