@echo off
setlocal
set "ROOT=%~dp0"

if not exist "%ROOT%backend\.venv\Scripts\python.exe" (
    echo Backend Python environment is missing.
    echo Follow the one-time setup instructions in README.md, then run this launcher again.
    pause
    exit /b 1
)

if not exist "%ROOT%frontend\node_modules" (
    echo Frontend dependencies are missing.
    echo Run npm install in the frontend folder, then run this launcher again.
    pause
    exit /b 1
)

start "LifeLink Backend" /D "%ROOT%backend" cmd /k ".venv\Scripts\python.exe app.py"
start "LifeLink Frontend" /D "%ROOT%frontend" cmd /k "npm run dev"

timeout /t 3 /nobreak >nul
start "" "http://localhost:5173"
