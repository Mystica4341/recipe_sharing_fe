import { axiosClient } from './axiosClient';
import type { Tag } from '../types/models';

export const tagApi = {
  async getAll(): Promise<Tag[]> {
    const { data } = await axiosClient.get<Tag[]>('/tags');
    return data;
  },

  async create(payload: { name: string; slug?: string }): Promise<Tag> {
    const { data } = await axiosClient.post<Tag>('/tags', payload);
    return data;
  },

  async update(id: string, payload: { name?: string; slug?: string }): Promise<Tag> {
    const { data } = await axiosClient.patch<Tag>(`/tags/${id}`, payload);
    return data;
  },

  async remove(id: string): Promise<void> {
    await axiosClient.delete(`/tags/${id}`);
  },
};
