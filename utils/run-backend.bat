@echo off
chcp 65001 >nul
title Haxan Party - BackEnd
set "ROOT_DIR=%~dp0.."
cd /d "%ROOT_DIR%\Haxan-Party-BackEnd"
echo 🚀 Iniciando Haxan-Party-BackEnd...
npm run dev

