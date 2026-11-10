@echo off
chcp 65001 >nul
title Haxan Party - Migracao D1 Remoto (Cloudflare)

set "ROOT_DIR=%~dp0.."
set "BACKEND_DIR=%ROOT_DIR%\Haxan-Party-BackEnd"

set "DB_NAME=%~1"
if "%DB_NAME%"=="" set "DB_NAME=haxan-party"

set "SQL_FILE=%~2"
if "%SQL_FILE%"=="" set "SQL_FILE=d1_seed.sql"

cd /d "%BACKEND_DIR%"

echo ===================================================
echo  Executando SQL no Cloudflare D1 (REMOTO)
echo  Banco de dados: %DB_NAME%
echo  Arquivo: %SQL_FILE%
echo ===================================================
echo.

if not exist "%SQL_FILE%" (
    echo [ERRO] Arquivo %SQL_FILE% nao encontrado!
    pause
    exit /b 1
)

call npx wrangler d1 execute %DB_NAME% --remote --file=%SQL_FILE%
if errorlevel 1 goto error

echo.
echo ===================================================
echo  Execucao D1 (REMOTO) concluida com sucesso!
echo ===================================================
pause
exit /b 0

:error
echo.
echo [ERRO] Falha ao executar no D1 remoto.
pause
exit /b 1
