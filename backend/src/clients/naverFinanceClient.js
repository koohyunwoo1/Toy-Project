// 네이버 금융 시세 (키 불필요, 비공식 엔드포인트).
// 공개 서비스로 배포할 때는 공공데이터포털 '금융위원회_주식시세정보'나 증권사 Open API로 바꾸는 것을 권장.
const HEADERS = { 'User-Agent': 'Mozilla/5.0 (compatible; StockBrief/1.0)' };

// 아주 단순한 메모리 캐시 (같은 요청을 짧은 시간에 반복하지 않도록)
const cache = new Map();

async function cached(key, ttlMs, loader) {
  const hit = cache.get(key);
  if (hit && hit.expires > Date.now()) return hit.value;

  const value = await loader();
  cache.set(key, { value, expires: Date.now() + ttlMs });
  return value;
}

const toNumber = (value) => (value === undefined || value === null ? null : Number(String(value).replaceAll(',', '')));

// 캔들 (일/주/월봉). symbol: 종목코드 또는 'KOSPI', 'KOSDAQ'
function fetchCandles(symbol, timeframe = 'day', count = 250) {
  return cached(`candles:${symbol}:${timeframe}:${count}`, 5 * 60 * 1000, async () => {
    const params = new URLSearchParams({ symbol, timeframe, count: String(count), requestType: '0' });
    const response = await fetch(`https://fchart.stock.naver.com/sise.nhn?${params}`, { headers: HEADERS });

    if (!response.ok) throw new Error(`시세 요청 실패 (${response.status})`);

    const xml = new TextDecoder('euc-kr').decode(await response.arrayBuffer());

    return [...xml.matchAll(/<item data="([^"]+)"/g)].map(([, data]) => {
      const [date, open, high, low, close, volume] = data.split('|');
      return {
        time: `${date.slice(0, 4)}-${date.slice(4, 6)}-${date.slice(6, 8)}`,
        open: Number(open),
        high: Number(high),
        low: Number(low),
        close: Number(close),
        volume: Number(volume),
      };
    });
  });
}

function parseQuote(d) {
  const direction = d.compareToPreviousPrice?.name; // RISING / FALLING / EVEN / UPPER_LIMIT / LOWER_LIMIT
  const sign = direction === 'FALLING' || direction === 'LOWER_LIMIT' ? -1 : 1;
  return {
    stockCode: d.itemCode,
    name: d.stockName,
    price: toNumber(d.closePrice),
    change: sign * Math.abs(toNumber(d.compareToPreviousClosePrice) || 0),
    changeRate: sign * Math.abs(toNumber(d.fluctuationsRatio) || 0),
    marketStatus: d.marketStatus || null, // OPEN / CLOSE
    tradedAt: d.localTradedAt || null,
    marketValue: toNumber(d.marketValue), // 억원
  };
}

// 현재가 (여러 종목 한 번에)
function fetchQuotes(codes) {
  const key = [...codes].sort().join(',');
  return cached(`quotes:${key}`, 30 * 1000, async () => {
    const response = await fetch(`https://polling.finance.naver.com/api/realtime/domestic/stock/${codes.join(',')}`, {
      headers: HEADERS,
    });
    if (!response.ok) throw new Error(`현재가 요청 실패 (${response.status})`);
    const data = await response.json();
    return (data.datas || []).map(parseQuote);
  });
}

// 시장 지수 (KOSPI / KOSDAQ)
function fetchIndex(code) {
  return cached(`index:${code}`, 30 * 1000, async () => {
    const response = await fetch(`https://polling.finance.naver.com/api/realtime/domestic/index/${code}`, {
      headers: HEADERS,
    });
    if (!response.ok) throw new Error(`지수 요청 실패 (${response.status})`);
    const d = (await response.json()).datas?.[0];
    if (!d) throw new Error('지수 데이터 없음');
    const direction = d.compareToPreviousPrice?.name;
    const sign = direction === 'FALLING' || direction === 'LOWER_LIMIT' ? -1 : 1;
    return {
      code,
      name: d.stockName || code,
      value: toNumber(d.closePrice),
      change: sign * Math.abs(toNumber(d.compareToPreviousClosePrice) || 0),
      changeRate: sign * Math.abs(toNumber(d.fluctuationsRatio) || 0),
      marketStatus: d.marketStatus || null,
    };
  });
}

// 시가총액 순위 (market: 'KOSPI' | 'KOSDAQ'). 한 페이지 최대 100건
function fetchMarketValuePage(market, page, pageSize = 100) {
  return cached(`mv:${market}:${page}:${pageSize}`, 60 * 1000, async () => {
    const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
    const response = await fetch(`https://m.stock.naver.com/api/stocks/marketValue/${market}?${params}`, {
      headers: HEADERS,
    });
    if (!response.ok) throw new Error(`시가총액 순위 요청 실패 (${response.status})`);
    const data = await response.json();
    return { totalCount: data.totalCount, stocks: data.stocks.map(parseQuote) };
  });
}

module.exports = { fetchCandles, fetchQuotes, fetchIndex, fetchMarketValuePage };
