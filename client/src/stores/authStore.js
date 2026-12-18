import { create } from "zustand";
import { persist } from "zustand/middleware";

export const useAuthStore = create(
    persist(
        (set) => ({
            user: null,
            token: null,
            login: (user, token) => set({ user, token }),
            logout: () => set({ user: null, token: null })
        }),
        {
            name: "waitwise-auth",
            partialize: (state) => ({
                user: state.user,
                token: state.token
            })
        }
    )
);
