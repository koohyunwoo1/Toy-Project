// 로그인 전 랜딩 페이지에 보여줄 공개 데이터
const pool = require('../config/db');
const naverFinanceClient = require('../clients/naverFinanceClient');
const calendarService = require('./calendarService');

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

module.exports = { getOverview };
