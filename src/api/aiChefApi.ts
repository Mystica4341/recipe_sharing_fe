import { axiosClient } from './axiosClient';
import type {
  AiChatHistoryTurn,
  AiChatMessage,
  AiChefResponse,
  AiChefSource,
} from '../types/models';
import type { Language } from '../i18n/translations';

export interface AiChefAskResult {
  message: AiChatMessage;
  meta: {
    model: string;
    source: AiChefSource;
    remainingQuota: number;
    quotaLimit: number;
    resetAfterSeconds: number;
    tokensUsed: number;
  };
}

export const aiChefApi = {
  async askChef(params: {
    recipeId: string;
    question: string;
    lang: Language;
    history?: AiChatHistoryTurn[];
  }): Promise<AiChefAskResult> {
    const { data } = await axiosClient.post<AiChefResponse>(
      '/ai/chat',
      {
        recipeId: params.recipeId,
        question: params.question,
        lang: params.lang,
        history: params.history ?? [],
      },
      { timeout: 30000 },
    );

    return {
      message: {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: data.reply,
        createdAt: data.createdAt,
        tokensUsed: data.tokensUsed,
        model: data.model,
        source: data.source,
      },
      meta: {
        model: data.model,
        source: data.source,
        remainingQuota: data.remainingQuota,
        quotaLimit: data.quotaLimit,
        resetAfterSeconds: data.resetAfterSeconds,
        tokensUsed: data.tokensUsed,
      },
    };
  },
};
