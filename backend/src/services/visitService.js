// 일별 방문자 수 (관리자 전용 통계)
const crypto = require('crypto');
const visitRepository = require('../repositories/visitRepository');
const { kstDateString } = require('../utils/date');
const { lookupRegion } = require('../utils/geo');

const KEEP_DAYS = 90;
const BOT_UA = /bot|crawl|spider|slurp|preview|monitor|curl|wget|python|headless/i;

const daysAgo = (days) => kstDateString(new Date(Date.now() - days * 24 * 60 * 60 * 1000));

let lastCleanup = '';

// 화면이 하루 한 번 보내는 방문 신호. IP 는 저장하지 않고 해시와 시/도 이름만 남긴다
async function recordVisit({ ip, userAgent }) {
  const ua = String(userAgent || '').slice(0, 300);
  if (!ua || BOT_UA.test(ua)) return;

  const today = kstDateString();
  // 날짜를 섞어서 같은 사람이라도 날마다 다른 값 → 날짜를 넘어 추적할 수 없다
  const hash = crypto
    .createHash('sha256')
    .update(`${today}|${ip}|${ua}|${process.env.JWT_SECRET}`)
    .digest('hex');
  await visitRepository.record(today, hash, lookupRegion(ip));

  // 하루 한 번 오래된 기록 정리
  if (lastCleanup !== today) {
    lastCleanup = today;
    await visitRepository.deleteBefore(daysAgo(KEEP_DAYS));
  }
}

// 최근 30일 일별 방문자 (방문 없는 날은 0) + 회원 수
async function getStats() {
  const DAYS = 30;
  const rows = await visitRepository.countByDay(daysAgo(KEEP_DAYS - 1));
  const byDate = new Map(rows.map((r) => [r.date, r.visitors]));

  const daily = [];
  for (let i = DAYS - 1; i >= 0; i -= 1) {
    const date = daysAgo(i);
    daily.push({ date, visitors: byDate.get(date) || 0 });
  }

  // 최근 30일 시/도별 (지역 기록 전 방문은 "기록 전"으로 묶음)
  const regionRows = await visitRepository.countByRegion(daysAgo(DAYS - 1));
  const regions = regionRows.map((r) => ({ region: r.region || '기록 전', visitors: r.visitors }));

  const today = kstDateString();
  const users = await visitRepository.countUsers(today.replaceAll('-', ''));

  return {
    today: byDate.get(today) || 0,
    yesterday: byDate.get(daysAgo(1)) || 0,
    last7: daily.slice(-7).reduce((sum, d) => sum + d.visitors, 0),
    last30: daily.reduce((sum, d) => sum + d.visitors, 0),
    total90: rows.reduce((sum, r) => sum + r.visitors, 0),
    daily,
    regions,
    users,
  };
}

module.exports = { recordVisit, getStats };
