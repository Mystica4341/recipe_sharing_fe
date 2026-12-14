import axios, { AxiosError, type AxiosInstance, type InternalAxiosRequestConfig } from 'axios';

export interface ApiError {
  status: number;
  message: string;
  raw?: unknown;
}

const BASE_URL = import.meta.env.VITE_API_URL || '/api';

/**
 * Central Axios HTTP agent for all Recipe Sharing API services.
 * Handles base URL, auth token injection (ready for JWT), and standardized error extraction.
 */
export const axiosClient: AxiosInstance = axios.create({
  baseURL: BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

axiosClient.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = localStorage.getItem('access_token');
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error: unknown) => Promise.reject(error),
);

axiosClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError<{ message?: string | string[] }>) => {
    const status = error.response?.status ?? 0;
    const rawMsg = error.response?.data?.message;
    const message = Array.isArray(rawMsg)
      ? rawMsg.join(', ')
      : (rawMsg ?? error.message ?? 'Network error occurred');

    const normalized: ApiError = {
      status,
      message,
      raw: error.response?.data,
    };
    return Promise.reject(normalized);
  },
);

export function getErrorMessage(error: unknown, fallback = 'Something went wrong'): string {
  if (typeof error === 'object' && error !== null && 'message' in error) {
    const msg = (error as { message?: unknown }).message;
    if (typeof msg === 'string' && msg.trim().length > 0) {
      return msg;
    }
  }
  return fallback;
}
