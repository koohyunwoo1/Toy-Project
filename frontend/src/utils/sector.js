// 업종·테마 화면 공용
export const SECTOR_KINDS = [
  { value: 'industry', label: '업종' },
  { value: 'theme', label: '테마' },
];

export function rateClass(rate) {
  if (rate > 0) return 'up';
  if (rate < 0) return 'down';
  return 'flat';
}

export function formatRate(rate) {
  return `${rate > 0 ? '+' : ''}${Number(rate).toFixed(2)}%`;
}
