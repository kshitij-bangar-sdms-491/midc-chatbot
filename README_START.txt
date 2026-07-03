============================================
   MIDC AI Assistant - Quick Start Guide
============================================

✅ TO START THE CHATBOT:
   ./start_midc.sh

   OR
   ./launch.sh

✅ TO STOP THE CHATBOT:
   ./stop_midc.sh

✅ TO CHECK STATUS:
   ps aux | grep -E "python3 app.py|npm start"

✅ TO SEE LOGS:
   tail -f nohup.out

============================================
   ACCESS THE CHATBOT
============================================
🌐 Frontend: http://localhost:3000
🔗 Backend:  http://localhost:5000

============================================
   TROUBLESHOOTING
============================================
If the chatbot doesn't start:
   1. Check .env file has GITHUB_TOKEN
   2. Run: source venv/bin/activate
   3. Run: pip install -r requirements.txt
   4. Run: python3 app.py

If the frontend doesn't load:
   1. cd frontend
   2. npm install
   3. npm start

============================================
