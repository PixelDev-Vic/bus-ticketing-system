// Global login state (Zustand). Saved in localStorage so a refresh keeps you logged in.
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import api from '../lib/api'

export const HOME_BY_ROLE = {
  passenger: '/dashboard',
  admin: '/admin',
  conductor: '/conductor',
}

export const useAuthStore = create(
  persist(
    (set) => ({
      token: null,
      user: null,

      async login(email, password) {
        const { data } = await api.post('/auth/login', { email, password })
        set({ token: data.token, user: data.user })
        return data.user
      },

      setUser(user) {
        set({ user })
      },

      logout() {
        set({ token: null, user: null })
      },
    }),
    { name: 'bus-auth' },
  ),
)
