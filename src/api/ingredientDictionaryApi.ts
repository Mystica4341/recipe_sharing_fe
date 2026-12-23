import { axiosClient } from './axiosClient';
import type { IngredientDictionaryItem } from '../types/models';

export const ingredientDictionaryApi = {
  async getAll(params?: {
    q?: string;
    category?: string;
    limit?: number;
  }): Promise<IngredientDictionaryItem[]> {
    const { data } = await axiosClient.get<IngredientDictionaryItem[]>('/ingredients', {
      params,
    });
    return data;
  },

  async create(payload: {
    name: string;
    category?: string | null;
    defaultUnit?: string;
  }): Promise<IngredientDictionaryItem> {
    const { data } = await axiosClient.post<IngredientDictionaryItem>('/ingredients', payload);
    return data;
  },

  async update(
    id: string,
    payload: { name?: string; category?: string | null; defaultUnit?: string },
  ): Promise<IngredientDictionaryItem> {
    const { data } = await axiosClient.patch<IngredientDictionaryItem>(
      `/ingredients/${id}`,
      payload,
    );
    return data;
  },

  async remove(id: string): Promise<void> {
    await axiosClient.delete(`/ingredients/${id}`);
  },
};
