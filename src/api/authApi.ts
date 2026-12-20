import { axiosClient } from './axiosClient';
import type { AuthResponse, User } from '../types/models';

export const authApi = {
  async login(payload: { identifier: string; password: string }): Promise<AuthResponse> {
    const { data } = await axiosClient.post<AuthResponse>('/auth/login', payload);
    return data;
  },

  async loginWithGoogle(idToken: string): Promise<AuthResponse> {
    const { data } = await axiosClient.post<AuthResponse>('/auth/google', { idToken });
    return data;
  },

  async register(payload: {
    email: string;
    username: string;
    displayName: string;
    password: string;
  }): Promise<AuthResponse> {
    const { data } = await axiosClient.post<AuthResponse>('/auth/register', payload);
    return data;
  },

  async me(): Promise<User> {
    const { data } = await axiosClient.get<User>('/auth/me');
    return data;
  },

  async changePassword(payload: {
    currentPassword: string;
    newPassword: string;
  }): Promise<void> {
    await axiosClient.patch('/auth/password', payload);
  },
};
