const feedRepository = require('../repositories/feedRepository');
const briefingRepository = require('../repositories/briefingRepository');
const claudeClient = require('../clients/claudeClient');
const stockService = require('./stockService');
const AppError = require('../utils/AppError');
const { kstDateString } = require('../utils/date');

const LOOKBACK_DAYS = 7;
const MAX_ITEMS = 40;

async function getLatest(stockCode) {
  const stock = await stockService.getStockOrThrow(stockCode);
  return briefingRepository.findLatest(stock.stock_code);
}

async function generate(stockCode) {
  const stock = await stockService.getStockOrThrow(stockCode);
  const items = await feedRepository.findRecentForBriefing(stock.stock_code, LOOKBACK_DAYS, MAX_ITEMS);

  if (items.length === 0) {
    throw new AppError(400, '최근 7일간 수집된 공시·뉴스가 없어 브리핑을 만들 수 없습니다. 먼저 새로고침해 주세요.');
  }

  const today = kstDateString();
  const latestItemId = Math.max(...items.map((item) => Number(item.id)));
  const existing = await briefingRepository.findLatest(stock.stock_code);

  // 오늘 이미 만들었고 그 뒤로 새 자료가 없으면 API를 다시 부르지 않는다 (비용 절약)
  if (existing && existing.brief_date === today && Number(existing.latest_item_id) >= latestItemId) {
    return { briefing: existing, cached: true };
  }

  const { content, model } = await claudeClient.generateBriefing({ stock, items });

  const briefing = await briefingRepository.upsert({
    stockCode: stock.stock_code,
    briefDate: today,
    content,
    model,
    itemCount: items.length,
    latestItemId,
  });

  return { briefing, cached: false };
}

module.exports = { getLatest, generate };
