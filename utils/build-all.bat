@echo off
chcp 65001 >nul
title Haxan Party - Build Todos os Modulos

set "ROOT_DIR=%~dp0.."
pushd "%ROOT_DIR%"

echo ===================================================
echo  Compilando todos os projetos (Build)
echo ===================================================

echo.
echo [1/4] Compilando Haxan-Party-BackEnd (Typecheck)...
cd /d "%ROOT_DIR%\Haxan-Party-BackEnd"
call npm run typecheck
if errorlevel 1 goto error

echo.
echo [2/4] Compilando Haxan-Party-WEB...
cd /d "%ROOT_DIR%\Haxan-Party-WEB"
call npm run build
if errorlevel 1 goto error

echo.
echo [3/4] Compilando Haxan-Party-ADMIN...
cd /d "%ROOT_DIR%\Haxan-Party-ADMIN"
call npm run build
if errorlevel 1 goto error

echo.
echo [4/4] Compilando Haxan-Party-APP...
cd /d "%ROOT_DIR%\Haxan-Party-APP"
call npm run build
if errorlevel 1 goto error

echo.
echo ===================================================
echo  Build de todos os projetos finalizado com sucesso!
echo ===================================================
popd
pause
exit /b 0

:error
echo.
echo [ERRO] Ocorreu uma falha durante o processo de build.
popd
pause
exit /b 1

