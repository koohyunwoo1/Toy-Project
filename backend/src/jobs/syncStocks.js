// 종목 마스터 동기화: KRX 상장법인목록 → stocks, DART 고유번호 → stocks.corp_code
// 실행: npm run sync:stocks  (상장·상폐가 있으니 가끔 다시 실행)
require('dotenv').config();

const pool = require('../config/db');
const krxClient = require('../clients/krxClient');
const dartClient = require('../clients/dartClient');
const naverFinanceClient = require('../clients/naverFinanceClient');
const stockRepository = require('../repositories/stockRepository');

// 시가총액 (검색 결과 정렬용). 실패해도 나머지 동기화는 계속
async function syncMarketValues() {
  const entries = [];
  for (const market of ['KOSPI', 'KOSDAQ']) {
    const first = await naverFinanceClient.fetchMarketValuePage(market, 1);
    const pages = Math.ceil(first.totalCount / 100);
    entries.push(...first.stocks);
    for (let page = 2; page <= pages; page += 1) {
      entries.push(...(await naverFinanceClient.fetchMarketValuePage(market, page)).stocks);
      await new Promise((resolve) => setTimeout(resolve, 150));
    }
  }
  return stockRepository.updateMarketValues(entries.filter((e) => e.marketValue));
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

  try {
    const updated = await syncMarketValues();
    console.log(`✔ 시가총액 ${updated}건 반영`);
  } catch (error) {
    console.log(`⚠ 시가총액 동기화 실패 (검색 정렬만 영향): ${error.message}`);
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
