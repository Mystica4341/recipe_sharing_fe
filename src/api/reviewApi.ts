import { axiosClient } from './axiosClient';
import type { Review, ReviewRatingSummary } from '../types/models';

export const reviewApi = {
  async create(payload: {
    userId: string;
    recipeId: string;
    rating: number;
    comment?: string | null;
  }): Promise<Review> {
    const { data } = await axiosClient.post<Review>('/reviews', payload);
    return data;
  },

  async getByRecipe(recipeId: string, includeHidden = false): Promise<Review[]> {
    const { data } = await axiosClient.get<Review[]>(`/reviews/recipe/${recipeId}`, {
      params: { includeHidden },
    });
    return data;
  },

  async getSummary(recipeId: string): Promise<ReviewRatingSummary> {
    const { data } = await axiosClient.get<ReviewRatingSummary>(
      `/reviews/recipe/${recipeId}/summary`,
    );
    return data;
  },

  async getByUser(userId: string): Promise<Review[]> {
    const { data } = await axiosClient.get<Review[]>(`/reviews/user/${userId}`);
    return data;
  },

  async update(
    id: string,
    payload: { userId: string; rating?: number; comment?: string | null },
  ): Promise<Review> {
    const { data } = await axiosClient.patch<Review>(`/reviews/${id}`, payload);
    return data;
  },

  async hide(id: string): Promise<Review> {
    const { data } = await axiosClient.patch<Review>(`/reviews/${id}/hide`);
    return data;
  },

  async show(id: string): Promise<Review> {
    const { data } = await axiosClient.patch<Review>(`/reviews/${id}/show`);
    return data;
  },

  async softDelete(id: string, userId: string, isAdmin = false): Promise<Review> {
    const { data } = await axiosClient.delete<Review>(`/reviews/${id}`, {
      params: { userId, isAdmin },
    });
    return data;
  },

  async restore(id: string): Promise<Review> {
    const { data } = await axiosClient.patch<Review>(`/reviews/${id}/restore`);
    return data;
  },
};
