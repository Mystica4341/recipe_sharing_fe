import { axiosClient } from './axiosClient';
import type {
  PaginatedRecipes,
  Recipe,
  RecipeDifficulty,
  RecipeStatus,
} from '../types/models';

export interface SearchRecipesParams {
  keyword?: string;
  category?: string;
  tag?: string;
  authorId?: string;
  difficulty?: RecipeDifficulty | '';
  region?: string;
  minCookingTime?: number;
  maxCookingTime?: number;
  status?: RecipeStatus;
  includeDeleted?: boolean;
  sortBy?: 'latest' | 'mostViewed' | 'cookingTime';
  page?: number;
  limit?: number;
}

export interface CreateRecipePayload {
  title: string;
  slug?: string;
  description: string;
  thumbnailUrl?: string | null;
  videoUrl?: string | null;
  cookingTimeMinutes: number;
  difficulty?: RecipeDifficulty;
  servings: number;
  region?: string | null;
  categories?: string[];
  tags?: string[];
  ingredients?: Array<{ name: string; amount: number; unit: string }>;
  steps?: Array<{ stepNumber: number; instruction: string; imageUrl?: string | null }>;
  authorId: string;
}

export interface UpdateRecipePayload {
  title?: string;
  slug?: string;
  description?: string;
  thumbnailUrl?: string | null;
  videoUrl?: string | null;
  cookingTimeMinutes?: number;
  difficulty?: RecipeDifficulty;
  servings?: number;
  region?: string | null;
  categories?: string[];
  tags?: string[];
}

export const recipeApi = {
  async search(params: SearchRecipesParams = {}): Promise<PaginatedRecipes> {
    const cleaned = Object.fromEntries(
      Object.entries(params).filter(([, value]) => value !== undefined && value !== ''),
    );
    const { data } = await axiosClient.get<PaginatedRecipes>('/recipes/search', {
      params: cleaned,
    });
    return data;
  },

  async getAll(includeDeleted = false): Promise<Recipe[]> {
    const { data } = await axiosClient.get<Recipe[]>('/recipes', {
      params: { includeDeleted },
    });
    return data;
  },

  async getTopViewed(limit = 5): Promise<Recipe[]> {
    const { data } = await axiosClient.get<Recipe[]>('/recipes/top', {
      params: { limit },
    });
    return data;
  },

  async getById(
    id: string,
    options?: { includeDeleted?: boolean; onlyPublished?: boolean; incrementView?: boolean },
  ): Promise<Recipe> {
    const { data } = await axiosClient.get<Recipe>(`/recipes/${id}`, { params: options });
    return data;
  },

  async getBySlug(
    slug: string,
    options?: { onlyPublished?: boolean; incrementView?: boolean },
  ): Promise<Recipe> {
    const { data } = await axiosClient.get<Recipe>(`/recipes/slug/${slug}`, { params: options });
    return data;
  },

  async create(payload: CreateRecipePayload): Promise<Recipe> {
    const { data } = await axiosClient.post<Recipe>('/recipes', payload);
    return data;
  },

  async update(id: string, payload: UpdateRecipePayload): Promise<Recipe> {
    const { data } = await axiosClient.patch<Recipe>(`/recipes/${id}`, payload);
    return data;
  },

  async publish(id: string): Promise<Recipe> {
    const { data } = await axiosClient.patch<Recipe>(`/recipes/${id}/publish`);
    return data;
  },

  async hide(id: string): Promise<Recipe> {
    const { data } = await axiosClient.patch<Recipe>(`/recipes/${id}/hide`);
    return data;
  },

  async moveToDraft(id: string): Promise<Recipe> {
    const { data } = await axiosClient.patch<Recipe>(`/recipes/${id}/draft`);
    return data;
  },

  async softDelete(id: string): Promise<Recipe> {
    const { data } = await axiosClient.delete<Recipe>(`/recipes/${id}`);
    return data;
  },

  async restore(id: string): Promise<Recipe> {
    const { data } = await axiosClient.patch<Recipe>(`/recipes/${id}/restore`);
    return data;
  },
};
