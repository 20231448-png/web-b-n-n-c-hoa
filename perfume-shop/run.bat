@echo off
setlocal
cd /d "%~dp0"
echo.
echo =========================================
echo   PERFUME HOUSE - Spring Boot + Groq AI
echo =========================================
echo.
where java >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Chua tim thay Java. Hay cai Java JDK 17 va them vao PATH.
  pause
  exit /b 1
)
where mvn >nul 2>nul
if errorlevel 1 (
  if exist "C:\tools\apache-maven-3.9.9\bin\mvn.cmd" set "PATH=%PATH%;C:\tools\apache-maven-3.9.9\bin"
)
where mvn >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Chua tim thay Maven. Hay cai Apache Maven 3.9+ va them thu muc bin vao PATH.
  pause
  exit /b 1
)
if "%GROQ_API_KEY%"=="" if exist "groq.key.txt" for /f "usebackq delims=" %%K in (`powershell -NoProfile -Command "$m=[regex]::Match((Get-Content -Raw 'groq.key.txt'),'gsk_[A-Za-z0-9]+'); $m.Value"`) do set "GROQ_API_KEY=%%K"
if "%GROQ_MODEL%"=="" if exist "groq.key.txt" for /f "usebackq delims=" %%M in (`powershell -NoProfile -Command "$m=[regex]::Match((Get-Content -Raw 'groq.key.txt'),'GROQ_MODEL\s*=\s*.?([A-Za-z0-9/._-]+)'); if($m.Success){$m.Groups[1].Value}"`) do set "GROQ_MODEL=%%M"
if "%GROQ_API_KEY%"=="" (
  echo [CANH BAO] Chua co GROQ_API_KEY. Chatbot se chay che do du phong.
  echo Hay dan API key vao file groq.key.txt cung thu muc voi run.bat
) else (
  echo [OK] Da nhan GROQ_API_KEY tu bien moi truong.
)
echo MySQL: localhost:3307/perfume_shop
echo Website: http://localhost:8080
echo.
mvn spring-boot:run
pause
