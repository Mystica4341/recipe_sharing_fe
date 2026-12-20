import { axiosClient } from './axiosClient';
import type { AppNotification, NotificationType } from '../types/models';

export const notificationApi = {
  async send(payload: {
    userId: string;
    type: NotificationType;
    title: string;
    message: string;
    referenceId?: string | null;
  }): Promise<AppNotification> {
    const { data } = await axiosClient.post<AppNotification>('/notifications', payload);
    return data;
  },

  async broadcast(payload: {
    type: NotificationType;
    title: string;
    message: string;
    referenceId?: string | null;
  }): Promise<AppNotification[]> {
    const { data } = await axiosClient.post<AppNotification[]>('/notifications/broadcast', payload);
    return data;
  },

  async getByUser(userId: string, onlyUnread = false): Promise<AppNotification[]> {
    const { data } = await axiosClient.get<AppNotification[]>(`/notifications/user/${userId}`, {
      params: { onlyUnread },
    });
    return data;
  },

  async countUnread(userId: string): Promise<number> {
    const { data } = await axiosClient.get<{ userId: string; unreadCount: number }>(
      `/notifications/user/${userId}/unread-count`,
    );
    return data.unreadCount;
  },

  async markAsRead(id: string, userId: string): Promise<AppNotification> {
    const { data } = await axiosClient.patch<AppNotification>(
      `/notifications/${id}/read`,
      undefined,
      { params: { userId } },
    );
    return data;
  },

  async markAsUnread(id: string, userId: string): Promise<AppNotification> {
    const { data } = await axiosClient.patch<AppNotification>(
      `/notifications/${id}/unread`,
      undefined,
      { params: { userId } },
    );
    return data;
  },

  async markAllAsRead(userId: string): Promise<number> {
    const { data } = await axiosClient.patch<{ userId: string; markedCount: number }>(
      `/notifications/user/${userId}/read-all`,
    );
    return data.markedCount;
  },

  async remove(id: string, userId: string): Promise<void> {
    await axiosClient.delete(`/notifications/${id}`, { params: { userId } });
  },
};
