@echo off
rem Liga o Postgres 17 da Lida (porta 5434). Deixe esta janela aberta; feche para desligar.
cd /d "%~dp0"
if not exist node_modules ( echo Instalando dependencias pela primeira vez... & call npm install )
if not exist .env ( copy .env.example .env >nul )
call npm run db
pause
