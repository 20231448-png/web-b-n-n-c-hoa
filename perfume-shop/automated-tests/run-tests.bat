@echo off
setlocal
cd /d "%~dp0"
echo =================================================
echo   PERFUME HOUSE - Automated Test Suite (116 TC)
echo =================================================
echo Dam bao MySQL (port 3307) va Spring Boot (port 8080) dang chay!
echo.
node run-all.mjs
echo.
echo Mo bao cao tai: test-reports\report.html
pause
