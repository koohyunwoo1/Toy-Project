// 종목 뉴스 검색: 네이버 검색 API (공식, NAVER API HUB). NAVER_CLIENT_ID/SECRET 이 없으면 뉴스 수집을 건너뛴다
// 키 발급: 네이버 클라우드 콘솔 > NAVER API HUB > Application 등록 (검색 - 뉴스 선택). 하루 25,000회
// (예전 developers.naver.com 검색 API 는 신규 발급이 끝났고, 예전 키는 HUB 에서 못 쓴다)
// 제목·요약·원문 링크만 저장하고 본문은 가져오지 않는다 (기사 저작권은 언론사)
const { stripTags } = require('../utils/html');

function isConfigured() {
  return Boolean(process.env.NAVER_CLIENT_ID && process.env.NAVER_CLIENT_SECRET);
}

async function searchNaver(query) {
  const params = new URLSearchParams({ query: `"${query}"`, display: '30', sort: 'date' });
  const response = await fetch(`https://naverapihub.apigw.ntruss.com/search/v1/news?${params}`, {
    headers: {
      'X-NCP-APIGW-API-KEY-ID': process.env.NAVER_CLIENT_ID,
      'X-NCP-APIGW-API-KEY': process.env.NAVER_CLIENT_SECRET,
    },
  });

  if (!response.ok) {
    throw new Error(`네이버 뉴스 검색 실패 (${response.status})`);
  }

  const data = await response.json();

  return data.items.map((item) => {
    const url = item.originallink || item.link;
    return {
      externalId: url,
      title: stripTags(item.title),
      summary: stripTags(item.description) || null,
      url,
      publisher: safeHostname(url),
      publishedAt: new Date(item.pubDate),
    };
  });
}

function safeHostname(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return null;
  }
}

async function searchNews(query) {
  if (!isConfigured()) return [];
  const items = await searchNaver(query);
  // 날짜를 못 읽은 항목, 회사명이 제목에 없는 항목은 버린다
  return items.filter((item) => !Number.isNaN(item.publishedAt.getTime()) && item.title.includes(query));
}

module.exports = { searchNews, isConfigured };
