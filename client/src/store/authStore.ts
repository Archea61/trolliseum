import { create } from 'zustand';
import api from '../api';
import { refreshSocket } from '../api/socket';

export interface User {
  id: string;
  username: string;
  email: string;
  eloRating: number;
  role: 'USER' | 'ADMIN' | 'MODERATOR';
  isBanned?: boolean;
  isMuted?: boolean;
}

interface AuthState {
  token: string | null;
  user: User | null;
  login: (email: string, password: string) => Promise<void>;
  register: (username: string, email: string, password: string) => Promise<void>;
  loadMe: () => Promise<void>;
  logout: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  token: localStorage.getItem('token'),
  user: null,

  login: async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password });
    localStorage.setItem('token', data.token);
    set({ token: data.token, user: data.user });
    refreshSocket();
  },

  register: async (username, email, password) => {
    const { data } = await api.post('/auth/register', { username, email, password });
    localStorage.setItem('token', data.token);
    set({ token: data.token, user: data.user });
    refreshSocket();
  },

  loadMe: async () => {
    try {
      const { data } = await api.get('/auth/me');
      set({ user: data });
      refreshSocket();
    } catch {
      set({ token: null, user: null });
      localStorage.removeItem('token');
      refreshSocket();
    }
  },

  logout: () => {
    localStorage.removeItem('token');
    set({ token: null, user: null });
    refreshSocket();
  },
}));
