// 관심종목의 공시·뉴스를 외부 API에서 가져와 feed_items 에 저장
const dartClient = require('../clients/dartClient');
const newsClient = require('../clients/newsClient');
const feedRepository = require('../repositories/feedRepository');
const watchlistRepository = require('../repositories/watchlistRepository');
const { fromYmd, toYmd } = require('../utils/date');

const LOOKBACK_DAYS = 7;
const inFlight = new Map(); // 같은 종목을 동시에 두 번 수집하지 않도록

async function collectDisclosures(stock) {
  if (!dartClient.isConfigured()) return { skipped: 'DART_API_KEY 미설정' };
  if (stock.security_type === 'ETF' || stock.security_type === 'ETN') return { skipped: 'ETF·ETN 은 DART 공시 대상이 아님' };
  if (!stock.corp_code) return { skipped: 'DART 고유번호 없음 (npm run sync:stocks 필요)' };

  const end = new Date();
  const begin = new Date(end.getTime() - LOOKBACK_DAYS * 24 * 60 * 60 * 1000);
  const list = await dartClient.fetchDisclosures({
    corpCode: stock.corp_code,
    bgnDe: toYmd(begin),
    endDe: toYmd(end),
  });

  const inserted = await feedRepository.insertMany(
    stock.stock_code,
    'DISCLOSURE',
    list.map((d) => ({
      externalId: d.rceptNo,
      title: d.title,
      url: d.url,
      publisher: d.filer,
      publishedAt: fromYmd(d.receivedYmd),
    }))
  );

  return { fetched: list.length, inserted };
}

async function collectNews(stock) {
  // 우선주는 제목에 '삼성전자우'가 거의 안 나와서 보통주 이름으로 찾는다
  if (!newsClient.isConfigured()) return { skipped: 'NAVER_CLIENT_ID/SECRET 미설정 (뉴스 수집 안 함)' };
  const list = await newsClient.searchNews(stock.parent_name || stock.corp_name);
  const inserted = await feedRepository.insertMany(stock.stock_code, 'NEWS', list);
  return { fetched: list.length, inserted };
}

async function runCollect(stock) {
  // 한쪽이 실패해도 다른 쪽은 저장되도록 따로 처리
  const [disclosures, news] = await Promise.allSettled([collectDisclosures(stock), collectNews(stock)]);
  const unwrap = (r) => (r.status === 'fulfilled' ? r.value : { error: r.reason.message });

  return { stockCode: stock.stock_code, corpName: stock.corp_name, disclosures: unwrap(disclosures), news: unwrap(news) };
}

function collectForStock(stock) {
  if (!inFlight.has(stock.stock_code)) {
    const job = runCollect(stock).finally(() => inFlight.delete(stock.stock_code));
    inFlight.set(stock.stock_code, job);
  }
  return inFlight.get(stock.stock_code);
}

async function collectAll() {
  const stocks = await watchlistRepository.findAllWatchedStocks();
  const results = [];

  // 외부 API에 부담을 주지 않도록 순서대로, 간격을 두고 실행
  for (const stock of stocks) {
    results.push(await collectForStock(stock));
    await new Promise((resolve) => setTimeout(resolve, 300));
  }

  return results;
}

module.exports = { collectForStock, collectAll };
