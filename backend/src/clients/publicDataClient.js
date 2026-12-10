// 공공데이터포털 '금융위원회' 시세 API (공식, 무료)
// - 주식시세정보(15094808), 지수시세정보(15094807), 증권상품시세정보(15094806)
// - 이용허락: 공공누리 제4유형 → 출처표시, 비상업적 이용만, 변경 금지 (값을 가공하지 말고 그대로 보여줄 것)
// - 갱신: 하루 1번, 기준일 다음 영업일 오후 1시 이후 (실시간 아님)
// 키: DATA_GO_KR_SERVICE_KEY (공공데이터포털 마이페이지의 '일반 인증키(Decoding)')
const BASE = 'https://apis.data.go.kr/1160100';

const SERVICES = {
  stock: { path: 'GetStockSecuritiesInfoService_V2/getStockPriceInfo_V2' },
  etf: { path: 'GetSecuritiesProductInfoService_V2/getETFPriceInfo_V2' },
  etn: { path: 'GetSecuritiesProductInfoService_V2/getETNPriceInfo_V2' },
  index: { path: 'GetMarketIndexInfoService_V2/getStockMarketIndex_V2' },
};

const PAGE_SIZE = 1000;
const MARKET_LABEL = { KOSPI: 'KOSPI', KOSDAQ: 'KOSDAQ', KONEX: 'KONEX' };

function isConfigured() {
  return Boolean(process.env.DATA_GO_KR_SERVICE_KEY);
}

// 데이터가 하루 한 번만 바뀌어서 캐시를 길게 둔다
const cache = new Map();
async function cached(key, ttlMs, loader) {
  const hit = cache.get(key);
  if (hit && hit.expires > Date.now()) return hit.value;
  const value = await loader();
  cache.set(key, { value, expires: Date.now() + ttlMs });
  return value;
}

const num = (value) => (value === undefined || value === null || value === '' ? null : Number(String(value).replaceAll(',', '')));
const ymdToIso = (ymd) => `${ymd.slice(0, 4)}-${ymd.slice(4, 6)}-${ymd.slice(6, 8)}`;

function ymdDaysAgo(days) {
  const d = new Date(Date.now() + 9 * 60 * 60 * 1000 - days * 24 * 60 * 60 * 1000);
  return d.toISOString().slice(0, 10).replaceAll('-', '');
}

// 한 페이지 요청. 응답: { response: { header: { resultCode, resultMsg }, body: { items: { item }, totalCount } } }
async function requestPage(service, params, pageNo) {
  if (!isConfigured()) throw new Error('DATA_GO_KR_SERVICE_KEY 미설정');

  const query = new URLSearchParams({
    serviceKey: process.env.DATA_GO_KR_SERVICE_KEY,
    resultType: 'json',
    numOfRows: String(PAGE_SIZE),
    pageNo: String(pageNo),
    ...params,
  });
  const response = await fetch(`${BASE}/${SERVICES[service].path}?${query}`);
  const text = await response.text();

  let data = null;
  try {
    data = JSON.parse(text);
  } catch {
    // 오류는 XML 로 오기도 한다
  }

  // 키 오류·없는 서비스 등 공통 오류: { OpenAPI_ServiceResponse: { cmmMsgHeader: { returnAuthMsg, errMsg } } }
  const gatewayError = data?.OpenAPI_ServiceResponse?.cmmMsgHeader;
  if (gatewayError || !data) {
    const reason =
      gatewayError?.returnAuthMsg ||
      gatewayError?.errMsg ||
      (text.match(/<returnAuthMsg>([^<]+)</) || text.match(/<resultMsg>([^<]+)</) || [])[1];
    throw new Error(`공공데이터 응답 오류 (${response.status})${reason ? `: ${reason}` : ''}`);
  }

  const { header, body } = data.response || {};
  if (header?.resultCode !== '00') throw new Error(`공공데이터 오류: ${header?.resultMsg || '알 수 없음'}`);

  const raw = body?.items?.item;
  const items = Array.isArray(raw) ? raw : raw ? [raw] : [];
  return { items, totalCount: Number(body?.totalCount || 0) };
}

// 모든 페이지
async function requestAll(service, params) {
  const first = await requestPage(service, params, 1);
  const items = [...first.items];
  const pages = Math.ceil(first.totalCount / PAGE_SIZE);
  for (let page = 2; page <= pages; page += 1) {
    items.push(...(await requestPage(service, params, page)).items);
  }
  return items;
}

// 종목 한 행 → 화면용 (값은 바꾸지 않고 단위 이름만 맞춘다)
function parseSecurity(row, type) {
  return {
    stockCode: String(row.srtnCd || '').replace(/^A/, ''),
    name: row.itmsNm,
    market: MARKET_LABEL[row.mrktCtg] || null, // ETF·ETN 은 시장 구분이 없다
    type, // STOCK(주식·우선주) / ETF / ETN
    date: ymdToIso(String(row.basDt)),
    price: num(row.clpr), // 종가
    change: num(row.vs), // 전일 대비
    changeRate: num(row.fltRt), // 등락률(%)
    open: num(row.mkp),
    high: num(row.hipr),
    low: num(row.lopr),
    volume: num(row.trqu),
    tradingValue: num(row.trPrc), // 거래대금(원)
    marketValue: num(row.mrktTotAmt), // 시가총액(원)
  };
}

function parseIndex(row) {
  return {
    name: row.idxNm,
    series: row.idxCsf, // KOSPI시리즈 / KOSDAQ시리즈 / KRX시리즈 / 테마지수
    count: num(row.epyItmsCnt), // 구성 종목 수
    date: ymdToIso(String(row.basDt)),
    value: num(row.clpr),
    change: num(row.vs),
    changeRate: num(row.fltRt),
    open: num(row.mkp),
    high: num(row.hipr),
    low: num(row.lopr),
  };
}

// 가장 최근 데이터가 있는 거래일 (삼성전자 기준으로 확인)
function fetchLatestDate() {
  return cached('latest-date', 30 * 60 * 1000, async () => {
    const { items } = await requestPage('stock', { likeSrtnCd: '005930', beginBasDt: ymdDaysAgo(20) }, 1);
    const dates = items.map((row) => String(row.basDt)).sort();
    if (dates.length === 0) throw new Error('최근 시세 데이터가 없습니다');
    return dates[dates.length - 1];
  });
}

// 최근 거래일의 전 종목 시세 (주식·우선주 + ETF + ETN)
function fetchSnapshot() {
  return cached('snapshot', 30 * 60 * 1000, async () => {
    const basDt = await fetchLatestDate();
    const [stocks, etfs, etns] = await Promise.all([
      requestAll('stock', { basDt }),
      requestAll('etf', { basDt }).catch(() => []),
      requestAll('etn', { basDt }).catch(() => []),
    ]);
    const list = [
      ...stocks.map((row) => parseSecurity(row, 'STOCK')),
      ...etfs.map((row) => parseSecurity(row, 'ETF')),
      ...etns.map((row) => parseSecurity(row, 'ETN')),
    ].filter((s) => s.stockCode);
    return { date: ymdToIso(basDt), list, byCode: new Map(list.map((s) => [s.stockCode, s])) };
  });
}

// 종목 일별 시세 (오래된 순). kind: 'stock' | 'etf' | 'etn'
function fetchDailyHistory(stockCode, kind = 'stock', days = 365) {
  return cached(`daily:${kind}:${stockCode}:${days}`, 30 * 60 * 1000, async () => {
    const rows = await requestAll(kind, { likeSrtnCd: stockCode, beginBasDt: ymdDaysAgo(days) });
    return rows
      .map((row) => parseSecurity(row, kind.toUpperCase()))
      .filter((s) => s.stockCode === stockCode)
      .sort((a, b) => a.date.localeCompare(b.date));
  });
}

// 지수 일별 시세 (오래된 순). idxNm 은 정확한 지수명 ('코스피', '코스닥', '코스피 200', '코스닥 150')
// 업종 지수는 코스피·코스닥에 같은 이름이 있어서('IT 서비스') series 로 구분한다
// 2024-12 이후 일부 지수명이 바뀌어서, 띄어쓰기가 없는 이름('코스피200')도 한 번 더 찾아본다
function fetchIndexHistory(idxNm, days = 90, series = null) {
  return cached(`index:${idxNm}:${series}:${days}`, 30 * 60 * 1000, async () => {
    const names = [...new Set([idxNm, idxNm.replaceAll(' ', '')])];
    for (const name of names) {
      const rows = await requestAll('index', { idxNm: name, beginBasDt: ymdDaysAgo(days) });
      const list = rows
        .map(parseIndex)
        .filter((r) => r.name === name && (!series || r.series === series))
        .sort((a, b) => a.date.localeCompare(b.date));
      if (list.length > 0) return list;
    }
    return [];
  });
}

// 최근 거래일의 전체 지수 (약 170개, 업종 지수 포함)
function fetchIndexSnapshot() {
  return cached('index-snapshot', 30 * 60 * 1000, async () => {
    const basDt = await fetchLatestDate();
    const rows = await requestAll('index', { basDt });
    return { date: ymdToIso(basDt), list: rows.map(parseIndex) };
  });
}

module.exports = { isConfigured, fetchLatestDate, fetchSnapshot, fetchDailyHistory, fetchIndexHistory, fetchIndexSnapshot };
