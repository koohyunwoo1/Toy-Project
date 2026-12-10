// 로그인 전 랜딩 페이지에 보여줄 공개 데이터
const pool = require('../config/db');
const publicDataClient = require('../clients/publicDataClient');
const calendarService = require('./calendarService');
const stockRepository = require('../repositories/stockRepository');

// 하나가 실패해도 나머지는 보여주도록 개별 처리
async function safe(promise, fallback) {
  try {
    return await promise;
  } catch (error) {
    console.error('[public]', error.message);
    return fallback;
  }
}

// 시세 출처: 공공데이터포털 금융위원회 API (최근 거래일 종가 기준, 하루 1번 갱신)
// 화면 단위에 맞추는 것 말고는 값을 가공하지 않는다 (공공누리 제4유형 '변경 금지')

// 지수 이름은 공공데이터의 지수명 그대로
const LANDING_INDICES = [
  { code: 'KOSPI', idxNm: '코스피' },
  { code: 'KOSDAQ', idxNm: '코스닥' },
];
const BOARD_INDICES = [...LANDING_INDICES, { code: 'KPI200', idxNm: '코스피 200' }, { code: 'KQI150', idxNm: '코스닥 150' }];

// 최근 60거래일 + 마지막 날 값
async function getIndex({ code, idxNm }) {
  const rows = await publicDataClient.fetchIndexHistory(idxNm, 100);
  const last = rows[rows.length - 1];
  if (!last) throw new Error(`${idxNm} 지수 데이터 없음`);
  return {
    code,
    name: idxNm,
    value: last.value,
    change: last.change,
    changeRate: last.changeRate,
    date: last.date,
    spark: rows.slice(-60).map((r) => ({ time: r.date, close: r.value })),
  };
}

async function getIndices(defs) {
  const list = await Promise.all(defs.map((def) => safe(getIndex(def), null)));
  return list.filter(Boolean);
}

// 화면용 단위: 거래대금 백만원, 시가총액 억원
function toRow(s) {
  return {
    stockCode: s.stockCode,
    name: s.name,
    market: s.market,
    price: s.price,
    change: s.change,
    changeRate: s.changeRate,
    tradingValue: s.tradingValue == null ? null : Math.round(s.tradingValue / 1e6),
    marketValue: s.marketValue == null ? null : Math.round(s.marketValue / 1e8),
    date: s.date,
  };
}

// 등락률 순위 (보통주·우선주, 시장별 상위 10) — 정렬만 하고 값은 그대로
const MOVERS_COUNT = 10;

function rankMovers(list, market, direction) {
  const sorted = list
    .filter((s) => s.type === 'STOCK' && s.market === market && s.changeRate != null)
    .sort((a, b) => (direction === 'up' ? b.changeRate - a.changeRate : a.changeRate - b.changeRate));
  return sorted.slice(0, MOVERS_COUNT).map(toRow);
}

async function getMarketBoard() {
  const [indices, snapshot] = await Promise.all([getIndices(BOARD_INDICES), safe(publicDataClient.fetchSnapshot(), null)]);
  const list = snapshot?.list || [];

  const lists = {
    up: { KOSPI: rankMovers(list, 'KOSPI', 'up'), KOSDAQ: rankMovers(list, 'KOSDAQ', 'up') },
    down: { KOSPI: rankMovers(list, 'KOSPI', 'down'), KOSDAQ: rankMovers(list, 'KOSDAQ', 'down') },
  };

  // 상세 페이지가 있는 종목만 링크하도록 표시 (DB 조회가 실패하면 전부 링크 없이)
  const all = [...lists.up.KOSPI, ...lists.up.KOSDAQ, ...lists.down.KOSPI, ...lists.down.KOSDAQ];
  const known = await safe(stockRepository.findExistingCodes(all.map((s) => s.stockCode)), new Set());
  const mark = (rows) => rows.map((s) => ({ ...s, hasPage: known.has(s.stockCode) }));

  return {
    date: snapshot?.date || indices[0]?.date || null, // 기준 거래일
    indices,
    movers: {
      up: { KOSPI: mark(lists.up.KOSPI), KOSDAQ: mark(lists.up.KOSDAQ) },
      down: { KOSPI: mark(lists.down.KOSPI), KOSDAQ: mark(lists.down.KOSDAQ) },
    },
  };
}

// 랜딩: 코스피 시가총액 상위 8
async function getTopStocks() {
  const { list } = await publicDataClient.fetchSnapshot();
  return list
    .filter((s) => s.type === 'STOCK' && s.market === 'KOSPI' && s.marketValue)
    .sort((a, b) => b.marketValue - a.marketValue)
    .slice(0, 8)
    .map(toRow);
}

async function getRecentDisclosures() {
  const result = await pool.query(
    `SELECT f.id, f.stock_code, s.corp_name, f.title, f.url, f.published_at
     FROM feed_items f JOIN stocks s ON s.stock_code = f.stock_code
     WHERE f.source_type = 'DISCLOSURE'
     ORDER BY f.published_at DESC, f.id DESC
     LIMIT 6`
  );
  return result.rows;
}

async function getLatestPosts() {
  const result = await pool.query(
    `SELECT p.id, p.title, p.like_count, p.comment_count, p.created_at, s.corp_name, u.username AS author_name
     FROM posts p
     JOIN users u ON u.id = p.user_id
     LEFT JOIN stocks s ON s.stock_code = p.stock_code
     ORDER BY p.created_at DESC
     LIMIT 5`
  );
  return result.rows;
}

async function getOverview() {
  const [indices, topStocks, events, disclosures, posts] = await Promise.all([
    safe(getIndices(LANDING_INDICES), []),
    safe(getTopStocks(), []),
    safe(calendarService.getUpcoming(4), []),
    safe(getRecentDisclosures(), []),
    safe(getLatestPosts(), []),
  ]);
  return { indices, topStocks, events, disclosures, posts };
}

module.exports = { getOverview, getMarketBoard };
