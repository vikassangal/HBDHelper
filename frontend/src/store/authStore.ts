import { create } from 'zustand';
import { authApi, User } from '../api/endpoints';
import { tokenStore } from '../utils/tokenStore';
import { setUnauthorizedHandler } from '../api/client';

interface AuthState {
  user: User | null;
  status: 'idle' | 'loading' | 'authenticated' | 'unauthenticated';
  hydrate: () => Promise<void>;
  loginEmail: (email: string, password: string) => Promise<void>;
  loginPin: (identifier: string, pin: string) => Promise<void>;
  register: (email: string, password: string, name: string) => Promise<void>;
  loginWithGoogleSession: (session_id: string) => Promise<void>;
  logout: () => Promise<void>;
}

export const useAuth = create<AuthState>((set, get) => ({
  user: null,
  status: 'idle',

  hydrate: async () => {
    set({ status: 'loading' });
    const token = await tokenStore.get();
    if (!token) { set({ status: 'unauthenticated', user: null }); return; }
    try {
      const me = await authApi.me();
      set({ user: me, status: 'authenticated' });
    } catch {
      await tokenStore.clear();
      set({ status: 'unauthenticated', user: null });
    }
  },

  loginEmail: async (email, password) => {
    const res = await authApi.loginEmail(email, password);
    await tokenStore.set(res.access_token);
    set({ user: res.user, status: 'authenticated' });
  },

  loginPin: async (identifier, pin) => {
    const res = await authApi.loginPin(identifier, pin);
    await tokenStore.set(res.access_token);
    set({ user: res.user, status: 'authenticated' });
  },

  register: async (email, password, name) => {
    const res = await authApi.register(email, password, name);
    await tokenStore.set(res.access_token);
    set({ user: res.user, status: 'authenticated' });
  },

  loginWithGoogleSession: async (session_id) => {
    const res = await authApi.googleSession(session_id);
    await tokenStore.set(res.access_token);
    set({ user: res.user, status: 'authenticated' });
  },

  logout: async () => {
    try { await authApi.logout(); } catch {}
    await tokenStore.clear();
    set({ user: null, status: 'unauthenticated' });
  },
}));

// Hook the 401 handler once at module load
setUnauthorizedHandler(() => {
  useAuth.setState({ user: null, status: 'unauthenticated' });
});
