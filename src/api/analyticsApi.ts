import { axiosClient } from './axiosClient';
import type { AnalyticsRange, DashboardAnalytics } from '../types/models';

export const analyticsApi = {
  async getDashboard(range: AnalyticsRange = '7d'): Promise<DashboardAnalytics> {
    const { data } = await axiosClient.get<DashboardAnalytics>('/analytics/dashboard', {
      params: { range },
    });
    return data;
  },
};
