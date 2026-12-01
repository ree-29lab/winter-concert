@echo off
chcp 65001 >nul
cd /d "%~dp0"
title Wonka's Winter Factory Concert - local server

echo Starting the concert site on this computer...
echo.

where node >nul 2>nul
if %errorlevel%==0 goto usenode

where py >nul 2>nul
if %errorlevel%==0 goto usepy

where python >nul 2>nul
if %errorlevel%==0 goto usepython

echo Neither Node.js nor Python was found on this computer.
echo Opening the site directly instead - everything still works.
echo.
start "" index.html
pause
exit /b 0

:usenode
node server.cjs
goto done

:usepy
py server.py
goto done

:usepython
python server.py

:done
pause
