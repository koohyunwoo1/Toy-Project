// 종목 뉴스 검색.
// - NAVER_CLIENT_ID/SECRET 이 있으면 네이버 검색 API (공식, 배포용으로 권장)
// - 없으면 Google 뉴스 RSS (키 불필요, 개인적·비상업적 용도로만 허용됨)
const { stripTags, decodeEntities } = require('../utils/html');

function provider() {
  return process.env.NAVER_CLIENT_ID && process.env.NAVER_CLIENT_SECRET ? 'naver' : 'google';
}

async function searchNaver(query) {
  const params = new URLSearchParams({ query: `"${query}"`, display: '30', sort: 'date' });
  const response = await fetch(`https://openapi.naver.com/v1/search/news.json?${params}`, {
    headers: {
      'X-Naver-Client-Id': process.env.NAVER_CLIENT_ID,
      'X-Naver-Client-Secret': process.env.NAVER_CLIENT_SECRET,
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

async function searchGoogle(query) {
  const params = new URLSearchParams({ q: `"${query}" when:7d`, hl: 'ko', gl: 'KR', ceid: 'KR:ko' });
  const url = `https://news.google.com/rss/search?${params}`;
  const headers = { 'User-Agent': 'Mozilla/5.0 (compatible; StockBrief/1.0)' };
  let response = await fetch(url, { headers });

  // 짧은 시간에 여러 번 요청하면 429가 올 수 있어 한 번만 잠시 쉬었다가 재시도
  if (response.status === 429) {
    await new Promise((resolve) => setTimeout(resolve, 2000));
    response = await fetch(url, { headers });
  }

  if (!response.ok) {
    throw new Error(`Google 뉴스 RSS 요청 실패 (${response.status})`);
  }

  const xml = await response.text();
  const items = [];

  for (const [, block] of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    const pick = (tag) => decodeEntities((block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`)) || [])[1] || '');
    const publisher = pick('source').trim();
    let title = pick('title').trim();

    // 제목 끝의 " - 언론사" 제거
    if (publisher && title.endsWith(` - ${publisher}`)) {
      title = title.slice(0, -(publisher.length + 3));
    }
    title = title.replace(/[\s|·-]+$/, ''); // 끝에 남은 구분자 정리

    items.push({
      externalId: pick('guid').trim() || pick('link').trim(),
      title,
      summary: null, // Google RSS 는 요약문을 주지 않는다
      url: pick('link').trim(),
      publisher: publisher || null,
      publishedAt: new Date(pick('pubDate')),
    });
  }

  return items;
}

function safeHostname(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return null;
  }
}

async function searchNews(query) {
  const items = provider() === 'naver' ? await searchNaver(query) : await searchGoogle(query);
  // 날짜를 못 읽은 항목, 회사명이 제목에 없는 항목은 버린다
  return items.filter((item) => !Number.isNaN(item.publishedAt.getTime()) && item.title.includes(query));
}

module.exports = { searchNews, provider };
