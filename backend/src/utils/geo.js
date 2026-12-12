// 접속 IP → 시/도 (예: "경기"). IP 는 저장하지 않고, 이 이름만 방문 기록에 붙인다
// 데이터: DB-IP IP to City Lite (CC BY 4.0, https://db-ip.com) 에서 한국 범위만 추린 파일
// 파일 만들기/갱신: npm run geo:update (한 달에 한 번)
const fs = require('fs');
const path = require('path');

const DATA_FILE = path.join(__dirname, '../../data/geo-kr.json');
const RELOAD_CHECK_MS = 10 * 60 * 1000;

// DB-IP 의 영문 지역명 → 시/도 약칭 (표기가 바뀌어도 잡히도록 키워드로)
const REGION_RULES = [
  [/seoul/i, '서울'],
  [/busan|pusan/i, '부산'],
  [/daegu|taegu/i, '대구'],
  [/incheon/i, '인천'],
  [/gwangju|kwangju/i, '광주'],
  [/daejeon|taejon/i, '대전'],
  [/ulsan/i, '울산'],
  [/sejong/i, '세종'],
  [/gyeonggi|kyonggi/i, '경기'],
  [/gangwon|kangwon/i, '강원'],
  [/north chungcheong|chungcheongbuk|chungbuk/i, '충북'],
  [/south chungcheong|chungcheongnam|chungnam/i, '충남'],
  [/north jeolla|jeollabuk|jeonbuk/i, '전북'],
  [/south jeolla|jeollanam|jeonnam/i, '전남'],
  [/north gyeongsang|gyeongsangbuk|gyeongbuk/i, '경북'],
  [/south gyeongsang|gyeongsangnam|gyeongnam/i, '경남'],
  [/jeju|cheju/i, '제주'],
];

function regionName(english) {
  const rule = REGION_RULES.find(([pattern]) => pattern.test(english));
  return rule ? rule[1] : '기타';
}

// IPv4·IPv6 를 같은 길이(32자리 16진수)로 → 문자열 비교로 범위 검색 가능
function ipToHex(ip) {
  const text = String(ip || '').trim();
  const v4 = text.match(/^(?:::ffff:)?(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/i);
  if (v4) {
    const parts = v4.slice(1).map(Number);
    if (parts.some((n) => n > 255)) return null;
    return '00000000000000000000ffff' + parts.map((n) => n.toString(16).padStart(2, '0')).join('');
  }
  if (!text.includes(':') || !/^[0-9a-f:]+$/i.test(text)) return null;
  const halves = text.split('::');
  if (halves.length > 2) return null;
  const head = halves[0] ? halves[0].split(':') : [];
  const tail = halves.length === 2 && halves[1] ? halves[1].split(':') : [];
  const missing = 8 - head.length - tail.length;
  if (missing < 0 || (halves.length === 1 && missing !== 0)) return null;
  const groups = [...head, ...Array(missing).fill('0'), ...tail];
  if (groups.some((g) => g.length > 4)) return null;
  return groups.map((g) => g.padStart(4, '0')).join('').toLowerCase();
}

// 사설망·루프백 (집계에서 뺀다)
function isPrivate(hex) {
  if (hex.startsWith('00000000000000000000ffff')) {
    const [a, b] = [parseInt(hex.slice(24, 26), 16), parseInt(hex.slice(26, 28), 16)];
    return a === 10 || a === 127 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 169 && b === 254);
  }
  return hex === '00000000000000000000000000000001' || /^f[cd]/.test(hex) || hex.startsWith('fe8');
}

let table = null; // { regions, ranges: [[startHex, endHex, regionIndex]] }
let loadedMtime = 0;
let lastCheck = 0;

function loadIfChanged() {
  const now = Date.now();
  if (now - lastCheck < RELOAD_CHECK_MS && table) return;
  lastCheck = now;
  try {
    const mtime = fs.statSync(DATA_FILE).mtimeMs;
    if (mtime === loadedMtime) return;
    table = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    loadedMtime = mtime;
  } catch {
    table = null; // 파일이 없으면 지역 없이 기록
  }
}

// 시/도 이름, 해외면 '해외', 알 수 없으면 null
function lookupRegion(ip) {
  const hex = ipToHex(ip);
  if (!hex || isPrivate(hex)) return null;
  loadIfChanged();
  if (!table) return null;
  const { ranges, regions } = table;
  let lo = 0;
  let hi = ranges.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const [start, end, region] = ranges[mid];
    if (hex < start) hi = mid - 1;
    else if (hex > end) lo = mid + 1;
    else return regions[region];
  }
  return '해외';
}

module.exports = { lookupRegion, ipToHex, regionName, DATA_FILE };
