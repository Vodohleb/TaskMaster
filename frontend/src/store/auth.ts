import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

import { authApi, usersApi } from "@/api/endpoints";
import { tokenStore } from "@/lib/tokens";
import type { LoginInput, RegisterInput, UserRead } from "@/types/api";

interface AuthState {
  user: UserRead | null;
  status: "idle" | "loading" | "authenticated" | "guest";
  login: (input: LoginInput) => Promise<UserRead>;
  register: (input: RegisterInput) => Promise<UserRead>;
  logout: () => void;
  setUser: (user: UserRead) => void;
  refreshProfile: () => Promise<UserRead | null>;
  bootstrap: () => Promise<void>;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      status: tokenStore.getAccess() ? "loading" : "guest",

      login: async (input) => {
        const result = await authApi.login(input);
        tokenStore.set(result);
        set({ user: result.user, status: "authenticated" });
        return result.user;
      },

      register: async (input) => {
        const result = await authApi.register(input);
        tokenStore.set(result);
        set({ user: result.user, status: "authenticated" });
        return result.user;
      },

      logout: () => {
        tokenStore.clear();
        set({ user: null, status: "guest" });
      },

      setUser: (user) => set({ user }),

      refreshProfile: async () => {
        if (!tokenStore.getAccess()) {
          set({ user: null, status: "guest" });
          return null;
        }
        try {
          const user = await usersApi.me();
          set({ user, status: "authenticated" });
          return user;
        } catch {
          return null;
        }
      },

      bootstrap: async () => {
        if (!tokenStore.getAccess()) {
          set({ user: null, status: "guest" });
          return;
        }
        set({ status: "loading" });
        const user = await get().refreshProfile();
        if (!user) {
          tokenStore.clear();
          set({ user: null, status: "guest" });
        }
      },
    }),
    {
      name: "tasker-auth",
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ user: state.user }),
    },
  ),
);
