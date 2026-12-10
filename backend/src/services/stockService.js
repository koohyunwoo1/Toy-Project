const stockRepository = require('../repositories/stockRepository');
const watchlistRepository = require('../repositories/watchlistRepository');
const feedRepository = require('../repositories/feedRepository');
const collectorService = require('./collectorService');
const publicDataClient = require('../clients/publicDataClient');
const newsClient = require('../clients/newsClient');
const AppError = require('../utils/AppError');

const MAX_WATCHLIST = 30;
const SOURCE_TYPES = ['DISCLOSURE', 'NEWS'];

function parsePaging(query) {
  const limit = Math.min(Math.max(parseInt(query.limit, 10) || 30, 1), 100);
  const offset = Math.max(parseInt(query.offset, 10) || 0, 0);
  // 뉴스 키(NAVER API HUB)가 없으면 공시만 보여준다 (예전에 모은 뉴스도 숨김)
  const sourceType = !newsClient.isConfigured() ? 'DISCLOSURE' : SOURCE_TYPES.includes(query.type) ? query.type : null;
  return { limit, offset, sourceType };
}

async function getStockOrThrow(stockCode) {
  const stock = await stockRepository.findByCode(String(stockCode || '').toUpperCase());
  if (!stock) {
    throw new AppError(404, '종목을 찾을 수 없습니다.');
  }
  return stock;
}

async function search(query) {
  const q = String(query || '').trim();
  if (!q) return [];
  return stockRepository.search(q);
}

// 종가·등락 (공공데이터: 최근 거래일 종가 기준, 실시간 아님)
function toQuote(s) {
  return { price: s.price, change: s.change, changeRate: s.changeRate, date: s.date };
}

// 관심종목 + 최근 거래일 종가·등락률 (시세를 못 불러와도 목록은 그대로 보여준다)
async function getWatchlist(userId) {
  const items = await watchlistRepository.findByUser(userId);
  if (items.length === 0) return items;

  let byCode = new Map();
  try {
    byCode = (await publicDataClient.fetchSnapshot()).byCode;
  } catch (error) {
    console.error('[watchlist quote]', error.message);
  }

  return items.map((item) => {
    const s = byCode.get(item.stock_code);
    return { ...item, quote: s ? toQuote(s) : null };
  });
}

async function addToWatchlist(userId, stockCode) {
  const stock = await getStockOrThrow(stockCode);

  if ((await watchlistRepository.countByUser(userId)) >= MAX_WATCHLIST) {
    throw new AppError(400, `관심종목은 최대 ${MAX_WATCHLIST}개까지 등록할 수 있습니다.`);
  }

  const added = await watchlistRepository.add(userId, stock.stock_code);

  if (added) {
    // 등록 즉시 공시·뉴스를 수집 (응답은 기다리지 않음)
    collectorService.collectForStock(stock).catch((error) =>
      console.error(`[collect] ${stock.corp_name} 수집 실패:`, error.message)
    );
  }

  return stock;
}

async function removeFromWatchlist(userId, stockCode) {
  const removed = await watchlistRepository.remove(userId, String(stockCode).toUpperCase());
  if (!removed) {
    throw new AppError(404, '관심종목에 없는 종목입니다.');
  }
}

async function getUserFeed(userId, query) {
  return feedRepository.findForUser(userId, parsePaging(query));
}

async function getStockFeed(stockCode, query) {
  const stock = await getStockOrThrow(stockCode);
  return feedRepository.findByStock(stock.stock_code, parsePaging(query));
}

async function refreshStock(stockCode) {
  const stock = await getStockOrThrow(stockCode);
  return collectorService.collectForStock(stock);
}

// 차트는 일봉만 (공공누리 제4유형 '변경 금지' → 일봉을 주·월봉으로 합치는 가공을 하지 않는다)
// 기간만 고른다. 공공데이터는 2020년부터 있다
const RANGES = { '1m': 31, '3m': 92, '6m': 183, '1y': 366, '3y': 1096, all: 365 * 7 };
const DATA_KIND = { ETF: 'etf', ETN: 'etn' };

async function getChart(stockCode, range) {
  const stock = await getStockOrThrow(stockCode);
  const key = RANGES[range] ? range : '1y';
  try {
    const rows = await publicDataClient.fetchDailyHistory(stock.stock_code, DATA_KIND[stock.security_type] || 'stock', RANGES[key]);
    const candles = rows.map((r) => ({
      time: r.date,
      open: r.open,
      high: r.high,
      low: r.low,
      close: r.price,
      volume: r.volume,
    }));
    return { range: key, candles };
  } catch (error) {
    console.error('[chart]', error.message);
    throw new AppError(502, '시세 데이터를 불러오지 못했습니다.');
  }
}

async function getQuote(stockCode) {
  const stock = await getStockOrThrow(stockCode);
  try {
    const s = (await publicDataClient.fetchSnapshot()).byCode.get(stock.stock_code);
    return s ? toQuote(s) : null;
  } catch (error) {
    console.error('[quote]', error.message);
    return null; // 현재가는 없어도 화면은 그려지도록
  }
}

module.exports = {
  getChart,
  getQuote,
  getStockOrThrow,
  search,
  getWatchlist,
  addToWatchlist,
  removeFromWatchlist,
  getUserFeed,
  getStockFeed,
  refreshStock,
};
