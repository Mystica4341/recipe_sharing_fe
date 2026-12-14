import { axiosClient } from './axiosClient';
import type { Bookmark } from '../types/models';

export const bookmarkApi = {
  async create(payload: {
    userId: string;
    recipeId: string;
    note?: string | null;
  }): Promise<Bookmark> {
    const { data } = await axiosClient.post<Bookmark>('/bookmarks', payload);
    return data;
  },

  async getByUser(userId: string): Promise<Bookmark[]> {
    const { data } = await axiosClient.get<Bookmark[]>(`/bookmarks/user/${userId}`);
    return data;
  },

  async countByRecipe(recipeId: string): Promise<number> {
    const { data } = await axiosClient.get<{ recipeId: string; count: number }>(
      `/bookmarks/recipe/${recipeId}/count`,
    );
    return data.count;
  },

  async check(userId: string, recipeId: string): Promise<boolean> {
    const { data } = await axiosClient.get<{ bookmarked: boolean }>('/bookmarks/check', {
      params: { userId, recipeId },
    });
    return data.bookmarked;
  },

  async updateNote(id: string, userId: string, note: string | null): Promise<Bookmark> {
    const { data } = await axiosClient.patch<Bookmark>(`/bookmarks/${id}/note`, {
      userId,
      note,
    });
    return data;
  },

  async removeById(id: string, userId: string): Promise<void> {
    await axiosClient.delete(`/bookmarks/${id}`, { params: { userId } });
  },

  async removeByUserAndRecipe(userId: string, recipeId: string): Promise<void> {
    await axiosClient.delete('/bookmarks', { params: { userId, recipeId } });
  },
};
