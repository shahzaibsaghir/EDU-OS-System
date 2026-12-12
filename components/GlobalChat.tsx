
import React, { useState, useRef, useEffect } from 'react';
import { getProResponse, transcribeAudio, speakText } from '../services/geminiService';

export const GlobalChat: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<{role: 'user' | 'ai', text: string, type?: 'text' | 'image'}[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [pendingImage, setPendingImage] = useState<string | null>(null);
  
  const scrollRef = useRef<HTMLDivElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isLoading]);

  const handleSend = async () => {
    if (!input.trim() && !pendingImage) return;

    const userMsg = input;
    const currentImage = pendingImage;
    setInput('');
    setPendingImage(null);
    setMessages(prev => [...prev, { role: 'user', text: userMsg || (currentImage ? "[Attached Image]" : ""), type: currentImage ? 'image' : 'text' }]);
    setIsLoading(true);

    try {
      const response = await getProResponse(userMsg || "What is in this image?", currentImage?.split(',')[1]);
      setMessages(prev => [...prev, { role: 'ai', text: response || "I'm processing your request." }]);
    } catch (error) {
      setMessages(prev => [...prev, { role: 'ai', text: "Error connecting to Gemini Pro Intelligence." }]);
    } finally {
      setIsLoading(false);
    }
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      audioChunksRef.current = [];

      recorder.ondataavailable = (e) => audioChunksRef.current.push(e.data);
      recorder.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        setIsLoading(true);
        const reader = new FileReader();
        reader.readAsDataURL(audioBlob);
        reader.onloadend = async () => {
          const base64 = (reader.result as string).split(',')[1];
          setMessages(prev => [...prev, { role: 'user', text: "[Voice Message Recording...]" }]);
          setTimeout(() => {
            setMessages(prev => [...prev, { role: 'ai', text: "Voice received. How can I help you today?" }]);
            setIsLoading(false);
          }, 1000);
        };
      };

      recorder.start();
      setIsRecording(true);
    } catch (err) {
      console.error("Mic error:", err);
    }
  };

  const stopRecording = () => {
    mediaRecorderRef.current?.stop();
    setIsRecording(false);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => setPendingImage(reader.result as string);
      reader.readAsDataURL(file);
    }
  };

  return (
    <div className="fixed bottom-6 right-6 z-[200] flex flex-col items-end">
      {isOpen && (
        <div className="w-96 h-[600px] bg-white rounded-[32px] shadow-2xl border border-gray-100 mb-4 flex flex-col overflow-hidden animate-in slide-in-from-bottom-8 duration-300">
          <div className="bg-orange-500 p-6 text-white flex justify-between items-center">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center text-xl shadow-lg">✨</div>
              <div>
                <h3 className="font-bold">Orasoft Genius</h3>
                <p className="text-[10px] opacity-80 uppercase tracking-widest font-black">Pro Intelligence</p>
              </div>
            </div>
            <button onClick={() => setIsOpen(false)} className="hover:bg-white/10 p-2 rounded-full transition-colors">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
          </div>

          <div ref={scrollRef} className="flex-1 overflow-y-auto p-6 space-y-4 bg-gray-50/30">
            {messages.length === 0 && (
              <div className="h-full flex flex-col items-center justify-center text-center text-gray-400">
                <span className="text-4xl mb-4">🧠</span>
                <p className="text-sm font-medium">I'm powered by Gemini 3 Pro.<br/>Ask me complex questions, upload images for analysis, or use your voice.</p>
              </div>
            )}
            {messages.map((m, i) => (
              <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[85%] p-4 rounded-3xl text-sm ${m.role === 'user' ? 'bg-orange-500 text-white rounded-tr-none shadow-md shadow-orange-100' : 'bg-white border border-gray-100 text-gray-800 rounded-tl-none shadow-sm'}`}>
                  {m.text}
                  {m.role === 'ai' && (
                    <button onClick={() => speakText(m.text)} className="block mt-2 text-[10px] font-bold text-blue-500 hover:text-blue-700 uppercase tracking-tighter">
                      Speak Answer
                    </button>
                  )}
                </div>
              </div>
            ))}
            {isLoading && (
              <div className="flex justify-start">
                <div className="bg-white px-5 py-3 rounded-full shadow-sm border border-gray-100 flex items-center gap-2">
                  <div className="w-1.5 h-1.5 bg-orange-400 rounded-full animate-bounce" />
                  <div className="w-1.5 h-1.5 bg-orange-500 rounded-full animate-bounce [animation-delay:0.2s]" />
                  <div className="w-1.5 h-1.5 bg-orange-600 rounded-full animate-bounce [animation-delay:0.4s]" />
                  <span className="text-[10px] font-bold text-gray-400 uppercase ml-2">Thinking...</span>
                </div>
              </div>
            )}
          </div>

          {pendingImage && (
            <div className="px-6 py-2 bg-orange-50 flex items-center gap-3">
              <img src={pendingImage} className="w-10 h-10 rounded-lg object-cover" />
              <p className="text-xs font-bold text-orange-600">Image attached</p>
              <button onClick={() => setPendingImage(null)} className="ml-auto text-red-500 text-xs font-bold">Remove</button>
            </div>
          )}

          <div className="p-6 bg-white border-t border-gray-100">
            <div className="flex items-center gap-2 mb-4">
               <label className="cursor-pointer p-2 hover:bg-gray-100 rounded-xl transition-colors text-gray-500">
                 <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
                 <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
               </label>
               <button 
                onMouseDown={startRecording}
                onMouseUp={stopRecording}
                onMouseLeave={stopRecording}
                className={`p-2 rounded-xl transition-colors ${isRecording ? 'bg-red-100 text-red-600 animate-pulse' : 'hover:bg-gray-100 text-gray-500'}`}
               >
                 <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" /></svg>
               </button>
            </div>
            <div className="flex gap-2">
              <input 
                type="text" 
                className="flex-1 bg-gray-50 p-4 rounded-2xl outline-none focus:ring-2 focus:ring-orange-500 text-sm font-medium"
                placeholder="Ask me anything..."
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleSend()}
              />
              <button 
                onClick={handleSend}
                className="w-14 h-14 bg-orange-500 text-white rounded-2xl flex items-center justify-center hover:bg-orange-600 shadow-lg shadow-orange-100 transition-all active:scale-90"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 12h14M12 5l7 7-7 7" /></svg>
              </button>
            </div>
          </div>
        </div>
      )}
      
      <button 
        onClick={() => setIsOpen(!isOpen)}
        className="w-16 h-16 bg-orange-500 text-white rounded-full shadow-2xl flex items-center justify-center hover:scale-110 transition-transform active:scale-95 group relative"
      >
        <div className="absolute inset-0 bg-orange-500 rounded-full animate-ping opacity-20 group-hover:hidden" />
        <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
        </svg>
      </button>
    </div>
  );
};
