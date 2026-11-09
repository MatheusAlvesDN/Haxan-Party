@echo off
chcp 65001 >nul
title Haxan Party - Migracao D1 Remoto (Cloudflare)

set "ROOT_DIR=%~dp0.."
set "BACKEND_DIR=%ROOT_DIR%\Haxan-Party-BackEnd"

set "DB_NAME=%~1"
if "%DB_NAME%"=="" set "DB_NAME=ito-db"

cd /d "%BACKEND_DIR%"

echo ===================================================
echo  Executando Migracao Completa D1 (REMOTO)
echo  Banco de dados: %DB_NAME%
echo  Arquivo: d1_full.sql
echo ===================================================
echo.

if not exist "d1_full.sql" (
    echo [ERRO] Arquivo d1_full.sql nao encontrado!
    pause
    exit /b 1
)

call npx wrangler d1 execute %DB_NAME% --remote --file=d1_full.sql
if errorlevel 1 goto error

echo.
echo ===================================================
echo  Migracao D1 (REMOTO) concluida com sucesso!
echo ===================================================
pause
exit /b 0

:error
echo.
echo [ERRO] Falha ao executar a migracao D1 remota.
pause
exit /b 1

