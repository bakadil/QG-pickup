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
rem Cree (ou met a jour) le raccourci "QG Pickup" sur le bureau, avec l'icone du logo.
powershell -NoProfile -ExecutionPolicy Bypass -Command "$l=Join-Path ([Environment]::GetFolderPath('Desktop')) 'QG Pickup.lnk'; $n=-not(Test-Path $l); $k=(New-Object -ComObject WScript.Shell).CreateShortcut($l); $k.TargetPath='%~dp0Ouvrir le QG.cmd'; $k.WorkingDirectory='%~dp0'; $k.IconLocation='%~dp0public\qg.ico,0'; $k.Save(); if($n){ Write-Host 'Raccourci QG Pickup cree sur le bureau.' }"
rem Ouvre le navigateur seulement quand le serveur repond (le demarrage peut prendre plus de 10 secondes).
start "" /min powershell -NoProfile -WindowStyle Hidden -Command "for($i=0;$i -lt 120;$i++){ try { (New-Object Net.Sockets.TcpClient('127.0.0.1',4317)).Close(); break } catch { Start-Sleep 1 } }; Start-Process 'http://127.0.0.1:4317'"
echo.
echo  QG Pick'Up : http://127.0.0.1:4317
echo  Laisse cette fenetre ouverte. La fermer arrete le QG.
echo.
rem Laisse plus de temps aux commandes longues des agents (tests, build).
set BASH_DEFAULT_TIMEOUT_MS=600000
set BASH_MAX_TIMEOUT_MS=600000
node server.js
pause
