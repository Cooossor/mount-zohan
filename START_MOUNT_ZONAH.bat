@echo off
chcp 65001 >nul
title Mount Zonah Medical Center - Vue local server
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo [ОШИБКА] Node.js не найден.
  echo Установите Node.js LTS, затем запустите этот файл снова.
  echo.
  pause
  exit /b 1
)

where npm >nul 2>nul
if errorlevel 1 (
  echo.
  echo [ОШИБКА] npm не найден.
  echo Переустановите Node.js с добавлением в PATH.
  echo.
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo.
  echo Первый запуск: устанавливаю зависимости...
  call npm install
  if errorlevel 1 (
    echo.
    echo Не удалось установить зависимости.
    pause
    exit /b 1
  )
)

if not exist "node_modules\ws" (
  echo.
  echo Обновляю зависимости для realtime-канала...
  call npm install
  if errorlevel 1 (
    echo.
    echo Не удалось установить WebSocket-зависимость для realtime-сервера.
    pause
    exit /b 1
  )
)

echo.
echo Запускаю Mount Zonah Medical Center...
echo Сервер API и realtime-канал будут запущены на порту 8787; Vite проксирует /api и /realtime.
echo Браузер откроется автоматически через несколько секунд.
echo Не закрывайте это окно, пока пользуетесь сайтом.
echo.

start "Mount Zonah Realtime Channel" /min cmd /c "npm run emergency-server"
start "" cmd /c "timeout /t 3 /nobreak >nul & start http://localhost:5173/"
call npm run dev
pause
