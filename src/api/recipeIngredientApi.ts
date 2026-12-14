import { axiosClient } from './axiosClient';
import type { RecipeIngredient } from '../types/models';

export const recipeIngredientApi = {
  async getByRecipeId(recipeId: string): Promise<RecipeIngredient[]> {
    const { data } = await axiosClient.get<RecipeIngredient[]>(
      `/recipes/${recipeId}/ingredients`,
    );
    return data;
  },

  async add(
    recipeId: string,
    payload: { name: string; amount: number; unit: string },
  ): Promise<RecipeIngredient> {
    const { data } = await axiosClient.post<RecipeIngredient>(
      `/recipes/${recipeId}/ingredients`,
      payload,
    );
    return data;
  },

  async update(
    recipeId: string,
    id: string,
    payload: { name?: string; amount?: number; unit?: string },
  ): Promise<RecipeIngredient> {
    const { data } = await axiosClient.patch<RecipeIngredient>(
      `/recipes/${recipeId}/ingredients/${id}`,
      payload,
    );
    return data;
  },

  async remove(recipeId: string, id: string): Promise<void> {
    await axiosClient.delete(`/recipes/${recipeId}/ingredients/${id}`);
  },
};
