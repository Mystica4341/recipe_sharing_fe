import { useEffect, useRef, useState } from 'react';
import { ChefHat, MessageCircle, Send, Sparkles, X } from 'lucide-react';
import { aiChefApi } from '../api';
import { useLanguage } from '../context/LanguageContext';
import type { AiChatMessage, Recipe } from '../types/models';

interface AiChefChatboxProps {
  recipe: Recipe;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  externalPrompt?: { id: number; text: string } | null;
}

export function AiChefChatbox({
  recipe,
  open,
  onOpenChange,
  externalPrompt,
}: AiChefChatboxProps) {
  const { lang, t } = useLanguage();
  const [messages, setMessages] = useState<AiChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const lastHandledPromptId = useRef<number | null>(null);

  // Reset welcome message whenever recipe or language changes
  useEffect(() => {
    setMessages([
      {
        id: `welcome-${recipe.id}`,
        role: 'assistant',
        content: t.ai.welcome,
        createdAt: new Date().toISOString(),
      },
    ]);
  }, [recipe.id, t.ai.welcome]);

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || thinking) return;

    const userMsg: AiChatMessage = {
      id: crypto.randomUUID(),
      role: 'user',
      content: trimmed,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setThinking(true);

    try {
      const reply = await aiChefApi.askChef({ recipe, question: trimmed, lang });
      setMessages((prev) => [...prev, reply]);
    } finally {
      setThinking(false);
    }
  };

  // Triggered when user clicks a 1-tap quick prompt inside the recipe page
  useEffect(() => {
    if (externalPrompt && externalPrompt.id !== lastHandledPromptId.current) {
      lastHandledPromptId.current = externalPrompt.id;
      onOpenChange(true);
      void sendMessage(externalPrompt.text);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalPrompt]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, thinking, open]);

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => onOpenChange(true)}
        className="fixed bottom-6 right-6 z-50 flex items-center gap-2.5 rounded-full bg-[#1C1917] px-5 py-3.5 text-sm font-semibold text-[#FAF7F2] shadow-xl transition hover:-translate-y-0.5 hover:bg-[#C84B31] cursor-pointer"
      >
        <ChefHat className="h-5 w-5" />
        <span>{t.ai.title}</span>
        <span className="flex h-2 w-2 rounded-full bg-[#4ADE80]" />
      </button>
    );
  }

  return (
    <aside className="fixed bottom-5 right-5 z-50 flex h-[540px] max-h-[82vh] w-[380px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-3xl border border-[#E6DDD0] bg-white shadow-2xl">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[#E6DDD0] bg-[#1C1917] px-4 py-3.5 text-[#FAF7F2]">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#C84B31]">
            <ChefHat className="h-5 w-5 text-white" />
          </span>
          <div className="min-w-0">
            <h3 className="font-sans text-sm font-semibold leading-tight text-white">
              {t.ai.title}
            </h3>
            <p className="truncate text-[13px] text-[#D6CBBC]">
              {t.ai.contextBadge}: {recipe.title}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onOpenChange(false)}
          className="rounded-full p-1.5 text-[#D6CBBC] transition hover:bg-white/10 hover:text-white cursor-pointer"
          aria-label="Close AI Chef"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Messages */}
      <div className="flex-1 space-y-3 overflow-y-auto bg-[#FAF7F2] p-4">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-[85%] whitespace-pre-line rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                msg.role === 'user'
                  ? 'rounded-br-sm bg-[#C84B31] text-white'
                  : 'rounded-bl-sm border border-[#E6DDD0] bg-white text-[#1C1917]'
              }`}
            >
              {msg.content}
            </div>
          </div>
        ))}
        {thinking && (
          <div className="flex justify-start">
            <div className="inline-flex items-center gap-1.5 rounded-2xl border border-[#E6DDD0] bg-white px-3.5 py-2.5 text-xs text-[#78716C]">
              <Sparkles className="h-3.5 w-3.5 animate-pulse text-[#C84B31]" />
              <span>...</span>
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Compact Quick Prompt chips */}
      <div className="flex gap-1.5 overflow-x-auto border-t border-[#F2ECE1] bg-white px-3 py-2">
        {t.ai.quickPrompts.slice(0, 3).map((prompt) => (
          <button
            key={prompt}
            type="button"
            disabled={thinking}
            onClick={() => void sendMessage(prompt)}
            className="shrink-0 rounded-full border border-[#E6DDD0] bg-[#FAF7F2] px-2.5 py-1 text-[13px] font-medium text-[#57534E] transition hover:border-[#C84B31] hover:text-[#C84B31] disabled:opacity-50 cursor-pointer"
          >
            {prompt}
          </button>
        ))}
      </div>

      {/* Input form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendMessage(input);
        }}
        className="flex items-center gap-2 border-t border-[#E6DDD0] bg-white p-3"
      >
        <div className="relative flex-1">
          <MessageCircle className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A8A29E]" />
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={t.ai.placeholder}
            className="w-full rounded-full border border-[#E6DDD0] bg-[#FAF7F2] py-2 pl-9 pr-3 text-xs text-[#1C1917] placeholder:text-[#A8A29E] focus:border-[#C84B31] focus:bg-white focus:outline-none"
          />
        </div>
        <button
          type="submit"
          disabled={!input.trim() || thinking}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#C84B31] text-white transition hover:bg-[#A63A24] disabled:opacity-40 cursor-pointer"
          aria-label={t.ai.send}
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </aside>
  );
}
