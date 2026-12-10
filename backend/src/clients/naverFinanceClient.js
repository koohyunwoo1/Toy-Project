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

// 1분 원본: 최근 며칠치. 시/고/저는 null 이고 종가와 '그날 누적' 거래량만 온다
function fetchMinuteRaw(symbol) {
  return cached(`minute:${symbol}`, 60 * 1000, async () => {
    const params = new URLSearchParams({ symbol, timeframe: 'minute', count: '5000', requestType: '0' });
    const response = await fetch(`https://fchart.stock.naver.com/sise.nhn?${params}`, { headers: HEADERS });

    if (!response.ok) throw new Error(`분봉 요청 실패 (${response.status})`);

    const xml = new TextDecoder('euc-kr').decode(await response.arrayBuffer());

    return [...xml.matchAll(/<item data="([^"]+)"/g)].map(([, data]) => {
      const fields = data.split('|');
      return { stamp: fields[0], close: Number(fields[4]), cumVolume: Number(fields[5]) || 0 };
    });
  });
}

// 분봉 (interval: 1 / 5 / 30 ...). 원본에 시/고/저가 없어서
// 시가 = 직전 분 종가, 고가·저가 = 구간 안 종가들(시가 포함)의 최대·최소로 근사한다.
// time 은 차트 라이브러리용 초 단위 값인데, 한국 시각을 UTC 로 넣어 축에 한국 시각 그대로 찍히게 한다.
async function fetchMinuteCandles(symbol, interval = 1) {
  const rows = await fetchMinuteRaw(symbol);
  const candles = [];
  let prevClose = null;
  let prevDay = null;
  let prevCum = 0;

  for (const row of rows) {
    const s = row.stamp; // yyyyMMddHHmm
    if (!/^\d{12}$/.test(s) || !row.close) continue;

    const day = s.slice(0, 8);
    const minuteOfDay = Number(s.slice(8, 10)) * 60 + Number(s.slice(10, 12));
    const bucket = minuteOfDay - (minuteOfDay % interval);
    const time =
      Date.UTC(Number(s.slice(0, 4)), Number(s.slice(4, 6)) - 1, Number(s.slice(6, 8)), Math.floor(bucket / 60), bucket % 60) / 1000;

    const volume = day === prevDay ? Math.max(0, row.cumVolume - prevCum) : row.cumVolume;
    const open = prevClose ?? row.close;
    const last = candles[candles.length - 1];

    if (last && last.time === time) {
      last.high = Math.max(last.high, row.close);
      last.low = Math.min(last.low, row.close);
      last.close = row.close;
      last.volume += volume;
    } else {
      candles.push({
        time,
        open,
        high: Math.max(open, row.close),
        low: Math.min(open, row.close),
        close: row.close,
        volume,
      });
    }

    prevClose = row.close;
    prevDay = day;
    prevCum = row.cumVolume;
  }

  return candles;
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
    endType: d.stockEndType || null, // stock / etf / etn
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
      tradedAt: d.localTradedAt || null, // 이 값의 기준 시각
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

// 상승률/하락률 상위 (direction: 'up' | 'down', market: 'KOSPI' | 'KOSDAQ')
function fetchMovers(direction, market, pageSize = 10) {
  return cached(`movers:${direction}:${market}:${pageSize}`, 60 * 1000, async () => {
    const params = new URLSearchParams({ page: '1', pageSize: String(pageSize) });
    const response = await fetch(`https://m.stock.naver.com/api/stocks/${direction}/${market}?${params}`, {
      headers: HEADERS,
    });
    if (!response.ok) throw new Error(`등락률 순위 요청 실패 (${response.status})`);
    const data = await response.json();
    return (data.stocks || []).map((d) => ({
      ...parseQuote(d),
      tradingValue: toNumber(d.accumulatedTradingValue), // 백만원
      limit: d.compareToPreviousPrice?.name === 'UPPER_LIMIT' || d.compareToPreviousPrice?.name === 'LOWER_LIMIT',
    }));
  });
}

// 업종·테마 (kind: 'industry' | 'theme'). 네이버는 한 번에 최대 100건까지만 준다
const GROUP_PAGE_SIZE = 100;

function parseGroup(g) {
  return {
    no: g.no,
    name: g.name,
    changeRate: toNumber(g.changeRate) || 0, // 소속 종목 평균 등락률(%)
    totalCount: g.totalCount,
    riseCount: g.riseCount,
    fallCount: g.fallCount,
    steadyCount: g.steadyCount,
  };
}

// 업종·테마 전체 목록 (평균 등락률 높은 순으로 온다)
function fetchGroups(kind) {
  return cached(`groups:${kind}`, 60 * 1000, async () => {
    const groups = [];
    for (let page = 1; page <= 10; page += 1) {
      const params = new URLSearchParams({ page: String(page), pageSize: String(GROUP_PAGE_SIZE) });
      const response = await fetch(`https://m.stock.naver.com/api/stocks/${kind}?${params}`, { headers: HEADERS });
      if (!response.ok) throw new Error(`${kind} 목록 요청 실패 (${response.status})`);
      const data = await response.json();
      groups.push(...(data.groups || []).map(parseGroup));
      if (groups.length >= data.totalCount || !data.groups?.length) break;
    }
    return groups;
  });
}

// 업종·테마 소속 종목 (등락률 높은 순으로 온다). 테마는 설명과 종목별 편입 사유도 준다
function fetchGroupStocks(kind, no, page = 1, pageSize = 50) {
  return cached(`group:${kind}:${no}:${page}:${pageSize}`, 60 * 1000, async () => {
    const params = new URLSearchParams({ page: String(page), pageSize: String(Math.min(pageSize, GROUP_PAGE_SIZE)) });
    const response = await fetch(`https://m.stock.naver.com/api/stocks/${kind}/${no}?${params}`, { headers: HEADERS });
    if (!response.ok) throw new Error(`${kind} 종목 요청 실패 (${response.status})`);
    const data = await response.json();
    const reasons = data.themeItemInfoMap || {};
    return {
      group: data.groupInfo ? parseGroup(data.groupInfo) : null,
      description: data.themeDescription || null,
      totalCount: data.totalCount || 0,
      stocks: (data.stocks || []).map((d) => ({
        ...parseQuote(d),
        tradingValue: toNumber(d.accumulatedTradingValue), // 백만원
        reason: reasons[d.itemCode] || null, // 테마 편입 사유
      })),
    };
  });
}

module.exports = { fetchCandles, fetchMinuteCandles, fetchMovers, fetchGroups, fetchGroupStocks, fetchQuotes, fetchIndex, fetchMarketValuePage };
