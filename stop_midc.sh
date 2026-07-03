#!/bin/bash

echo "🛑 Stopping MIDC AI Assistant..."

# Kill backend processes
pkill -f "python3 app.py" 2>/dev/null

# Kill frontend processes
pkill -f "npm start" 2>/dev/null
pkill -f "react-scripts start" 2>/dev/null

# Kill processes on ports 5000 and 3000
fuser -k 5000/tcp 2>/dev/null
fuser -k 3000/tcp 2>/dev/null

echo "✅ MIDC AI Assistant stopped!"
