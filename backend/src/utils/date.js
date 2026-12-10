// 한국 시간(KST) 기준 날짜 헬퍼
const KST_OFFSET_MS = 9 * 60 * 60 * 1000;

function kstDateString(date = new Date()) {
  return new Date(date.getTime() + KST_OFFSET_MS).toISOString().slice(0, 10);
}

// 'YYYYMMDD' (KST) → Date
function fromYmd(ymd) {
  return new Date(`${ymd.slice(0, 4)}-${ymd.slice(4, 6)}-${ymd.slice(6, 8)}T00:00:00+09:00`);
}

// Date → 'YYYYMMDD' (KST)
function toYmd(date) {
  return kstDateString(date).replaceAll('-', '');
}

module.exports = { kstDateString, fromYmd, toYmd };
