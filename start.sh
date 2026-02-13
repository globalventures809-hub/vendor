#!/bin/bash

echo "Starting Globex Backend Server..."

# Check if .env exists
if [ ! -f .env ]; then
    echo "Warning: .env file not found. Please create one with required environment variables."
fi

# Check if node_modules exists
if [ ! -d node_modules ]; then
    echo "Installing dependencies..."
    npm install
fi

# Start the server
echo "Starting server on port ${PORT:-5000}..."
npm start
