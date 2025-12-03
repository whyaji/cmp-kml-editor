import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface User {
  id: number;
  username: string;
  nama: string;
}

export interface TokenData {
  accessToken: string;
  accessTokenExpiredAt: string;
  refreshToken: string;
  refreshTokenExpiredAt: string;
}

interface AuthState {
  user: User | null;
  token: TokenData | null;
  isAuthenticated: boolean;
  setAuth: (user: User, token: TokenData) => void;
  clearAuth: () => void;
  updateToken: (token: TokenData) => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      token: null,
      isAuthenticated: false,
      setAuth: (user, token) =>
        set({
          user,
          token,
          isAuthenticated: true,
        }),
      clearAuth: () =>
        set({
          user: null,
          token: null,
          isAuthenticated: false,
        }),
      updateToken: (token) =>
        set((state) => ({
          token,
          isAuthenticated: state.user !== null,
        })),
    }),
    {
      name: 'auth-storage',
    }
  )
);
