import { create } from 'zustand';
import { api, onAuthFailure } from '../api/client.js';

// The user object is kept in memory only. The TOKENS are httpOnly cookies that this
// code can never see. Closing the tab keeps you logged in because the cookie remains
// and init() asks the server "who am I?" on every page load.
export const useAuthStore = create((set) => ({
  user: null,
  status: 'loading', // 'loading' -> 'ready'

  init: async () => {
    try {
      const { user } = await api.get('/auth/me');
      set({ user, status: 'ready' });
    } catch {
      set({ user: null, status: 'ready' });
    }
  },
  login: async (email, password) => {
    const { user } = await api.post('/auth/login', { email, password });
    set({ user });
    return user;
  },
  signup: async (name, email, password) => {
    const { user } = await api.post('/auth/signup', { name, email, password });
    set({ user });
    return user;
  },
  logout: async () => {
    try { await api.post('/auth/logout'); } finally { set({ user: null }); }
  },
}));

// If a refresh fails (session truly expired), forget the user in the UI.
onAuthFailure(() => useAuthStore.setState({ user: null }));
