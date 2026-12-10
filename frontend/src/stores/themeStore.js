import { create } from 'zustand';

// 화면 테마 (dark | light). 기본은 다크, 고른 값은 브라우저에 저장
// 첫 화면이 번쩍이지 않도록 index.html 에서 React 보다 먼저 data-theme 을 넣어 둔다
const STORAGE_KEY = 'theme';

function readTheme() {
  return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
}

export const useThemeStore = create((set, get) => ({
  theme: readTheme(),

  toggle: () => {
    const next = get().theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', next === 'dark' ? '#000000' : '#ffffff');
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // 사생활 보호 모드 등에서 저장이 막혀도 전환은 된다
    }
    set({ theme: next });
  },
}));
