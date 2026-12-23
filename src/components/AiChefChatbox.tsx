import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ChefHat,
  MessageCircle,
  RefreshCw,
  RotateCcw,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { aiChefApi, getErrorMessage } from '../api';
import { useLanguage } from '../context/LanguageContext';
import type {
  AiChatHistoryTurn,
  AiChatMessage,
  AiChefSource,
  Recipe,
} from '../types/models';
import { MarkdownMessage } from './MarkdownMessage';

const MAX_QUESTION_LENGTH = 600;
const MAX_HISTORY_TURNS = 8;

interface AiChefChatboxProps {
  recipe: Recipe;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  externalPrompt?: { id: number; text: string } | null;
}

interface QuotaState {
  remaining: number;
  limit: number;
  source: AiChefSource;
  model: string;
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
  const [errorBanner, setErrorBanner] = useState<{
    message: string;
    retryQuestion: string;
  } | null>(null);
  const [quota, setQuota] = useState<QuotaState | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const lastHandledPromptId = useRef<number | null>(null);
  const messagesRef = useRef<AiChatMessage[]>([]);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  const buildWelcomeMessage = (): AiChatMessage => ({
    id: `welcome-${recipe.id}`,
    role: 'assistant',
    content: t.ai.welcome,
    createdAt: new Date().toISOString(),
  });

  // Reset welcome message whenever recipe or language changes
  useEffect(() => {
    setMessages([buildWelcomeMessage()]);
    setErrorBanner(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recipe.id, t.ai.welcome]);

  const buildHistoryPayload = (currentMessages: AiChatMessage[]): AiChatHistoryTurn[] =>
    currentMessages
      .filter((msg) => !msg.id.startsWith('welcome-'))
      .slice(-MAX_HISTORY_TURNS)
      .map((msg) => ({
        role: msg.role,
        content: msg.content,
      }));

  const sendMessage = async (text: string, options?: { isRetry?: boolean }) => {
    const trimmed = text.trim();
    if (!trimmed || thinking) return;

    setErrorBanner(null);

    const priorMessages = messagesRef.current;
    const history = options?.isRetry
      ? buildHistoryPayload(priorMessages.slice(0, -1))
      : buildHistoryPayload(priorMessages);

    if (!options?.isRetry) {
      const userMsg: AiChatMessage = {
        id: crypto.randomUUID(),
        role: 'user',
        content: trimmed,
        createdAt: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, userMsg]);
      setInput('');
    }

    setThinking(true);

    try {
      const { message, meta } = await aiChefApi.askChef({
        recipeId: recipe.id,
        question: trimmed,
        lang,
        history,
      });
      setMessages((prev) => [...prev, message]);
      setQuota({
        remaining: meta.remainingQuota,
        limit: meta.quotaLimit,
        source: meta.source,
        model: meta.model,
      });
    } catch (error) {
      setErrorBanner({
        message: getErrorMessage(error) || t.ai.errorFallback,
        retryQuestion: trimmed,
      });
    } finally {
      setThinking(false);
    }
  };

  const handleResetChat = () => {
    if (thinking) return;
    setMessages([buildWelcomeMessage()]);
    setErrorBanner(null);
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
  }, [messages, thinking, errorBanner, open]);

  const hasConversation = messages.some((m) => !m.id.startsWith('welcome-'));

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
    <aside className="fixed bottom-5 right-5 z-50 flex h-[560px] max-h-[84vh] w-[400px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-3xl border border-[#E6DDD0] bg-white shadow-2xl">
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
        <div className="flex items-center gap-1 shrink-0">
          {hasConversation && (
            <button
              type="button"
              disabled={thinking}
              onClick={handleResetChat}
              title={t.ai.resetChat}
              aria-label={t.ai.resetChat}
              className="rounded-full p-1.5 text-[#D6CBBC] transition hover:bg-white/10 hover:text-white disabled:opacity-40 cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="rounded-full p-1.5 text-[#D6CBBC] transition hover:bg-white/10 hover:text-white cursor-pointer"
            aria-label="Close AI Chef"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 space-y-3 overflow-y-auto bg-[#FAF7F2] p-4">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                msg.role === 'user'
                  ? 'whitespace-pre-line rounded-br-sm bg-[#C84B31] text-white'
                  : 'rounded-bl-sm border border-[#E6DDD0] bg-white text-[#1C1917]'
              }`}
            >
              {msg.role === 'assistant' ? (
                <MarkdownMessage content={msg.content} />
              ) : (
                msg.content
              )}
            </div>
          </div>
        ))}
        {thinking && (
          <div className="flex justify-start">
            <div className="inline-flex items-center gap-1.5 rounded-2xl border border-[#E6DDD0] bg-white px-3.5 py-2.5 text-xs text-[#78716C]">
              <Sparkles className="h-3.5 w-3.5 animate-pulse text-[#C84B31]" />
              <span>{t.ai.thinking}</span>
            </div>
          </div>
        )}
        {errorBanner && !thinking && (
          <div className="rounded-2xl border border-[#F5C2B8] bg-[#FFF5F2] p-3 text-xs text-[#9A3412]">
            <div className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#C84B31]" />
              <p className="flex-1 leading-snug">{errorBanner.message}</p>
            </div>
            <div className="mt-2 flex justify-end">
              <button
                type="button"
                onClick={() =>
                  void sendMessage(errorBanner.retryQuestion, { isRetry: true })
                }
                className="inline-flex items-center gap-1.5 rounded-full border border-[#E6DDD0] bg-white px-3 py-1 text-[13px] font-medium text-[#1C1917] transition hover:border-[#C84B31] hover:text-[#C84B31] cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                {t.ai.retry}
              </button>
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
        className="border-t border-[#E6DDD0] bg-white px-3 pt-2.5 pb-2"
      >
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <MessageCircle className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A8A29E]" />
            <input
              type="text"
              value={input}
              maxLength={MAX_QUESTION_LENGTH}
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
        </div>

        {/* Subtle status footer */}
        <div className="mt-1.5 flex items-center justify-between px-1 text-[12px] text-[#78716C]">
          <span>
            {quota
              ? quota.source === 'gemini'
                ? `${t.ai.modeGemini} · ${quota.model}`
                : t.ai.modeFallback
              : t.ai.modeGemini}
          </span>
          <div className="flex items-center gap-2">
            {input.length > 480 && (
              <span className="text-[#C84B31]">
                {input.length}/{MAX_QUESTION_LENGTH}
              </span>
            )}
            {quota && (
              <span>
                {t.ai.remainingQuota}: {quota.remaining}/{quota.limit}
              </span>
            )}
          </div>
        </div>
      </form>
    </aside>
  );
}
