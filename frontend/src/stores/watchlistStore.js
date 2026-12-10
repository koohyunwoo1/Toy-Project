import { create } from 'zustand';
import { watchlistApi } from '../api/stockApi';

export const useWatchlistStore = create((set, get) => ({
  items: [],
  loaded: false,

  load: async () => {
    const response = await watchlistApi.list();
    set({ items: response.data.items, loaded: true });
  },

  add: async (stockCode) => {
    await watchlistApi.add(stockCode);
    await get().load();
  },

  remove: async (stockCode) => {
    await watchlistApi.remove(stockCode);
    set({ items: get().items.filter((item) => item.stock_code !== stockCode) });
  },

  has: (stockCode) => get().items.some((item) => item.stock_code === stockCode),
}));
