
import { create } from 'zustand';
import { authApi } from '../api/authApi';

export const useAuthStore = create((set) => ({
  user: null,
  initialized: false, // 새로고침 직후 /auth/me 확인이 끝났는지

  init: async () => {
    try {
      const response = await authApi.me();
      set({ user: response.data.user });
    } catch {
      set({ user: null });
    } finally {
      set({ initialized: true });
    }
  },

  signup: async (formData) => {
    const response = await authApi.signup(formData);

    return response.data.user;
  },

  login: async (formData) => {
    const response = await authApi.login(formData);

    set({
      user: response.data.user,
    });

    return response.data.user;
  },

  // 회원 탈퇴: 서버에서 계정과 관련 데이터를 지운다
  withdraw: async () => {
    await authApi.withdraw();
    set({ user: null });
  },

  logout: async () => {
    try {
      await authApi.logout();
    } finally {
      set({ user: null });
    }
  },
}));
