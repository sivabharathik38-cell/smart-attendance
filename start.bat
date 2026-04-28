@echo off
title Smart Attendance System
color 0A
echo ================================================
echo   Smart Attendance System - Complete Setup
echo ================================================
echo.

:: ── Step 1: MySQL Setup ──────────────────────────
echo [1/4] Setting up MySQL database...
mysql -u root -p -e "CREATE DATABASE IF NOT EXISTS smart_attendance; CREATE USER IF NOT EXISTS 'attendance_user'@'localhost' IDENTIFIED BY 'attendance_pass'; GRANT ALL PRIVILEGES ON smart_attendance.* TO 'attendance_user'@'localhost'; FLUSH PRIVILEGES;" 2>nul
if errorlevel 1 (
    echo  WARNING: Could not auto-create DB. Make sure MySQL is running.
    echo  Run manually: mysql -u root -p  then paste:
    echo    CREATE DATABASE IF NOT EXISTS smart_attendance;
    echo    CREATE USER IF NOT EXISTS 'attendance_user'@'localhost' IDENTIFIED BY 'attendance_pass';
    echo    GRANT ALL PRIVILEGES ON smart_attendance.* TO 'attendance_user'@'localhost';
    echo    FLUSH PRIVILEGES;
) else (
    echo  Database ready.
)
echo.

:: ── Step 2: Backend ──────────────────────────────
echo [2/4] Starting Backend (Spring Boot on port 8080)...
start "Smart Attendance - Backend" cmd /k "cd /d %~dp0backend && mvn spring-boot:run"
echo  Backend starting... waiting 25 seconds...
timeout /t 25 /nobreak >nul
echo  Backend should be ready now.
echo.

:: ── Step 3: Frontend ─────────────────────────────
echo [3/4] Starting Frontend (React on port 5173)...
if not exist "%~dp0frontend\node_modules" (
    echo  First run - installing npm packages (this takes 1-2 mins)...
    start "Smart Attendance - NPM Install" cmd /k "cd /d %~dp0frontend && npm install && npm run dev"
) else (
    start "Smart Attendance - Frontend" cmd /k "cd /d %~dp0frontend && npm run dev"
)
echo  Frontend starting...
timeout /t 8 /nobreak >nul
echo.

:: ── Step 4: Open Browser ─────────────────────────
echo [4/4] Opening browser...
start http://localhost:5173
echo.

echo ================================================
echo   ALL SERVICES STARTED
echo.
echo   Website  : http://localhost:5173
echo   Backend  : http://localhost:8080
echo   API Docs : http://localhost:8080/api/health
echo.
echo   LOGIN CREDENTIALS:
echo   Admin   : admin@attendance.edu  / Admin@123
echo   Staff   : staff1@attendance.edu / Staff@123
echo   Student : alice@attendance.edu  / Student@123
echo             bob@attendance.edu    / Student@123
echo             charlie@attendance.edu/ Student@123
echo.
echo   HOW FACE RECOGNITION WORKS:
echo   1. Login as Student
echo   2. Go to My Attendance
echo   3. Click "Start Camera"
echo   4. Face the camera - AI detects automatically
echo   5. Attendance marked after 3 seconds
echo.
echo   STAFF DASHBOARD (Live Mode):
echo   1. Login as Staff
echo   2. Go to Attendance
echo   3. Toggle "Live Mode" ON
echo   4. Watch real-time updates as students mark
echo.
echo   NOTE: Allow camera access in browser when prompted
echo ================================================
echo.
pause
