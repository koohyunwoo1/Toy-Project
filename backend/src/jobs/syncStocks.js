// 종목 마스터 동기화 (모두 공식 API)
// - 공공데이터포털 금융위원회 시세(최근 거래일 전 종목) → 종목 목록·시장·시가총액, 보통주/우선주/ETF/ETN 구분
// - DART 고유번호 → stocks.corp_code (공시 수집용)
// 실행: npm run sync:stocks  (상장·상폐가 있으니 가끔 다시 실행)
require('dotenv').config();

const pool = require('../config/db');
const dartClient = require('../clients/dartClient');
const publicDataClient = require('../clients/publicDataClient');
const stockRepository = require('../repositories/stockRepository');

const MARKET_LABEL = { KOSPI: '유가증권', KOSDAQ: '코스닥', KONEX: '코넥스' };

// 우선주: 끝자리만 다른 보통주가 있다 (005935 → 005930, 36328K → 363280)
function preferredParent(stockCode, stockCodes) {
  const parentCode = `${stockCode.slice(0, 5)}0`;
  return parentCode !== stockCode && stockCodes.has(parentCode) ? parentCode : null;
}

// 최근 거래일 전 종목을 종류별로 나눈다
async function fetchSecurities() {
  const { date, list } = await publicDataClient.fetchSnapshot();
  const stockCodes = new Set(list.filter((s) => s.type === 'STOCK').map((s) => s.stockCode));

  const entries = list.map((s) => {
    const parentCode = s.type === 'STOCK' ? preferredParent(s.stockCode, stockCodes) : null;
    return {
      stockCode: s.stockCode,
      name: s.name,
      // ETF·ETN 은 시장 구분이 없고 모두 유가증권시장 상장
      market: s.type === 'STOCK' ? MARKET_LABEL[s.market] || null : '유가증권',
      securityType: parentCode ? 'PREFERRED' : s.type,
      parentCode,
      marketValue: s.marketValue == null ? null : Math.round(s.marketValue / 1e8), // 억원
    };
  });
  return { date, entries };
}

async function main() {
  const { date, entries } = await fetchSecurities();
  const commons = entries.filter((e) => e.securityType === 'STOCK');
  const extras = entries.filter((e) => e.securityType !== 'STOCK');

  await stockRepository.upsertListed(commons.map((e) => ({ stockCode: e.stockCode, corpName: e.name, market: e.market })));
  console.log(`✔ ${date} 기준 상장 보통주 ${commons.length}건 반영`);

  await stockRepository.upsertExtraSecurities(extras);
  const byType = extras.reduce((acc, e) => ({ ...acc, [e.securityType]: (acc[e.securityType] || 0) + 1 }), {});
  console.log(`✔ 우선주 ${byType.PREFERRED || 0}건, ETF ${byType.ETF || 0}건, ETN ${byType.ETN || 0}건 반영`);

  const updated = await stockRepository.updateMarketValues(entries.filter((e) => e.marketValue));
  console.log(`✔ 시가총액 ${updated}건 반영`);

  if (dartClient.isConfigured()) {
    const corpCodes = await dartClient.fetchCorpCodes();
    await stockRepository.updateCorpCodes(corpCodes);
    console.log(`✔ DART 고유번호 ${corpCodes.length}건 확인`);
  } else {
    console.log('⚠ DART_API_KEY 가 없어 고유번호 동기화를 건너뜀 (공시 수집 불가)');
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
