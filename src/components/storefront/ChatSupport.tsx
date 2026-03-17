import React, { useState, useEffect } from 'react';
import { User, X, MessageCircle, Send } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { GoogleGenAI } from '@google/genai';

export function ChatSupport() {
  const [isOpen, setIsOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [chat, setChat] = useState([
    { role: 'agent', text: 'ສະບາຍດີ! ມີຫຍັງໃຫ້ພວກເຮົາຊ່ວຍບໍ່? (Hello! How can we help you today?)' }
  ]);
  const [isTyping, setIsTyping] = useState(false);
  const [kbContext, setKbContext] = useState('');
  const [kbUnavailable, setKbUnavailable] = useState(false);

  useEffect(() => {
    const fetchKb = async () => {
      try {
        setKbUnavailable(false);
        const token = localStorage.getItem('prostore_token');
        const res = await fetch('/api/knowledge-base', {
          headers: {
            ...(token ? { 'Authorization': `Bearer ${token}` } : {})
          }
        });
        if (!res.ok) {
          throw new Error('Failed to fetch knowledge base');
        }
        const data = await res.json();
        const entries = Array.isArray(data) ? data : data?.results || [];
        const context = entries
          .map((entry: any) => {
            const question = entry.question || entry.title || 'General question';
            const answer = entry.answer || entry.content || '';
            return `Q: ${question}\nA: ${answer}`;
          })
          .join('\n\n');
        setKbContext(context);
      } catch (error) {
        console.error('Error fetching KB for chat:', error);
        setKbContext('');
        setKbUnavailable(true);
      }
    };
    fetchKb();
  }, []);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) return;
    
    const userMsg = message;
    setChat(prev => [...prev, { role: 'user', text: userMsg }]);
    setMessage('');
    setIsTyping(true);
    
    try {
      if (!process.env.GEMINI_API_KEY) {
        throw new Error('AI support is unavailable.');
      }

      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });
      
      const history = chat.map(m => ({
        role: m.role === 'user' ? 'user' : 'model',
        parts: [{ text: m.text }]
      }));

      const systemInstruction = `You are a helpful customer support agent for ProStore, a premium e-commerce shop. 
      Answer questions about products, shipping, and returns. Be polite and professional. 
      Use Thai, Lao, or English based on the user's language.
      
      Here is some information from our knowledge base to help you:
      ${kbContext || 'Knowledge base content is currently unavailable.'}
      
      If you don't know the answer, ask the user to contact our support team at support@prostore.com.`;

      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: [...history, { role: 'user', parts: [{ text: userMsg }] }],
        config: {
          systemInstruction: systemInstruction,
        }
      });
      
      setChat(prev => [...prev, { role: 'agent', text: response.text || "I'm sorry, I couldn't process that." }]);
    } catch (error) {
      console.error('Chat error:', error);
      setChat(prev => [...prev, { role: 'agent', text: 'Sorry, I am having trouble connecting to the AI assistant. Please try again later.' }]);
    } finally {
      setIsTyping(false);
    }
  };

  return (
    <div className="fixed bottom-6 right-6 z-50">
      <AnimatePresence>
        {isOpen && (
          <motion.div 
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            className="absolute bottom-20 right-0 w-80 sm:w-96 bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col h-[500px]"
          >
            <div className="bg-indigo-600 p-4 text-white flex justify-between items-center">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-white/20 rounded-full flex items-center justify-center">
                  <User className="w-6 h-6" />
                </div>
                <div>
                  <p className="font-bold text-sm">ProStore Support</p>
                  <p className="text-[10px] text-indigo-100 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse"></span> Online
                  </p>
                </div>
              </div>
              <button onClick={() => setIsOpen(false)} className="hover:bg-white/10 p-1 rounded">
                <X className="w-5 h-5" />
              </button>
            </div>
            {kbUnavailable && (
              <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-800">
                Knowledge base is temporarily unavailable. Answers may be less accurate right now.
              </div>
            )}
            
            <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50">
              {chat.map((msg, i) => (
                <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[80%] p-3 rounded-2xl text-sm shadow-sm ${
                    msg.role === 'user' ? 'bg-indigo-600 text-white rounded-br-none' : 'bg-white text-slate-700 border border-slate-100 rounded-bl-none'
                  }`}>
                    {msg.text}
                  </div>
                </div>
              ))}
              {isTyping && (
                <div className="flex justify-start">
                  <div className="bg-white text-slate-500 p-3 rounded-2xl rounded-bl-none border border-slate-100 text-xs flex gap-1 items-center">
                    <span className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce"></span>
                    <span className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce delay-75"></span>
                    <span className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce delay-150"></span>
                  </div>
                </div>
              )}
            </div>

            <form onSubmit={handleSend} className="p-4 bg-white border-t border-slate-100 flex gap-2">
              <input 
                type="text" 
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Type a message..."
                className="flex-1 bg-slate-100 border-none rounded-full px-4 py-2 text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
              />
              <button type="submit" className="bg-indigo-600 text-white p-2 rounded-full hover:bg-indigo-700 transition-colors" disabled={isTyping}>
                <Send className="w-4 h-4" />
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      <button 
        onClick={() => setIsOpen(!isOpen)}
        className="w-14 h-14 bg-indigo-600 text-white rounded-full flex items-center justify-center shadow-xl hover:scale-110 transition-transform active:scale-95 group"
      >
        {isOpen ? <X className="w-6 h-6" /> : <MessageCircle className="w-6 h-6 group-hover:rotate-12 transition-transform" />}
      </button>
    </div>
  );
}
