const stockRepository = require('../repositories/stockRepository');
const watchlistRepository = require('../repositories/watchlistRepository');
const feedRepository = require('../repositories/feedRepository');
const collectorService = require('./collectorService');
const naverFinanceClient = require('../clients/naverFinanceClient');
const AppError = require('../utils/AppError');

const MAX_WATCHLIST = 30;
const SOURCE_TYPES = ['DISCLOSURE', 'NEWS'];

function parsePaging(query) {
  const limit = Math.min(Math.max(parseInt(query.limit, 10) || 30, 1), 100);
  const offset = Math.max(parseInt(query.offset, 10) || 0, 0);
  const sourceType = SOURCE_TYPES.includes(query.type) ? query.type : null;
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

// 관심종목 + 현재가·오늘 등락 (시세를 못 불러와도 목록은 그대로 보여준다)
async function getWatchlist(userId) {
  const items = await watchlistRepository.findByUser(userId);
  if (items.length === 0) return items;

  let quotes = [];
  try {
    quotes = await naverFinanceClient.fetchQuotes(items.map((item) => item.stock_code));
  } catch (error) {
    console.error('[watchlist quote]', error.message);
  }

  const byCode = new Map(quotes.map((q) => [q.stockCode, q]));
  return items.map((item) => {
    const q = byCode.get(item.stock_code);
    return {
      ...item,
      quote: q ? { price: q.price, change: q.change, changeRate: q.changeRate, marketStatus: q.marketStatus } : null,
    };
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

const TIMEFRAMES = { day: 250, week: 156, month: 120 }; // 약 1년 / 3년 / 10년
const MINUTE_TIMEFRAMES = { min1: 1, min5: 5, min30: 30 }; // 네이버가 주는 최근 며칠치 1분 데이터를 묶어서 만든다

async function getChart(stockCode, timeframe) {
  const stock = await getStockOrThrow(stockCode);
  const tf = TIMEFRAMES[timeframe] || MINUTE_TIMEFRAMES[timeframe] ? timeframe : 'day';
  try {
    const candles = MINUTE_TIMEFRAMES[tf]
      ? await naverFinanceClient.fetchMinuteCandles(stock.stock_code, MINUTE_TIMEFRAMES[tf])
      : await naverFinanceClient.fetchCandles(stock.stock_code, tf, TIMEFRAMES[tf]);
    return { timeframe: tf, candles };
  } catch (error) {
    console.error('[chart]', error.message);
    throw new AppError(502, '시세 데이터를 불러오지 못했습니다.');
  }
}

async function getQuote(stockCode) {
  const stock = await getStockOrThrow(stockCode);
  try {
    const [quote] = await naverFinanceClient.fetchQuotes([stock.stock_code]);
    return quote || null;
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
