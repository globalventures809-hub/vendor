@echo off
echo Starting Globex Backend Server...

REM Check if .env exists
if not exist .env (
    echo Warning: .env file not found. Please create one with required environment variables.
)

REM Check if node_modules exists
if not exist node_modules (
    echo Installing dependencies...
    call npm install
)

REM Start the server
echo Starting server on port %PORT%...
call npm start
