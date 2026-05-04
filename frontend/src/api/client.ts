import axios, { AxiosError, AxiosInstance, AxiosRequestConfig } from 'axios';
import { tokenStore } from '../utils/tokenStore';

const RAW_BASE = process.env.EXPO_PUBLIC_BACKEND_URL || '';
const API_BASE = RAW_BASE ? `${RAW_BASE.replace(/\/$/, '')}/api` : '/api';

export interface ApiError {
  status: number;
  message: string;
  raw?: any;
}

export function formatApiError(err: unknown): ApiError {
  const ax = err as AxiosError<any>;
  if (ax?.isAxiosError) {
    const status = ax.response?.status ?? 0;
    const detail = ax.response?.data?.detail ?? ax.response?.data?.message ?? ax.message;
    let message: string;
    if (Array.isArray(detail)) {
      message = detail.map((e: any) => (typeof e?.msg === 'string' ? e.msg : JSON.stringify(e))).join(', ');
    } else if (typeof detail === 'string') {
      message = detail;
    } else if (detail && typeof detail === 'object') {
      message = detail.msg || JSON.stringify(detail);
    } else {
      message = ax.message || 'Network error';
    }
    return { status, message, raw: ax.response?.data };
  }
  return { status: 0, message: (err as Error)?.message || 'Unknown error' };
}

let onUnauthorized: (() => void) | null = null;
export function setUnauthorizedHandler(fn: () => void) { onUnauthorized = fn; }

export const api: AxiosInstance = axios.create({
  baseURL: API_BASE,
  timeout: 20000,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use(async (config) => {
  const token = await tokenStore.get();
  if (token) {
    config.headers = config.headers || {};
    (config.headers as any).Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (res) => res,
  async (err: AxiosError) => {
    if (err.response?.status === 401) {
      await tokenStore.clear();
      if (onUnauthorized) onUnauthorized();
    }
    return Promise.reject(err);
  },
);

export async function apiGet<T>(path: string, config?: AxiosRequestConfig): Promise<T> {
  const r = await api.get<T>(path, config);
  return r.data;
}
export async function apiPost<T>(path: string, body?: any, config?: AxiosRequestConfig): Promise<T> {
  const r = await api.post<T>(path, body, config);
  return r.data;
}
export async function apiPut<T>(path: string, body?: any): Promise<T> {
  const r = await api.put<T>(path, body);
  return r.data;
}
export async function apiDelete<T>(path: string): Promise<T> {
  const r = await api.delete<T>(path);
  return r.data;
}
