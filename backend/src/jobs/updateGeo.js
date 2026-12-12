// IP 위치 데이터 갱신: DB-IP 무료 CSV(약 85MB)를 받아 한국 범위만 추려 data/geo-kr.json 으로 저장
// 실행: npm run geo:update  (매달 초 새 파일이 나온다 → crontab 으로 한 달에 한 번)
// 출처 표기 필요 (CC BY 4.0): 관리자 페이지에 "IP 위치: DB-IP" 링크를 둔다
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const readline = require('readline');
const { Readable } = require('stream');
const { ipToHex, regionName, DATA_FILE } = require('../utils/geo');

function monthKey(offset) {
  const d = new Date();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() - offset);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

// 따옴표가 있는 CSV 한 줄 나누기
function splitCsv(line) {
  const out = [];
  let cur = '';
  let quoted = false;
  for (const ch of line) {
    if (ch === '"') quoted = !quoted;
    else if (ch === ',' && !quoted) {
      out.push(cur);
      cur = '';
    } else cur += ch;
  }
  out.push(cur);
  return out;
}

async function download() {
  // 이번 달 파일이 아직 없으면 지난달 것
  for (const offset of [0, 1]) {
    const month = monthKey(offset);
    const response = await fetch(`https://download.db-ip.com/free/dbip-city-lite-${month}.csv.gz`);
    if (response.ok) return { month, body: response.body };
  }
  throw new Error('DB-IP 파일을 받지 못했습니다.');
}

async function main() {
  const { month, body } = await download();
  const lines = readline.createInterface({ input: Readable.fromWeb(body).pipe(zlib.createGunzip()), crlfDelay: Infinity });

  const regions = [];
  const regionIndex = new Map();
  const ranges = [];
  for await (const line of lines) {
    if (!line.includes(',KR,')) continue; // 빠르게 거르기
    const [start, end, , country, stateprov] = splitCsv(line);
    if (country !== 'KR') continue;
    const name = regionName(stateprov);
    if (!regionIndex.has(name)) {
      regionIndex.set(name, regions.length);
      regions.push(name);
    }
    const startHex = ipToHex(start);
    const endHex = ipToHex(end);
    if (!startHex || !endHex) continue;
    const index = regionIndex.get(name);
    // 바로 이어지는 같은 지역 범위는 하나로 합쳐 파일을 줄인다
    const last = ranges[ranges.length - 1];
    if (last && last[2] === index && BigInt(`0x${last[1]}`) + 1n === BigInt(`0x${startHex}`)) last[1] = endHex;
    else ranges.push([startHex, endHex, index]);
  }
  ranges.sort((a, b) => (a[0] < b[0] ? -1 : 1));
  if (ranges.length < 1000) throw new Error(`한국 범위가 너무 적습니다 (${ranges.length}) — 파일 형식이 바뀌었는지 확인`);

  fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
  const tmp = `${DATA_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify({ source: `DB-IP IP to City Lite ${month} (CC BY 4.0)`, regions, ranges }));
  fs.renameSync(tmp, DATA_FILE);
  console.log(`✔ ${month}: 한국 범위 ${ranges.length}개, 지역 ${regions.join(', ')} → ${DATA_FILE}`);
}

main().catch((err) => {
  console.error('✖ IP 위치 데이터 갱신 실패:', err.message);
  process.exit(1);
});
