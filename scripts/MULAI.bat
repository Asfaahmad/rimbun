@echo off
cd /d "%~dp0.."
if not exist .venv\Scripts\python.exe python -m venv .venv
if errorlevel 1 goto end
set "PY=.venv\Scripts\python.exe"
"%PY%" -c "import torch" || "%PY%" -m pip install torch==2.8.0 --index-url https://download.pytorch.org/whl/cpu
if errorlevel 1 goto end
"%PY%" -m pip install -r requirements.txt
if errorlevel 1 goto end
"%PY%" server.py --live --open
:end
pause
