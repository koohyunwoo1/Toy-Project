// 종목 마스터 동기화: KRX 상장법인목록 → stocks, DART 고유번호 → stocks.corp_code,
// 네이버 시세 목록 → 시가총액 + KRX 목록에 없는 우선주·ETF·ETN
// 실행: npm run sync:stocks  (상장·상폐가 있으니 가끔 다시 실행)
require('dotenv').config();

const pool = require('../config/db');
const krxClient = require('../clients/krxClient');
const dartClient = require('../clients/dartClient');
const naverFinanceClient = require('../clients/naverFinanceClient');
const stockRepository = require('../repositories/stockRepository');

const MARKET_LABEL = { KOSPI: '유가증권', KOSDAQ: '코스닥' }; // KRX 목록과 같은 표기

// 네이버 시가총액 순위 전체 (코스피·코스닥의 주식·우선주·ETF·ETN)
async function fetchAllMarketEntries() {
  const entries = [];
  for (const market of ['KOSPI', 'KOSDAQ']) {
    const first = await naverFinanceClient.fetchMarketValuePage(market, 1);
    const pages = Math.ceil(first.totalCount / 100);
    const tag = (list) => list.map((e) => ({ ...e, market: MARKET_LABEL[market] }));
    entries.push(...tag(first.stocks));
    for (let page = 2; page <= pages; page += 1) {
      entries.push(...tag((await naverFinanceClient.fetchMarketValuePage(market, page)).stocks));
      await new Promise((resolve) => setTimeout(resolve, 150));
    }
  }
  return entries;
}

// KRX 목록에 없는 종목의 종류를 정한다
// 우선주는 끝자리만 다른 보통주가 있다 (005935 → 005930, 36328K → 363280)
function classifyExtra(entry, krxCodes) {
  if (entry.endType === 'etf') return { securityType: 'ETF', parentCode: null };
  if (entry.endType === 'etn') return { securityType: 'ETN', parentCode: null };
  if (entry.endType !== 'stock') return null;

  const parentCode = `${entry.stockCode.slice(0, 5)}0`;
  if (parentCode !== entry.stockCode && krxCodes.has(parentCode)) return { securityType: 'PREFERRED', parentCode };
  return null; // 보통주인데 KRX 목록에 없는 경우(상장 직후 등)는 다음 동기화 때 KRX 쪽으로 들어온다
}

async function main() {
  const companies = await krxClient.fetchListedCompanies();
  await stockRepository.upsertListed(companies);
  console.log(`✔ KRX 상장종목 ${companies.length}건 반영`);

  if (dartClient.isConfigured()) {
    const corpCodes = await dartClient.fetchCorpCodes();
    await stockRepository.updateCorpCodes(corpCodes);
    console.log(`✔ DART 고유번호 ${corpCodes.length}건 확인`);
  } else {
    console.log('⚠ DART_API_KEY 가 없어 고유번호 동기화를 건너뜀 (공시 수집 불가)');
  }

  // 실패해도 KRX·DART 동기화 결과는 유지
  try {
    const entries = await fetchAllMarketEntries();
    const krxCodes = new Set(companies.map((c) => c.stockCode));

    const extras = entries
      .filter((e) => !krxCodes.has(e.stockCode))
      .map((e) => ({ ...e, ...classifyExtra(e, krxCodes) }))
      .filter((e) => e.securityType);
    await stockRepository.upsertExtraSecurities(extras);
    const byType = extras.reduce((acc, e) => ({ ...acc, [e.securityType]: (acc[e.securityType] || 0) + 1 }), {});
    console.log(`✔ 우선주 ${byType.PREFERRED || 0}건, ETF ${byType.ETF || 0}건, ETN ${byType.ETN || 0}건 반영`);

    const updated = await stockRepository.updateMarketValues(entries.filter((e) => e.marketValue));
    console.log(`✔ 시가총액 ${updated}건 반영`);
  } catch (error) {
    console.log(`⚠ 네이버 시세 목록 동기화 실패 (우선주·ETF 추가, 검색 정렬에 영향): ${error.message}`);
  }

  const { total, with_corp_code, with_market_value } = await stockRepository.count();
  console.log(`종목 ${total}개 중 DART 고유번호 연결 ${with_corp_code}개, 시가총액 ${with_market_value}개`);
}

main()
  .catch((error) => {
    console.error('종목 동기화 실패:', error.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
