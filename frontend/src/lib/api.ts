import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import { useAuthStore } from '@/store/auth';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';

export const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json'
  },
  timeout: 30000
});

api.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const accessToken = useAuthStore.getState().accessToken;
    if (accessToken) {
      config.headers.Authorization = `Bearer ${accessToken}`;
    }
    config.headers['X-Request-ID'] = generateRequestId();
    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as InternalAxiosRequestConfig & {
      _retry?: boolean;
      _rateRetry?: number;
    };

    if (error.response?.status === 429) {
      originalRequest._rateRetry = (originalRequest._rateRetry || 0) + 1;
      if (originalRequest._rateRetry <= 2) {
        const header = error.response.headers?.['retry-after'];
        const retryAfterSec = parseInt(String(header ?? '1'), 10) || 1;
        const base = Math.min(Math.max(retryAfterSec, 1) * 1000, 8000);
        const delay = base * Math.pow(2, originalRequest._rateRetry - 1);
        await new Promise((resolve) => setTimeout(resolve, delay));
        return api(originalRequest);
      }
    }

    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;
      
      try {
        const refreshToken = useAuthStore.getState().refreshToken;
        if (!refreshToken) {
          useAuthStore.getState().logout();
          window.location.href = '/login';
          return Promise.reject(error);
        }
        
        const response = await axios.post(`${API_URL}/auth/refresh`, { refreshToken });
        const { accessToken, refreshToken: newRefreshToken } = response.data.data;
        
        useAuthStore.getState().login(
          useAuthStore.getState().user!,
          accessToken,
          newRefreshToken
        );
        
        originalRequest.headers.Authorization = `Bearer ${accessToken}`;
        return api(originalRequest);
      } catch {
        useAuthStore.getState().logout();
        window.location.href = '/login';
        return Promise.reject(error);
      }
    }
    
    return Promise.reject(error);
  }
);

function generateRequestId(): string {
  return `req_${Date.now()}_${Math.random().toString(36).substring(2, 15)}`;
}

export const payrollApi = axios.create({
  baseURL: process.env.NEXT_PUBLIC_PAYROLL_URL || 'http://localhost:8001/api',
  headers: { 'Content-Type': 'application/json' },
  timeout: 30000
});

export const analyticsApi = axios.create({
  baseURL: process.env.NEXT_PUBLIC_ANALYTICS_URL || 'http://localhost:8002/api',
  headers: { 'Content-Type': 'application/json' },
  timeout: 30000
});