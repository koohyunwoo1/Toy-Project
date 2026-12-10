// 날짜·시간 표시 헬퍼
export function timeAgo(value) {
  const date = new Date(value);
  const diff = (Date.now() - date.getTime()) / 1000;

  if (diff < 60) return '방금 전';
  if (diff < 3600) return `${Math.floor(diff / 60)}분 전`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}시간 전`;
  if (diff < 86400 * 7) return `${Math.floor(diff / 86400)}일 전`;
  return formatDate(date);
}

export function formatDate(value) {
  return new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul',
    month: 'long',
    day: 'numeric',
  }).format(new Date(value));
}

// 'YYYY-MM-DD' → '1월 14일 (목)'
export function formatDay(day) {
  const date = new Date(`${day}T00:00:00+09:00`);
  return new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul',
    month: 'long',
    day: 'numeric',
    weekday: 'short',
  }).format(date);
}

export function todayKst() {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format(new Date());
}

// 공시 출처는 '공시', 뉴스 출처는 언론사명
export function sourceLabel(item) {
  return item.source_type === 'DISCLOSURE' ? '공시' : '뉴스';
}

export function formatNumber(value, digits = 0) {
  if (value === null || value === undefined) return '-';
  return Number(value).toLocaleString('ko-KR', { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

// 등락: 한국 시장 관례대로 상승 빨강 ▲, 하락 파랑 ▼ (색과 함께 화살표로도 구분)
export function changeInfo(change, rate, digits = 0) {
  const dir = change > 0 ? 'up' : change < 0 ? 'down' : 'flat';
  const arrow = dir === 'up' ? '▲' : dir === 'down' ? '▼' : '-';
  return {
    dir,
    text: `${arrow} ${formatNumber(Math.abs(change), digits)} (${rate > 0 ? '+' : ''}${Number(rate).toFixed(2)}%)`,
  };
}

// 시가총액(억원) → '1,093조' / '8,520억'
export function formatMarketValue(eok) {
  if (!eok) return '';
  if (eok >= 10000) return `${formatNumber(Math.round(eok / 10000))}조`;
  return `${formatNumber(eok)}억`;
}

// 종목 종류 표시 (보통주는 표시 안 함)
const SECURITY_LABEL = { PREFERRED: '우선주', ETF: 'ETF', ETN: 'ETN' };
export function securityLabel(type) {
  return SECURITY_LABEL[type] || '';
}

// 시세 기준 시각: '12월 10일 (목) 20:15'
export function formatAsOf(value) {
  if (!value) return '';
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('ko-KR', {
      timeZone: 'Asia/Seoul',
      month: 'numeric',
      day: 'numeric',
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(new Date(value))
      .map((p) => [p.type, p.value])
  );
  return `${parts.month}월 ${parts.day}일 (${parts.weekday}) ${parts.hour}:${parts.minute}`;
}

// '2026년 12월 9일 (수) 오후 3:20'. 공시처럼 날짜만 있는 값은 withTime=false
export function formatDateTime(value, withTime = true) {
  return new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    weekday: 'short',
    ...(withTime && { hour: 'numeric', minute: '2-digit' }),
  }).format(new Date(value));
}

// 거래일 '2026-12-10' → '12월 10일 (목)'
export function formatTradeDate(ymd) {
  if (!ymd) return '';
  const d = new Date(`${ymd}T00:00:00+09:00`);
  const weekday = new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', weekday: 'short' }).format(d);
  return `${Number(ymd.slice(5, 7))}월 ${Number(ymd.slice(8, 10))}일 (${weekday})`;
}
