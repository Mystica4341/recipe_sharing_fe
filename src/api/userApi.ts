import { axiosClient } from './axiosClient';
import type { User, UserRole } from '../types/models';

export interface CreateUserPayload {
  email: string;
  username: string;
  passwordHash: string;
  displayName: string;
  avatarUrl?: string | null;
  bio?: string | null;
  phoneNumber?: string | null;
  role?: UserRole;
}

export const userApi = {
  async getAll(includeDeleted = false): Promise<User[]> {
    const { data } = await axiosClient.get<User[]>('/users', {
      params: { includeDeleted },
    });
    return data;
  },

  async getById(id: string, includeDeleted = false): Promise<User> {
    const { data } = await axiosClient.get<User>(`/users/${id}`, {
      params: { includeDeleted },
    });
    return data;
  },

  async create(payload: CreateUserPayload): Promise<User> {
    const { data } = await axiosClient.post<User>('/users', payload);
    return data;
  },

  async updateProfile(
    id: string,
    payload: {
      displayName?: string;
      bio?: string | null;
      avatarUrl?: string | null;
      phoneNumber?: string | null;
    },
  ): Promise<User> {
    const { data } = await axiosClient.patch<User>(`/users/${id}/profile`, payload);
    return data;
  },

  async updateAvatar(id: string, avatarUrl: string | null): Promise<User> {
    const { data } = await axiosClient.patch<User>(`/users/${id}/avatar`, { avatarUrl });
    return data;
  },

  async changeRole(id: string, role: UserRole): Promise<User> {
    const { data } = await axiosClient.patch<User>(`/users/${id}/role`, { role });
    return data;
  },

  async ban(id: string): Promise<User> {
    const { data } = await axiosClient.patch<User>(`/users/${id}/ban`);
    return data;
  },

  async unban(id: string): Promise<User> {
    const { data } = await axiosClient.patch<User>(`/users/${id}/unban`);
    return data;
  },

  async softDelete(id: string): Promise<User> {
    const { data } = await axiosClient.delete<User>(`/users/${id}`);
    return data;
  },

  async restore(id: string): Promise<User> {
    const { data } = await axiosClient.patch<User>(`/users/${id}/restore`);
    return data;
  },
};
