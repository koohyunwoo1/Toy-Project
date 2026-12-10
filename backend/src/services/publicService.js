// 로그인 전 랜딩 페이지에 보여줄 공개 데이터
const pool = require('../config/db');
const naverFinanceClient = require('../clients/naverFinanceClient');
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

async function getIndices() {
  const result = [];
  for (const code of ['KOSPI', 'KOSDAQ']) {
    const [index, candles] = await Promise.all([
      naverFinanceClient.fetchIndex(code),
      naverFinanceClient.fetchCandles(code, 'day', 60),
    ]);
    result.push({ ...index, spark: candles.map((c) => ({ time: c.time, close: c.close })) });
  }
  return result;
}

// 로그인 후 대시보드 상단 '오늘의 시장'
// 야간선물은 네이버에서 받을 수 없어 코스피200 선물(정규장)로 대신 보여준다
const BOARD_INDICES = [
  { code: 'KOSPI', name: '코스피' },
  { code: 'KOSDAQ', name: '코스닥' },
  { code: 'KPI200', name: '코스피 200' },
  { code: 'KQI150', name: '코스닥 150' },
  { code: 'FUT', name: '코스피200 선물', note: '정규장' },
];

async function getBoardIndex({ code, name, note }) {
  const [index, candles] = await Promise.all([
    naverFinanceClient.fetchIndex(code),
    naverFinanceClient.fetchCandles(code, 'day', 60).catch(() => []), // 미니 차트는 없어도 됨
  ]);
  return { ...index, name, note: note || null, spark: candles.map((c) => ({ time: c.time, close: c.close })) };
}

// 증권사 상승률·하락률 순위처럼 조건 없이 그대로 보여준다
const MOVERS_COUNT = 20;

function getMovers(direction, market) {
  return naverFinanceClient.fetchMovers(direction, market, MOVERS_COUNT);
}

async function getMarketBoard() {
  const [indices, kospiUp, kosdaqUp, kospiDown, kosdaqDown] = await Promise.all([
    Promise.all(BOARD_INDICES.map((def) => safe(getBoardIndex(def), null))).then((list) => list.filter(Boolean)),
    safe(getMovers('up', 'KOSPI'), []),
    safe(getMovers('up', 'KOSDAQ'), []),
    safe(getMovers('down', 'KOSPI'), []),
    safe(getMovers('down', 'KOSDAQ'), []),
  ]);
  // 상세 페이지가 있는 종목만 링크하도록 표시 (DB 조회가 실패하면 전부 링크 없이)
  const lists = [kospiUp, kosdaqUp, kospiDown, kosdaqDown];
  const known = await safe(stockRepository.findExistingCodes(lists.flat().map((s) => s.stockCode)), new Set());
  const mark = (list) => list.map((s) => ({ ...s, hasPage: known.has(s.stockCode) }));

  return {
    indices,
    movers: {
      up: { KOSPI: mark(kospiUp), KOSDAQ: mark(kosdaqUp) },
      down: { KOSPI: mark(kospiDown), KOSDAQ: mark(kosdaqDown) },
    },
  };
}

async function getTopStocks() {
  const { stocks } = await naverFinanceClient.fetchMarketValuePage('KOSPI', 1, 8);
  return stocks;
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
    safe(getIndices(), []),
    safe(getTopStocks(), []),
    safe(calendarService.getUpcoming(4), []),
    safe(getRecentDisclosures(), []),
    safe(getLatestPosts(), []),
  ]);
  return { indices, topStocks, events, disclosures, posts };
}

module.exports = { getOverview, getMarketBoard };
