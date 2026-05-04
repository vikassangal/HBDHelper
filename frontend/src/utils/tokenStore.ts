import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const KEY = 'hdb_auth_token';

// SecureStore is unavailable on web; fall back to localStorage.
export const tokenStore = {
  async get(): Promise<string | null> {
    if (Platform.OS === 'web') {
      try { return typeof localStorage !== 'undefined' ? localStorage.getItem(KEY) : null; } catch { return null; }
    }
    return await SecureStore.getItemAsync(KEY);
  },
  async set(token: string): Promise<void> {
    if (Platform.OS === 'web') {
      try { localStorage.setItem(KEY, token); } catch {}
      return;
    }
    await SecureStore.setItemAsync(KEY, token);
  },
  async clear(): Promise<void> {
    if (Platform.OS === 'web') {
      try { localStorage.removeItem(KEY); } catch {}
      return;
    }
    await SecureStore.deleteItemAsync(KEY);
  },
};
