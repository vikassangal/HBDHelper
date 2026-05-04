import { create } from 'zustand';

export type ToastKind = 'success' | 'error' | 'info' | 'warning';
export interface Toast { id: string; kind: ToastKind; message: string; }

interface ToastState {
  items: Toast[];
  show: (kind: ToastKind, message: string) => void;
  dismiss: (id: string) => void;
}

export const useToastStore = create<ToastState>((set, get) => ({
  items: [],
  show: (kind, message) => {
    const id = `t_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    set({ items: [...get().items, { id, kind, message }] });
    setTimeout(() => get().dismiss(id), 3500);
  },
  dismiss: (id) => set({ items: get().items.filter((t) => t.id !== id) }),
}));

export const toast = {
  success: (m: string) => useToastStore.getState().show('success', m),
  error: (m: string) => useToastStore.getState().show('error', m),
  info: (m: string) => useToastStore.getState().show('info', m),
  warning: (m: string) => useToastStore.getState().show('warning', m),
};
