@echo off
title QG Pick'Up
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js est introuvable. Installe Node 24 LTS depuis https://nodejs.org puis relance ce fichier.
  pause
  exit /b 1
)
where claude >nul 2>nul
if errorlevel 1 echo Attention : Claude Code est introuvable. Le QG s'ouvre, mais les agents ne pourront pas repondre.
rem Cree le raccourci "QG Pickup" sur le bureau la premiere fois.
powershell -NoProfile -ExecutionPolicy Bypass -Command "$l=Join-Path ([Environment]::GetFolderPath('Desktop')) 'QG Pickup.lnk'; if(-not(Test-Path $l)){ $k=(New-Object -ComObject WScript.Shell).CreateShortcut($l); $k.TargetPath='%~dp0Ouvrir le QG.cmd'; $k.WorkingDirectory='%~dp0'; $k.Save(); Write-Host 'Raccourci QG Pickup cree sur le bureau.' }"
start "" cmd /c "timeout /t 2 >nul & start http://127.0.0.1:4317"
echo.
echo  QG Pick'Up : http://127.0.0.1:4317
echo  Laisse cette fenetre ouverte. La fermer arrete le QG.
echo.
rem Laisse plus de temps aux commandes longues des agents (tests, build).
set BASH_DEFAULT_TIMEOUT_MS=600000
set BASH_MAX_TIMEOUT_MS=600000
node server.js
pause
