import React, { useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import ReactMarkdown from 'react-markdown';
import { Copy, RefreshCw, ThumbsUp, ThumbsDown } from 'lucide-react';

interface Message {
  role: string;
  content: string;
  timestamp: Date;
}

interface ChatMessagesProps {
  messages: Message[];
  isTyping: boolean;
  suggestedActions?: string[];
  onActionClick?: (action: string) => void;
}

const ChatMessages: React.FC<ChatMessagesProps> = ({ 
  messages, 
  isTyping, 
  suggestedActions = [],
  onActionClick 
}) => {
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  return (
    <div className="space-y-4">
      {messages.map((message, index) => (
        <motion.div
          key={index}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
        >
          <div className={`max-w-[85%] ${message.role === 'user' ? 'order-2' : 'order-1'}`}>
            <div className={`rounded-2xl px-4 py-3 ${
              message.role === 'user' 
                ? 'bg-[#005BAC] text-white rounded-br-none' 
                : 'bg-white border border-gray-200 text-gray-800 rounded-bl-none shadow-sm'
            }`}>
              <div className="prose prose-sm max-w-none">
                {message.role === 'assistant' ? (
                  <ReactMarkdown>{message.content}</ReactMarkdown>
                ) : (
                  <p className="whitespace-pre-wrap">{message.content}</p>
                )}
              </div>
            </div>
            
            {/* Message Actions */}
            {message.role === 'assistant' && (
              <div className="flex items-center gap-1 mt-1 text-gray-400">
                <button className="p-1 hover:text-gray-600 transition-colors rounded-md hover:bg-gray-100">
                  <Copy className="w-3 h-3" />
                </button>
                <button className="p-1 hover:text-gray-600 transition-colors rounded-md hover:bg-gray-100">
                  <RefreshCw className="w-3 h-3" />
                </button>
                <button className="p-1 hover:text-green-600 transition-colors rounded-md hover:bg-gray-100">
                  <ThumbsUp className="w-3 h-3" />
                </button>
                <button className="p-1 hover:text-red-600 transition-colors rounded-md hover:bg-gray-100">
                  <ThumbsDown className="w-3 h-3" />
                </button>
                <span className="text-xs ml-2 text-gray-400">
                  {message.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
            )}
          </div>
        </motion.div>
      ))}

      {/* Typing Indicator */}
      {isTyping && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="flex justify-start"
        >
          <div className="bg-white border border-gray-200 rounded-2xl px-4 py-3 shadow-sm">
            <div className="flex gap-1">
              <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></span>
              <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '200ms' }}></span>
              <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '400ms' }}></span>
            </div>
          </div>
        </motion.div>
      )}

      {/* Suggested Follow-ups */}
      {suggestedActions.length > 0 && messages.length > 0 && !isTyping && (
        <div className="flex flex-wrap gap-2 mt-4">
          {suggestedActions.map((action, index) => (
            <button
              key={index}
              onClick={() => onActionClick?.(action)}
              className="px-3 py-1.5 text-sm bg-gray-100 hover:bg-gray-200 rounded-full text-gray-700 transition-colors"
            >
              {action}
            </button>
          ))}
        </div>
      )}

      <div ref={messagesEndRef} />
    </div>
  );
};

export default ChatMessages;
