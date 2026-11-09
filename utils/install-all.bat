@echo off
chcp 65001 >nul
title Haxan Party - Instalar Dependencias

set "ROOT_DIR=%~dp0.."
pushd "%ROOT_DIR%"

echo ===================================================
echo  Instalando dependencias de todos os modulos
echo ===================================================

echo.
echo [1/3] Instalando Haxan-Party-BackEnd...
cd /d "%ROOT_DIR%\Haxan-Party-BackEnd"
call npm install
if errorlevel 1 goto error

echo.
echo [2/3] Instalando Haxan-Party-WEB...
cd /d "%ROOT_DIR%\Haxan-Party-WEB"
call npm install
if errorlevel 1 goto error

echo.
echo [3/3] Instalando Haxan-Party-APP...
cd /d "%ROOT_DIR%\Haxan-Party-APP"
call npm install
if errorlevel 1 goto error

echo.
echo ===================================================
echo  Todas as dependencias foram instaladas com sucesso!
echo ===================================================
popd
pause
exit /b 0

:error
echo.
echo [ERRO] Ocorreu uma falha durante a instalacao das dependencias.
popd
pause
exit /b 1

