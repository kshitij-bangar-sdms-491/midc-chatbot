#!/bin/bash

# ============================================
# MIDC AI Assistant - Startup Script
# ============================================

echo "🚀 Starting MIDC AI Assistant..."
echo "========================================"

# Get the project directory
PROJECT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$PROJECT_DIR"

# Check if virtual environment exists
if [ ! -d "venv" ]; then
    echo "❌ Virtual environment not found. Please run: python3 -m venv venv"
    exit 1
fi

# Activate virtual environment
echo "📦 Activating virtual environment..."
source venv/bin/activate

# Check if .env file exists
if [ ! -f ".env" ]; then
    echo "⚠️  .env file not found!"
    echo "📝 Creating from .env.example..."
    cp .env.example .env
    echo "⚠️  Please update .env with your GitHub token!"
    echo "   Open: nano .env"
    echo "   Add: GITHUB_TOKEN=your_github_token"
    echo ""
    read -p "Press Enter after updating .env file..."
fi

# Install dependencies if needed
echo "📦 Checking dependencies..."
pip install -r requirements.txt --quiet

# Start the backend server
echo "🔄 Starting Flask backend on port 5000..."
python3 app.py &

# Store the process ID
BACKEND_PID=$!
echo "✅ Backend started (PID: $BACKEND_PID)"

# Wait a moment for backend to start
sleep 3

# Start the frontend
echo "🔄 Starting React frontend on port 3000..."
cd frontend

# Check if node_modules exists
if [ ! -d "node_modules" ]; then
    echo "📦 Installing frontend dependencies..."
    npm install
fi

# Start frontend
npm start &

# Store frontend PID
FRONTEND_PID=$!
echo "✅ Frontend started (PID: $FRONTEND_PID)"

echo ""
echo "========================================"
echo "✅ MIDC AI Assistant is running!"
echo "========================================"
echo "🌐 Frontend: http://localhost:3000"
echo "🔗 Backend API: http://localhost:5000"
echo "========================================"
echo ""
echo "📝 To stop the servers, press Ctrl+C"

# Keep the script running
wait
