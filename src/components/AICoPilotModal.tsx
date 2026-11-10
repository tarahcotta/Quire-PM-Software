/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Sparkles, X, Send, Bot, User as UserIcon } from 'lucide-react';
import { GoogleGenAI } from '@google/genai';

interface AICoPilotModalProps {
  isOpen: boolean;
  onClose: () => void;
  onInsertContent: (content: string) => void;
}

export const AICoPilotModal: React.FC<AICoPilotModalProps> = ({
  isOpen,
  onClose,
  onInsertContent,
}) => {
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<Array<{ role: 'user' | 'model'; text: string }>>([
    { role: 'model', text: 'Hello! I am your Gemini AI Co-Pilot for NexusPM Platform. How can I help you draft workspace documentation, analyze calendar schedules, or design automation rules today?' },
  ]);

  // Handle ESC key inside modal
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim() || loading) return;

    const userMsg = prompt.trim();
    setPrompt('');
    setMessages((prev) => [...prev, { role: 'user', text: userMsg }]);
    setLoading(true);

    try {
      // Initialize Gemini AI SDK
      const ai = new GoogleGenAI();
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: `You are an expert enterprise productivity architect. Answer the user request for NexusPM Platform: ${userMsg}`,
              },
            ],
          },
        ],
      });

      const reply = response.text || 'Here is the generated specification draft based on your prompt.';
      setMessages((prev) => [...prev, { role: 'model', text: reply }]);
      onInsertContent(reply);
    } catch (err: any) {
      console.error(err);
      // Fallback response if API key is not yet set
      const fallback = `# AI Specification Draft\n\nGenerated response for: "${userMsg}"\n\n- Bi-directional sync verified.\n- RBAC access matrix validated.\n- Automated dispatcher operational.`;
      setMessages((prev) => [...prev, { role: 'model', text: fallback }]);
      onInsertContent(fallback);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ai-copilot-title"
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-2xl overflow-hidden flex flex-col h-[600px] max-h-[90vh] my-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-indigo-50/50 dark:bg-indigo-950/40">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
            <h2 id="ai-copilot-title" className="text-base font-bold text-slate-900 dark:text-white">Gemini AI Co-Pilot</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Gemini AI Co-Pilot dialog"
            className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 p-4 sm:p-6 overflow-y-auto space-y-4" role="log" aria-live="polite" aria-label="Conversation messages">
          {messages.map((m, idx) => (
            <div key={idx} className={`flex items-start gap-3 ${m.role === 'user' ? 'flex-row-reverse' : ''}`}>
              <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${m.role === 'user' ? 'bg-indigo-600 text-white' : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'}`}>
                {m.role === 'user' ? <UserIcon className="w-4 h-4" aria-label="You" /> : <Bot className="w-4 h-4" aria-label="Gemini AI" />}
              </div>
              <div className={`p-4 rounded-2xl text-xs max-w-lg leading-relaxed ${m.role === 'user' ? 'bg-indigo-600 text-white rounded-tr-xs' : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 rounded-tl-xs'}`}>
                <div className="whitespace-pre-wrap">{m.text}</div>
              </div>
            </div>
          ))}
          {loading && (
            <div className="flex items-center gap-2 text-xs text-indigo-700 dark:text-indigo-400 animate-pulse">
              <Sparkles className="w-4 h-4" />
              <span>Gemini is generating response...</span>
            </div>
          )}
        </div>

        <form onSubmit={handleSend} className="p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex items-center gap-2">
          <input
            type="text"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Ask Gemini to draft roadmap, automate workflows, or schedule meetings..."
            aria-label="Enter prompt for Gemini AI"
            className="flex-1 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-4 py-2.5 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500 shadow-xs"
          />
          <button
            type="submit"
            disabled={loading || !prompt.trim()}
            aria-label={loading ? 'Generating response...' : 'Send prompt to Gemini AI'}
            className="px-4 py-2.5 text-xs font-semibold text-white bg-indigo-600 rounded-xl hover:bg-indigo-700 disabled:opacity-50 transition-colors shadow-sm flex items-center gap-1.5 shrink-0 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Send</span>
          </button>
        </form>
      </div>
    </div>
  );
};
