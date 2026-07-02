import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

interface Message {
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  messageId?: string;
  audio?: string;
}

const ChatWidget: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputMessage, setInputMessage] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [language, setLanguage] = useState('en');
  const [showLanguageSelect, setShowLanguageSelect] = useState(true);
  const [feedback, setFeedback] = useState<{ [key: string]: { rating: number; text: string } }>({});
  const [isRecording, setIsRecording] = useState(false);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const recognitionRef = useRef<any>(null);

  const API_URL = 'http://localhost:5000';

  const languages = [
    { code: 'en', label: 'English', flag: '🇬🇧' },
    { code: 'hi', label: 'हिंदी', flag: '🇮🇳' },
    { code: 'mr', label: 'मराठी', flag: '🇮🇳' }
  ];

  const quickActions = [
    { label: '🏗 Apply for Plot', prompt: 'How do I apply for a plot in MIDC?' },
    { label: '📄 Document Checklist', prompt: 'What documents are required for land allotment?' },
    { label: '💰 Subsidies', prompt: 'What subsidies and incentives does MIDC offer?' },
    { label: '🏭 Industrial Zones', prompt: 'Where are the MIDC industrial zones located?' },
  ];

  // Initialize speech recognition
  useEffect(() => {
    if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
      const SpeechRecognition = (window as any).webkitSpeechRecognition || (window as any).SpeechRecognition;
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.continuous = false;
      recognitionRef.current.interimResults = true;
      recognitionRef.current.lang = language === 'en' ? 'en-US' : language === 'hi' ? 'hi-IN' : 'mr-IN';

      recognitionRef.current.onresult = (event: any) => {
        let transcript = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          transcript += event.results[i][0].transcript;
        }
        setInputMessage(transcript);
      };

      recognitionRef.current.onend = () => {
        setIsRecording(false);
        // Auto-send after recording if there's text
        if (inputMessage.trim()) {
          setTimeout(handleSendMessage, 300);
        }
      };

      recognitionRef.current.onerror = (event: any) => {
        console.log('Speech recognition error:', event.error);
        setIsRecording(false);
        if (event.error === 'not-allowed') {
          alert('Please allow microphone access to use voice input.');
        }
      };
    } else {
      console.log('Speech recognition not supported in this browser');
    }
  }, [language]);

  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isTyping]);

  // Auto-play audio when a message with audio arrives
  useEffect(() => {
    const lastMessage = messages[messages.length - 1];
    if (lastMessage?.audio && lastMessage.role === 'assistant' && !isPlayingAudio) {
      playAudio(lastMessage.audio);
    }
  }, [messages]);

  const playAudio = (audioBase64: string) => {
    try {
      // Stop any currently playing audio
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      
      const audio = new Audio(`data:audio/mp3;base64,${audioBase64}`);
      audioRef.current = audio;
      setIsPlayingAudio(true);
      
      audio.play().catch(e => {
        console.log('Audio play error:', e);
        setIsPlayingAudio(false);
      });
      
      audio.onended = () => {
        setIsPlayingAudio(false);
        audioRef.current = null;
      };
      
      audio.onerror = () => {
        setIsPlayingAudio(false);
        audioRef.current = null;
      };
    } catch (e) {
      console.log('Audio error:', e);
      setIsPlayingAudio(false);
    }
  };

  const stopAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
      setIsPlayingAudio(false);
    }
  };

  const toggleVoiceInput = () => {
    if (!recognitionRef.current) {
      alert('Voice input is not supported in this browser. Please use Chrome.');
      return;
    }

    if (isRecording) {
      recognitionRef.current.stop();
      setIsRecording(false);
    } else {
      try {
        recognitionRef.current.start();
        setIsRecording(true);
        setInputMessage(''); // Clear input while recording
      } catch (e) {
        console.log('Voice start error:', e);
        if (e instanceof Error && e.message.includes('already started')) {
          // Try to stop and restart
          try {
            recognitionRef.current.stop();
          } catch (stopError) {
            console.log('Stop error:', stopError);
          }
          setTimeout(() => {
            try {
              recognitionRef.current.start();
              setIsRecording(true);
            } catch (retryError) {
              console.log('Retry error:', retryError);
            }
          }, 100);
        }
      }
    }
  };

  const handleSendMessage = async () => {
    if (!inputMessage.trim() && selectedFiles.length === 0) return;

    const userMessage = inputMessage.trim();
    if (userMessage) {
      setMessages(prev => [...prev, { 
        role: 'user', 
        content: userMessage, 
        timestamp: new Date(),
        messageId: `msg_${Date.now()}`
      }]);
    }

    setInputMessage('');
    setIsTyping(true);
    setShowLanguageSelect(false);

    try {
      // Upload files
      if (selectedFiles.length > 0) {
        for (const file of selectedFiles) {
          const formData = new FormData();
          formData.append('pdf', file);
          
          const uploadRes = await fetch(`${API_URL}/upload_pdf`, {
            method: 'POST',
            body: formData,
          });
          const uploadData = await uploadRes.json();
          if (uploadData.status === 'success') {
            setMessages(prev => [...prev, {
              role: 'assistant',
              content: `✅ Uploaded: ${file.name} (${uploadData.characters} characters)`,
              timestamp: new Date()
            }]);
          } else if (uploadData.error) {
            setMessages(prev => [...prev, {
              role: 'assistant',
              content: `⚠️ ${uploadData.error}`,
              timestamp: new Date()
            }]);
          }
        }
        setSelectedFiles([]);
      }

      // Send chat
      const response = await fetch(`${API_URL}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          message: userMessage || 'Please analyze the uploaded document.',
          language: language
        }),
      });

      const data = await response.json();
      
      if (data.response) {
        const messageId = `msg_${Date.now()}`;
        setMessages(prev => [...prev, { 
          role: 'assistant', 
          content: data.response,
          timestamp: new Date(),
          messageId: messageId,
          audio: data.audio || undefined
        }]);
      } else if (data.error) {
        setMessages(prev => [...prev, { 
          role: 'assistant', 
          content: `❌ ${data.error}`,
          timestamp: new Date()
        }]);
      }

    } catch (error) {
      setMessages(prev => [...prev, { 
        role: 'assistant', 
        content: '⚠️ Could not connect to server.',
        timestamp: new Date()
      }]);
    } finally {
      setIsTyping(false);
    }
  };

  const handleFeedback = async (messageId: string, rating: number, feedbackText?: string) => {
    try {
      await fetch(`${API_URL}/feedback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message_id: messageId,
          rating: rating,
          feedback: feedbackText || ''
        }),
      });
      
      setFeedback(prev => ({
        ...prev,
        [messageId]: { rating, text: feedbackText || '' }
      }));
    } catch (error) {
      console.log('Feedback error:', error);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files) {
      setSelectedFiles(Array.from(files));
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const files = Array.from(e.dataTransfer.files);
    const pdfFiles = files.filter(f => f.type === 'application/pdf');
    if (pdfFiles.length > 0) {
      setSelectedFiles(prev => [...prev, ...pdfFiles]);
    }
  };

  return (
    <>
      {!isOpen && (
        <motion.button
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          whileHover={{ scale: 1.1 }}
          className="fixed bottom-6 right-6 w-16 h-16 bg-[#005BAC] text-white rounded-full shadow-2xl flex items-center justify-center z-50 hover:shadow-xl transition-all"
          onClick={() => setIsOpen(true)}
        >
          <svg className="w-8 h-8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M12 2C6.48 2 2 6.48 2 12c0 1.84.52 3.57 1.45 5.06L2 22l4.94-1.45A9.98 9.98 0 0012 22c5.52 0 10-4.48 10-10S17.52 2 12 2z" />
          </svg>
        </motion.button>
      )}

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ scale: 0.8, opacity: 0, y: 20 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.8, opacity: 0, y: 20 }}
            transition={{ type: 'spring', damping: 20 }}
            className="fixed bottom-6 right-6 w-full md:w-[420px] h-[620px] bg-white rounded-3xl shadow-2xl z-50 flex flex-col overflow-hidden border border-gray-200"
          >
            {/* Header */}
            <div className="bg-[#1a1a2e] text-white p-4 flex items-center justify-between">
              <div>
                <h2 className="font-semibold text-lg">MIDC AI Assistant</h2>
                <div className="flex items-center gap-2 text-xs">
                  <span className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></span>
                  <span className="text-green-400">Online</span>
                </div>
              </div>
              <div className="flex items-center gap-1">
                {isPlayingAudio && (
                  <button
                    onClick={stopAudio}
                    className="hover:bg-white/10 p-2 rounded-lg transition-colors text-red-400"
                    title="Stop audio"
                  >
                    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                      <rect x="6" y="4" width="4" height="16" />
                      <rect x="14" y="4" width="4" height="16" />
                    </svg>
                  </button>
                )}
                <button 
                  onClick={() => { 
                    setMessages([]); 
                    setSelectedFiles([]); 
                    setShowLanguageSelect(true);
                    fetch(`${API_URL}/clear_documents`, { method: 'POST' }).catch(() => {});
                    stopAudio();
                  }}
                  className="hover:bg-white/10 p-2 rounded-lg transition-colors"
                  title="New Chat"
                >
                  <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M12 5v14M5 12h14" />
                  </svg>
                </button>
                <button 
                  onClick={() => { setIsOpen(false); stopAudio(); }}
                  className="hover:bg-white/10 p-2 rounded-lg transition-colors"
                >
                  <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M18 6L6 18M6 6l12 12" />
                  </svg>
                </button>
              </div>
            </div>

            {/* Language Selection */}
            {showLanguageSelect && messages.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center p-8 bg-gray-50">
                <div className="text-center mb-8">
                  <div className="w-20 h-20 bg-[#005BAC] rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg">
                    <svg className="w-10 h-10 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M12 2C6.48 2 2 6.48 2 12c0 1.84.52 3.57 1.45 5.06L2 22l4.94-1.45A9.98 9.98 0 0012 22c5.52 0 10-4.48 10-10S17.52 2 12 2z" />
                    </svg>
                  </div>
                  <h2 className="text-2xl font-bold text-gray-900">Choose your language</h2>
                  <p className="text-gray-500 text-sm mt-1">Select your preferred language for chat</p>
                </div>
                
                <div className="grid grid-cols-1 gap-3 w-full max-w-xs">
                  {languages.map((lang) => (
                    <button
                      key={lang.code}
                      onClick={() => {
                        setLanguage(lang.code);
                        setShowLanguageSelect(false);
                      }}
                      className="flex items-center justify-center gap-3 p-4 bg-white rounded-2xl border-2 border-gray-200 hover:border-[#005BAC] transition-all shadow-sm hover:shadow-md"
                    >
                      <span className="text-2xl">{lang.flag}</span>
                      <span className="font-medium text-gray-800">{lang.label}</span>
                    </button>
                  ))}
                </div>
                <p className="text-xs text-gray-400 mt-6">📄 Upload PDF • 🎤 Voice input • 🔊 Voice output</p>
              </div>
            ) : (
              <>
                {/* Messages */}
                <div 
                  className="flex-1 overflow-y-auto p-4 bg-gray-50"
                  onDrop={handleDrop}
                  onDragOver={(e) => e.preventDefault()}
                >
                  {messages.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-full text-center">
                      <p className="text-gray-500 text-sm mb-6">Ask me about MIDC land allotment, subsidies, compliance, and industrial development.</p>
                      <div className="grid grid-cols-2 gap-2 w-full max-w-sm">
                        {quickActions.map((action, i) => (
                          <button
                            key={i}
                            onClick={() => {
                              setInputMessage(action.prompt);
                              setTimeout(handleSendMessage, 100);
                            }}
                            className="p-3 bg-white rounded-xl border border-gray-200 hover:border-[#005BAC] transition-all shadow-sm hover:shadow-md text-sm font-medium text-gray-700"
                          >
                            {action.label}
                          </button>
                        ))}
                      </div>
                      <div className="mt-4 text-xs text-gray-400">
                        📄 Drag & drop PDF • 🎤 Click mic to speak
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {messages.map((msg, i) => (
                        <div key={i}>
                          <div className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                            <div className={`max-w-[85%] rounded-2xl px-4 py-3 ${
                              msg.role === 'user' 
                                ? 'bg-[#005BAC] text-white rounded-br-none' 
                                : 'bg-white border border-gray-200 text-gray-800 rounded-bl-none'
                            }`}>
                              <div className="whitespace-pre-wrap text-sm">{msg.content}</div>
                              {msg.role === 'assistant' && msg.audio && (
                                <div className="mt-2 flex items-center gap-2">
                                  <button
                                    onClick={() => playAudio(msg.audio!)}
                                    className="text-xs text-[#005BAC] hover:underline flex items-center gap-1"
                                  >
                                    🔊 Listen
                                  </button>
                                  {isPlayingAudio && (
                                    <span className="text-xs text-gray-400 animate-pulse">● Playing...</span>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                          
                          {/* Feedback Section */}
                          {msg.role === 'assistant' && msg.messageId && !msg.content.includes('Uploaded:') && !msg.content.includes('⚠️') && (
                            <div className="flex items-center gap-2 mt-1 ml-2">
                              <span className="text-xs text-gray-400">Was this helpful?</span>
                              {[1, 2, 3, 4, 5].map((star) => (
                                <button
                                  key={star}
                                  onClick={() => handleFeedback(msg.messageId!, star)}
                                  className={`text-sm transition-colors ${
                                    feedback[msg.messageId!]?.rating >= star
                                      ? 'text-yellow-400'
                                      : 'text-gray-300 hover:text-yellow-400'
                                  }`}
                                >
                                  ★
                                </button>
                              ))}
                              {feedback[msg.messageId!] && (
                                <span className="text-xs text-green-500 ml-1">✓</span>
                              )}
                            </div>
                          )}
                        </div>
                      ))}
                      {isTyping && (
                        <div className="flex justify-start">
                          <div className="bg-white border border-gray-200 rounded-2xl px-4 py-3">
                            <div className="flex gap-1">
                              <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></span>
                              <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '200ms' }}></span>
                              <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '400ms' }}></span>
                            </div>
                          </div>
                        </div>
                      )}
                      <div ref={messagesEndRef} />
                    </div>
                  )}
                </div>

                {/* File attachments */}
                {selectedFiles.length > 0 && (
                  <div className="px-4 py-2 bg-gray-50 border-t border-gray-200">
                    <div className="flex flex-wrap gap-2">
                      {selectedFiles.map((file, i) => (
                        <span key={i} className="inline-flex items-center gap-1 px-2 py-1 bg-white border border-gray-200 rounded-lg text-xs">
                          📄 {file.name}
                          <button
                            onClick={() => setSelectedFiles(selectedFiles.filter((_, idx) => idx !== i))}
                            className="text-gray-400 hover:text-red-500"
                          >
                            ×
                          </button>
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Input */}
                <div className="border-t border-gray-200 p-4 bg-white">
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={inputMessage}
                      onChange={(e) => setInputMessage(e.target.value)}
                      onKeyPress={handleKeyPress}
                      placeholder={isRecording ? "🎤 Listening..." : "Ask about MIDC..."}
                      className={`flex-1 px-4 py-2.5 border rounded-2xl focus:outline-none focus:ring-2 transition-all text-sm ${
                        isRecording 
                          ? 'bg-red-50 border-red-300 focus:border-red-500 focus:ring-red-200' 
                          : 'bg-gray-50 border-gray-200 focus:border-[#005BAC] focus:ring-[#005BAC]/20'
                      }`}
                      disabled={isRecording}
                    />
                    <button
                      onClick={toggleVoiceInput}
                      className={`p-2.5 rounded-2xl transition-all ${
                        isRecording 
                          ? 'bg-red-500 text-white animate-pulse' 
                          : 'text-gray-500 hover:text-[#005BAC] hover:bg-gray-50'
                      }`}
                      title={isRecording ? "Stop recording" : "Voice input"}
                    >
                      <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M12 1v4M8 5v4M16 5v4M5 12h4M15 12h4M12 15v4M8 19v4M16 19v4" />
                      </svg>
                    </button>
                    <button
                      onClick={() => fileInputRef.current?.click()}
                      className="p-2.5 text-gray-500 hover:text-[#005BAC] rounded-2xl hover:bg-gray-50 transition-colors"
                      title="Attach file"
                    >
                      <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M21.44 11.05l-9.19 9.19a6 6 0 01-8.49-8.49l9.19-9.19a4 4 0 015.66 5.66l-9.2 9.19a2 2 0 01-2.83-2.83l8.49-8.48" />
                      </svg>
                    </button>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".pdf"
                      onChange={handleFileSelect}
                      className="hidden"
                      multiple
                    />
                    <button
                      onClick={handleSendMessage}
                      disabled={!inputMessage.trim() && selectedFiles.length === 0}
                      className={`p-2.5 rounded-2xl transition-all ${
                        (inputMessage.trim() || selectedFiles.length > 0)
                          ? 'bg-[#005BAC] text-white hover:bg-[#004a8f] shadow-lg shadow-[#005BAC]/30' 
                          : 'bg-gray-100 text-gray-400 cursor-not-allowed'
                      }`}
                    >
                      <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z" />
                      </svg>
                    </button>
                  </div>
                  <div className="flex justify-between text-xs text-gray-400 mt-1 px-1">
                    <span>📄 PDF • 🎤 Voice input</span>
                    <span>🌐 {languages.find(l => l.code === language)?.label}</span>
                  </div>
                </div>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};

export default ChatWidget;
