import { create } from 'zustand';
import { api } from '../api/client.js';

const KEY = 'blinkopen.location'; // pincode is not sensitive, so localStorage is fine here

const load = () => {
  try { return JSON.parse(localStorage.getItem(KEY)) ?? null; } catch { return null; }
};

export const useLocationStore = create((set) => ({
  location: load(), // { pincode, serviceable, minutes } or null
  modalOpen: false,
  openModal: () => set({ modalOpen: true }),
  closeModal: () => set({ modalOpen: false }),
  check: async (pincode) => {
    const result = await api.get(`/delivery/check?pincode=${encodeURIComponent(pincode)}`);
    try { localStorage.setItem(KEY, JSON.stringify(result)); } catch { /* private mode */ }
    set({ location: result });
    return result;
  },
}));
