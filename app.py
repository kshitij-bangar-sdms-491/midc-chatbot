import os
import time
import re
import base64
import io
from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS
import fitz
from dotenv import load_dotenv
from openai import OpenAI
from datetime import datetime
from pymongo import MongoClient
import traceback

# Try to import gTTS
try:
    from gtts import gTTS
    VOICE_AVAILABLE = True
    print("✅ Voice TTS available")
except ImportError:
    VOICE_AVAILABLE = False
    print("⚠️ Voice TTS not available - run: pip install gTTS")

load_dotenv()
app = Flask(__name__, static_folder='frontend/build', static_url_path='/')
CORS(app)

# --- GitHub Models ---
GITHUB_TOKEN = os.environ.get("GITHUB_TOKEN")
if not GITHUB_TOKEN:
    print("❌ GITHUB_TOKEN not found")
    exit(1)

client = OpenAI(
    base_url="https://models.inference.ai.azure.com",
    api_key=GITHUB_TOKEN,
    timeout=60.0,
    max_retries=2
)

# --- MongoDB ---
MONGODB_URI = os.environ.get("MONGODB_URI")
USE_MONGODB = False
documents_collection = None
feedback_collection = None

if MONGODB_URI:
    try:
        mongo_client = MongoClient(MONGODB_URI, serverSelectionTimeoutMS=5000)
        mongo_client.admin.command('ping')
        db = mongo_client['midc_chatbot']
        documents_collection = db['documents']
        feedback_collection = db['feedback']
        USE_MONGODB = True
        print("✅ MongoDB Connected")
    except Exception as e:
        print(f"⚠️ MongoDB: {e}")

uploaded_documents = {}
MODEL = "gpt-4o"

SYSTEM_PROMPT = (
    "You are an expert assistant for MIDC. Help users with questions about:\n"
    "- Land allotment and plot allocation\n"
    "- MIDC rules, regulations, and compliance\n"
    "- Subsidies, incentives, and benefits\n"
    "- Industrial area information and zones\n"
    "- Approval processes and permits\n"
    "- Industrial policies in Maharashtra\n\n"
    "Provide clear, detailed, and helpful answers. Use the context from uploaded documents when available.\n"
    "If a question is not related to MIDC, politely say: 'I specialize in MIDC-related queries.'\n"
    "Respond in the language the user asked in (English, Hindi, or Marathi)."
)

def process_pdf(file_bytes):
    try:
        doc = fitz.open(stream=file_bytes, filetype="pdf")
        text = ""
        for page in doc:
            text += page.get_text()
        doc.close()
        text = text.strip()
        return text if text else "No readable text found in PDF."
    except Exception as e:
        return f"Error reading PDF: {str(e)}"

def text_to_speech(text, language='en'):
    """Convert text to speech using gTTS."""
    if not VOICE_AVAILABLE:
        return None
    
    try:
        lang_map = {
            'en': 'en',
            'hi': 'hi',
            'mr': 'mr'
        }
        tts_lang = lang_map.get(language, 'en')
        
        text_to_speak = text[:500] if len(text) > 500 else text
        
        tts = gTTS(text=text_to_speak, lang=tts_lang, slow=False)
        audio_buffer = io.BytesIO()
        tts.write_to_fp(audio_buffer)
        audio_buffer.seek(0)
        
        audio_base64 = base64.b64encode(audio_buffer.read()).decode('utf-8')
        return audio_base64
    except Exception as e:
        print(f"⚠️ TTS error: {e}")
        return None

def get_chat_response(messages):
    try:
        response = client.chat.completions.create(
            model=MODEL,
            messages=messages,
            temperature=0.7,
            max_tokens=1500
        )
        return response.choices[0].message.content
    except Exception as e:
        return f"⚠️ Error: {str(e)}"

def detect_language(text):
    devanagari = re.compile(r'[\u0900-\u097F]')
    if devanagari.search(text):
        return 'hi'
    return 'en'

# --- Routes ---
@app.route('/', defaults={'path': ''})
@app.route('/<path:path>')
def serve(path):
    if path and os.path.exists(os.path.join(app.static_folder, path)):
        return send_from_directory(app.static_folder, path)
    return send_from_directory(app.static_folder, 'index.html')

@app.route('/chat', methods=['POST'])
def chat():
    try:
        data = request.json
        user_message = data.get('message', '')
        language = data.get('language', 'en')
        
        if not user_message:
            return jsonify({"error": "Message required"}), 400

        print(f"📩 Received: {user_message[:100]}...")
        print(f"🌐 Language: {language}")

        # Get document context
        all_docs = {}
        if USE_MONGODB and documents_collection is not None:
            try:
                docs = list(documents_collection.find(
                    {}, 
                    {"filename": 1, "content": 1, "uploaded_at": 1}
                ).sort("uploaded_at", -1).limit(1))
                for doc in docs:
                    all_docs[doc["filename"]] = doc["content"]
                    print(f"📚 Using document: {doc['filename']}")
            except Exception as e:
                print(f"⚠️ MongoDB read error: {e}")
                if uploaded_documents:
                    latest = list(uploaded_documents.items())[-1]
                    all_docs = {latest[0]: latest[1]}
                    print(f"📚 Using in-memory: {latest[0]}")
        else:
            if uploaded_documents:
                latest = list(uploaded_documents.items())[-1]
                all_docs = {latest[0]: latest[1]}
                print(f"📚 Using in-memory: {latest[0]}")

        context = None
        if all_docs:
            doc_texts = []
            for filename, content in all_docs.items():
                doc_texts.append(f"Document: {filename}\n{content[:4000]}")
            context = "\n\n".join(doc_texts)

        messages = [{"role": "system", "content": SYSTEM_PROMPT}]
        
        if context:
            messages.append({
                "role": "system",
                "content": f"IMPORTANT: Use the following document content to answer the user's question.\n\n{context}\n\nAnswer based ONLY on this document. If the answer is not in the document, say so clearly."
            })
        
        messages.append({"role": "user", "content": user_message})

        reply = get_chat_response(messages)

        # Generate audio
        audio_base64 = None
        if VOICE_AVAILABLE:
            try:
                voice_lang = language if language in ['en', 'hi', 'mr'] else 'en'
                audio_base64 = text_to_speech(reply, voice_lang)
                if audio_base64:
                    print(f"🎤 Audio generated")
            except Exception as e:
                print(f"⚠️ Audio error: {e}")

        return jsonify({
            "response": reply,
            "audio": audio_base64
        })
    except Exception as e:
        print(f"❌ Chat error: {e}")
        traceback.print_exc()
        return jsonify({"error": str(e)}), 500

@app.route('/upload_pdf', methods=['POST'])
def upload_pdf():
    try:
        if 'pdf' not in request.files:
            return jsonify({"error": "No PDF uploaded"}), 400
        
        file = request.files['pdf']
        if file.filename == '':
            return jsonify({"error": "No file selected"}), 400
        
        if not file.filename.lower().endswith('.pdf'):
            return jsonify({"error": "Please upload a PDF"}), 400
        
        filename = file.filename
        file_bytes = file.read()
        
        if not file_bytes:
            return jsonify({"error": "Empty file"}), 400
        
        pdf_text = process_pdf(file_bytes)
        
        if "Error" in pdf_text or not pdf_text or len(pdf_text.strip()) < 10:
            return jsonify({"error": f"Could not read PDF: {pdf_text}"}), 400
        
        if USE_MONGODB and documents_collection is not None:
            try:
                documents_collection.delete_many({})
                documents_collection.insert_one({
                    "filename": filename,
                    "content": pdf_text,
                    "uploaded_at": datetime.now()
                })
                print(f"📄 Stored in MongoDB: {filename}")
            except Exception as e:
                print(f"⚠️ MongoDB storage error: {e}")
                uploaded_documents.clear()
                uploaded_documents[filename] = pdf_text
        else:
            uploaded_documents.clear()
            uploaded_documents[filename] = pdf_text
            print(f"📄 Stored in-memory: {filename}")
        
        return jsonify({
            "status": "success",
            "message": f"✅ '{filename}' uploaded successfully!",
            "characters": len(pdf_text)
        })
    except Exception as e:
        print(f"❌ Upload error: {e}")
        traceback.print_exc()
        return jsonify({"error": str(e)}), 500

@app.route('/feedback', methods=['POST'])
def submit_feedback():
    try:
        data = request.json
        feedback = data.get('feedback', '')
        rating = data.get('rating', 0)
        message_id = data.get('message_id', '')
        
        feedback_data = {
            "message_id": message_id,
            "feedback": feedback,
            "rating": rating,
            "timestamp": datetime.now()
        }
        
        if USE_MONGODB and feedback_collection is not None:
            feedback_collection.insert_one(feedback_data)
        else:
            print(f"📝 Feedback: {feedback_data}")
        
        return jsonify({
            "status": "success",
            "message": "Thank you for your feedback!"
        })
    except Exception as e:
        print(f"❌ Feedback error: {e}")
        return jsonify({"error": str(e)}), 500

@app.route('/documents', methods=['GET'])
def list_documents():
    try:
        if USE_MONGODB and documents_collection is not None:
            docs = list(documents_collection.find({}, {"filename": 1, "uploaded_at": 1}))
            return jsonify({"documents": docs, "count": len(docs)})
        else:
            docs = [{"filename": name} for name in uploaded_documents.keys()]
            return jsonify({"documents": docs, "count": len(docs)})
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/clear_documents', methods=['POST'])
def clear_documents():
    try:
        if USE_MONGODB and documents_collection is not None:
            documents_collection.delete_many({})
            uploaded_documents.clear()
            return jsonify({"status": "success", "message": "All documents cleared"})
        else:
            uploaded_documents.clear()
            return jsonify({"status": "success", "message": "All documents cleared"})
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/test', methods=['GET'])
def test():
    try:
        response = client.chat.completions.create(
            model=MODEL,
            messages=[{"role": "user", "content": "Say 'API works!'"}],
            max_tokens=20
        )
        return jsonify({"status": "success", "response": response.choices[0].message.content})
    except Exception as e:
        return jsonify({"status": "error", "message": str(e)}), 500

if __name__ == '__main__':
    print("=" * 50)
    print("🚀 Starting MIDC Chatbot with Voice")
    print(f"🧠 Model: {MODEL}")
    print(f"🎤 Voice: {'Available' if VOICE_AVAILABLE else 'Not available'}")
    print("📄 PDF Support: Enabled (replaces previous)")
    print("⭐ Feedback: Enabled")
    print("🌐 http://localhost:5000")
    print("=" * 50)
    app.run(host='0.0.0.0', port=5000, debug=True)
