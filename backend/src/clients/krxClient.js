// KRX KIND 상장법인목록 (키 불필요). 응답은 EUC-KR 인코딩의 HTML 표.
const { stripTags } = require('../utils/html');

const LIST_URL = 'https://kind.krx.co.kr/corpgeneral/corpList.do?method=download&searchType=13';

async function fetchListedCompanies() {
  const response = await fetch(LIST_URL);

  if (!response.ok) {
    throw new Error(`KRX 상장법인목록 요청 실패 (${response.status})`);
  }

  const html = new TextDecoder('euc-kr').decode(await response.arrayBuffer());
  const companies = [];

  for (const row of html.match(/<tr>[\s\S]*?<\/tr>/g) || []) {
    const cells = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) => stripTags(m[1]));

    // 회사명, 시장구분, 종목코드 순서
    if (cells.length >= 3 && /^[0-9A-Z]{6}$/.test(cells[2])) {
      companies.push({ corpName: cells[0], market: cells[1], stockCode: cells[2] });
    }
  }

  return companies;
}

module.exports = { fetchListedCompanies };
