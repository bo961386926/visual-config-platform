import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { apiClient } from '../api/client';

interface User {
  id: string;
  username: string;
  email?: string;
  role: string;
  tenantId: string;
}

interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => void;
  checkAuth: () => Promise<void>;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      token: null,
      isAuthenticated: false,

      login: async (username: string, password: string) => {
        try {
          const response = await apiClient.post('/api/auth/login', { username, password });
          const { token, user } = response.data;
          
          set({ user, token, isAuthenticated: true });
          apiClient.setToken(token);
        } catch (error) {
          throw error;
        }
      },

      logout: () => {
        set({ user: null, token: null, isAuthenticated: false });
        apiClient.setToken(null);
      },

      checkAuth: async () => {
        const token = get().token;
        if (!token) return;
        
        try {
          apiClient.setToken(token);
          const response = await apiClient.get('/api/auth/me');
          set({ user: response.data, isAuthenticated: true });
        } catch {
          set({ user: null, token: null, isAuthenticated: false });
        }
      },
    }),
    {
      name: 'visualforge-auth',
    }
  )
);
