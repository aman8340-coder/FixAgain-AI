@echo off
cd /d "%~dp0"
py -3 -c "import sqlite3" >nul 2>&1
if %errorlevel%==0 (
  py -3 run.py
  goto done
)
python -c "import sqlite3" >nul 2>&1
if %errorlevel%==0 (
  python run.py
  goto done
)
echo Python 3.10 or newer is needed for the database version.
echo Opening the separate offline practice demo.
start "" "%~dp0Quick-Demo.html"
:done
pause
