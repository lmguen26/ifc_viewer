@echo off
setlocal
cd /d "%~dp0"
where py >nul 2>&1
if not errorlevel 1 (
  set "PY=py -3"
) else (
  where python >nul 2>&1
  if errorlevel 1 (
    echo Python 3 est requis. Installez-le depuis python.org.
    pause
    exit /b 1
  )
  set "PY=python"
)
echo IFC Viewer v0.3.0 - http://127.0.0.1:8080
echo Laissez cette fenetre ouverte. Ctrl+C pour arreter.
echo Ouvrez cette adresse dans Edge ou Chrome.
%PY% -m http.server 8080 --bind 127.0.0.1
pause
