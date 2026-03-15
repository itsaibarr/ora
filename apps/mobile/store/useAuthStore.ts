import { create } from "zustand";

interface AuthState {
  user: null | { id: string };
  loading: boolean;
  initialize: () => Promise<void>;
}

export const useAuthStore = create<AuthState>(() => ({
  user: null,
  loading: true,
  initialize: async () => {},
}));
