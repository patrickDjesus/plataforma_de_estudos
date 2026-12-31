@echo off
chcp 65001 >nul
title Instalar Trampo
set "DEST=%LOCALAPPDATA%\Trampo"
if not exist "%DEST%" mkdir "%DEST%"
rem versao antiga (Expediente): tira o atalho e a pasta do programa; o progresso fica salvo a parte
del /q "%USERPROFILE%\Desktop\Expediente.lnk" >nul 2>&1
for /f "usebackq delims=" %%D in (`powershell -NoProfile -Command "[Environment]::GetFolderPath('Desktop')"`) do del /q "%%D\Expediente.lnk" >nul 2>&1
if exist "%LOCALAPPDATA%\Expediente\Expediente.exe" rmdir /s /q "%LOCALAPPDATA%\Expediente"
copy /y "%~dp0Jogar.ps1" "%DEST%\Jogar.ps1" >nul || goto erro
echo Baixando o Trampo (na primeira vez demora um pouco)...
powershell -NoProfile -ExecutionPolicy Bypass -File "%DEST%\Jogar.ps1" || goto erro
echo.
echo Pronto! Use o atalho "Trampo" da area de trabalho.
echo Ele confere sozinho se tem versao nova toda vez que abre.
timeout /t 6 >nul
exit /b 0
:erro
echo Algo deu errado. Extraia o zip inteiro antes de rodar.
pause
exit /b 1
