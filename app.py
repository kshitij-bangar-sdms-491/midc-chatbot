import os
import sys
import time
import re
import base64
import io
import json
from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS
import fitz
from openai import OpenAI
from datetime import datetime
from pymongo import MongoClient
import traceback
import boto3
import uuid

# Load .env manually
env_file = os.path.join(os.path.dirname(__file__), '.env')
if os.path.exists(env_file):
    with open(env_file, 'r') as f:
        for line in f:
            line = line.strip()
            if line and not line.startswith('#'):
                key, value = line.split('=', 1)
                os.environ[key.strip()] = value.strip()
    print("✅ .env file loaded successfully")
else:
    print("⚠️ .env file not found")

# Get environment variables
GITHUB_TOKEN = os.environ.get("GITHUB_TOKEN")
MONGODB_URI = os.environ.get("MONGODB_URI")
AWS_ACCESS_KEY = os.environ.get("AWS_ACCESS_KEY_ID")
AWS_SECRET_KEY = os.environ.get("AWS_SECRET_ACCESS_KEY")
AWS_REGION = os.environ.get("AWS_REGION", "eu-north-1")
AWS_BUCKET = os.environ.get("AWS_S3_BUCKET")

print(f"🔍 Configuration:")
print(f"  GITHUB_TOKEN: {'SET' if GITHUB_TOKEN else 'NOT SET'}")
print(f"  MONGODB_URI: {'SET' if MONGODB_URI else 'NOT SET'}")
print(f"  AWS_ACCESS_KEY: {'SET' if AWS_ACCESS_KEY else 'NOT SET'}")
print(f"  AWS_SECRET_KEY: {'SET' if AWS_SECRET_KEY else 'NOT SET'}")
print(f"  AWS_REGION: {AWS_REGION}")
print(f"  AWS_BUCKET: {AWS_BUCKET}")

# Check GitHub Token
if not GITHUB_TOKEN:
    print("❌ GITHUB_TOKEN not found")
    sys.exit(1)

app = Flask(__name__, static_folder='frontend/build', static_url_path='/')
CORS(app)

# --- AWS S3 Configuration ---
USE_S3 = False
s3_client = None

if AWS_ACCESS_KEY and AWS_SECRET_KEY and AWS_BUCKET:
    try:
        s3_client = boto3.client(
            's3',
            aws_access_key_id=AWS_ACCESS_KEY,
            aws_secret_access_key=AWS_SECRET_KEY,
            region_name=AWS_REGION
        )
        s3_client.head_bucket(Bucket=AWS_BUCKET)
        USE_S3 = True
        print(f"✅ AWS S3 Connected: {AWS_BUCKET}")
    except Exception as e:
        print(f"⚠️ AWS S3 error: {e}")

# --- GitHub Models ---
client = OpenAI(
    base_url="https://models.inference.ai.azure.com",
    api_key=GITHUB_TOKEN,
    timeout=60.0,
    max_retries=2
)

# --- MongoDB ---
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

def upload_to_s3(file_bytes, filename):
    if not USE_S3 or s3_client is None:
        return None
    try:
        unique_id = uuid.uuid4().hex[:8]
        date_path = datetime.now().strftime('%Y/%m/%d')
        s3_key = f"midc-documents/{date_path}/{unique_id}_{filename}"
        s3_client.upload_fileobj(
            io.BytesIO(file_bytes),
            AWS_BUCKET,
            s3_key,
            ExtraArgs={'ContentType': 'application/pdf'}
        )
        url = f"https://{AWS_BUCKET}.s3.{AWS_REGION}.amazonaws.com/{s3_key}"
        return url
    except Exception as e:
        print(f"❌ S3 upload error: {e}")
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

# Voice
try:
    from gtts import gTTS
    VOICE_AVAILABLE = True
    print("✅ Voice TTS available")
except ImportError:
    VOICE_AVAILABLE = False
    print("⚠️ Voice TTS not available")

def text_to_speech(text, language='en'):
    if not VOICE_AVAILABLE:
        return None
    try:
        lang_map = {'en': 'en', 'hi': 'hi', 'mr': 'mr'}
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

        # Get document content
        all_docs = {}
        if USE_MONGODB and documents_collection is not None:
            try:
                docs = list(documents_collection.find({}).sort("uploaded_at", -1).limit(1))
                for doc in docs:
                    filename = doc.get("filename", "unknown")
                    content = doc.get("content", "")
                    if content and len(content) > 10:
                        all_docs[filename] = content
                        print(f"📚 Using document: {filename} ({len(content)} chars)")
                    else:
                        print(f"⚠️ No content found for {filename}")
            except Exception as e:
                print(f"⚠️ MongoDB read error: {e}")
                if uploaded_documents:
                    latest = list(uploaded_documents.items())[-1]
                    all_docs = {latest[0]: latest[1]}
        else:
            if uploaded_documents:
                latest = list(uploaded_documents.items())[-1]
                all_docs = {latest[0]: latest[1]}

        context = None
        if all_docs:
            doc_texts = []
            for filename, content in all_docs.items():
                doc_texts.append(f"Document: {filename}\n{content[:4000]}")
            context = "\n\n".join(doc_texts)
            print(f"📚 Context length: {len(context)}")

        messages = [{"role": "system", "content": SYSTEM_PROMPT}]
        if context:
            messages.append({
                "role": "system",
                "content": f"IMPORTANT: Use this document content:\n\n{context}\n\nAnswer based on the document."
            })
        messages.append({"role": "user", "content": user_message})

        reply = get_chat_response(messages)
        print(f"✅ Response: {reply[:100]}...")

        audio_base64 = None
        if VOICE_AVAILABLE:
            try:
                voice_lang = language if language in ['en', 'hi', 'mr'] else 'en'
                audio_base64 = text_to_speech(reply, voice_lang)
            except Exception as e:
                print(f"⚠️ Audio error: {e}")

        return jsonify({"response": reply, "audio": audio_base64})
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
        
        # Upload to S3
        s3_url = None
        if USE_S3:
            s3_url = upload_to_s3(file_bytes, filename)
            if s3_url:
                print(f"✅ Uploaded to S3: {s3_url}")
        
        # Store in MongoDB
        if USE_MONGODB and documents_collection is not None:
            try:
                documents_collection.delete_many({})
                doc_data = {
                    "filename": filename,
                    "content": pdf_text,
                    "s3_url": s3_url,
                    "storage_type": "s3" if s3_url else "mongodb",
                    "uploaded_at": datetime.now()
                }
                documents_collection.insert_one(doc_data)
                print(f"📄 Stored in MongoDB ({len(pdf_text)} chars)")
            except Exception as e:
                print(f"⚠️ MongoDB storage error: {e}")
                uploaded_documents.clear()
                uploaded_documents[filename] = pdf_text
        else:
            uploaded_documents.clear()
            uploaded_documents[filename] = pdf_text
        
        return jsonify({
            "status": "success",
            "message": f"✅ '{filename}' uploaded successfully!",
            "characters": len(pdf_text),
            "s3_url": s3_url,
            "storage": "S3" if s3_url else "MongoDB"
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
        
        return jsonify({"status": "success", "message": "Thank you for your feedback!"})
    except Exception as e:
        print(f"❌ Feedback error: {e}")
        return jsonify({"error": str(e)}), 500

@app.route('/documents', methods=['GET'])
def list_documents():
    try:
        if USE_MONGODB and documents_collection is not None:
            docs = list(documents_collection.find({}, {"filename": 1, "s3_url": 1, "uploaded_at": 1, "storage_type": 1}))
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

@app.route('/storage_info', methods=['GET'])
def storage_info():
    return jsonify({
        "s3_enabled": USE_S3,
        "s3_bucket": AWS_BUCKET if USE_S3 else None,
        "mongodb_enabled": USE_MONGODB,
        "storage_mode": "S3" if USE_S3 else "MongoDB"
    })

if __name__ == '__main__':
    print("=" * 50)
    print("🚀 Starting MIDC Chatbot with S3 Storage")
    print(f"🧠 Model: {MODEL}")
    print(f"💾 MongoDB: {'Enabled' if USE_MONGODB else 'Disabled'}")
    print(f"☁️  S3 Storage: {'Enabled' if USE_S3 else 'Disabled'}")
    print(f"🎤 Voice: {'Available' if VOICE_AVAILABLE else 'Not available'}")
    print("🌐 http://localhost:5000")
    print("=" * 50)
    app.run(host='0.0.0.0', port=5000, debug=True)
