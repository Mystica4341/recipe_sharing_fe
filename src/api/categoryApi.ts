import { axiosClient } from './axiosClient';
import type { Category } from '../types/models';

export const categoryApi = {
  async getAll(): Promise<Category[]> {
    const { data } = await axiosClient.get<Category[]>('/categories');
    return data;
  },

  async getById(id: string): Promise<Category> {
    const { data } = await axiosClient.get<Category>(`/categories/${id}`);
    return data;
  },

  async getBySlug(slug: string): Promise<Category> {
    const { data } = await axiosClient.get<Category>(`/categories/slug/${slug}`);
    return data;
  },

  async create(payload: {
    name: string;
    slug?: string;
    description?: string | null;
  }): Promise<Category> {
    const { data } = await axiosClient.post<Category>('/categories', payload);
    return data;
  },

  async update(
    id: string,
    payload: { name?: string; slug?: string; description?: string | null },
  ): Promise<Category> {
    const { data } = await axiosClient.patch<Category>(`/categories/${id}`, payload);
    return data;
  },

  async remove(id: string): Promise<void> {
    await axiosClient.delete(`/categories/${id}`);
  },
};
