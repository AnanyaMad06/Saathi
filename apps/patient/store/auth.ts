import { create } from "zustand";
import * as api from "@/services/api";

type User = {
  id: string;
  name: string;
  email: string;
  role: string;
};

type AuthState = {
  user: User | null;
  ready: boolean;
  restoring: boolean;
  setUser: (u: User | null) => void;
  restore: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
};

export const useAuth = create<AuthState>((set) => ({
  user: null,
  ready: false,
  restoring: true,

  setUser: (u) => set({ user: u }),

  restore: async () => {
    set({ restoring: true });
    try {
      const token = await api.getToken();
      if (token) {
        const res = await api.getMe();
        set({ user: res.user as User, ready: true });
      } else {
        set({ user: null, ready: true });
      }
    } catch {
      await api.clearToken();
      set({ user: null, ready: true });
    } finally {
      set({ restoring: false });
    }
  },

  signIn: async (email, password) => {
    const res = await api.login(email, password);
    await api.saveToken(res.tokens.accessToken);
    set({ user: res.user as User, ready: true });
  },

  signOut: async () => {
    await api.clearToken();
    set({ user: null, ready: true });
  },
}));
