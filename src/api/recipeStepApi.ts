import { axiosClient } from './axiosClient';
import type { RecipeStep } from '../types/models';

export const recipeStepApi = {
  async getByRecipeId(recipeId: string): Promise<RecipeStep[]> {
    const { data } = await axiosClient.get<RecipeStep[]>(`/recipes/${recipeId}/steps`);
    return data;
  },

  async add(
    recipeId: string,
    payload: {
      stepNumber?: number;
      stepLabel?: string | null;
      instruction: string;
      imageUrl?: string | null;
    },
  ): Promise<RecipeStep> {
    const { data } = await axiosClient.post<RecipeStep>(`/recipes/${recipeId}/steps`, payload);
    return data;
  },

  async update(
    recipeId: string,
    id: string,
    payload: {
      stepNumber?: number;
      stepLabel?: string | null;
      instruction?: string;
      imageUrl?: string | null;
    },
  ): Promise<RecipeStep> {
    const { data } = await axiosClient.patch<RecipeStep>(
      `/recipes/${recipeId}/steps/${id}`,
      payload,
    );
    return data;
  },

  async reorder(recipeId: string, stepIds: string[]): Promise<RecipeStep[]> {
    const { data } = await axiosClient.patch<RecipeStep[]>(`/recipes/${recipeId}/steps/reorder`, {
      stepIds,
    });
    return data;
  },

  async remove(recipeId: string, id: string): Promise<void> {
    await axiosClient.delete(`/recipes/${recipeId}/steps/${id}`);
  },
};
