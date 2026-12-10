const pool = require('../config/db');
const { toChosung, isChosungOnly } = require('../utils/hangul');

async function upsertListed(companies) {
  // 한 번에 너무 많은 파라미터를 보내지 않도록 500건씩 나눠서 저장
  for (let i = 0; i < companies.length; i += 500) {
    const chunk = companies.slice(i, i + 500);
    const values = [];
    const params = [];

    chunk.forEach((c, idx) => {
      values.push(`($${idx * 4 + 1}, $${idx * 4 + 2}, $${idx * 4 + 3}, $${idx * 4 + 4})`);
      params.push(c.stockCode, c.corpName, c.market, toChosung(c.corpName));
    });

    await pool.query(
      `INSERT INTO stocks (stock_code, corp_name, market, name_chosung)
       VALUES ${values.join(', ')}
       ON CONFLICT (stock_code)
       DO UPDATE SET corp_name = EXCLUDED.corp_name,
                     market = EXCLUDED.market,
                     name_chosung = EXCLUDED.name_chosung,
                     security_type = 'STOCK',
                     parent_code = NULL,
                     updated_at = NOW()`,
      params
    );
  }
}

// KRX 상장법인목록에 없는 우선주·ETF·ETN (네이버 시세 목록 기준). KRX 종목 행은 건드리지 않는다
async function upsertExtraSecurities(entries) {
  if (entries.length === 0) return 0;
  const result = await pool.query(
    `INSERT INTO stocks (stock_code, corp_name, market, name_chosung, security_type, parent_code, market_value)
     SELECT * FROM UNNEST($1::text[], $2::text[], $3::text[], $4::text[], $5::text[], $6::text[], $7::bigint[])
     ON CONFLICT (stock_code)
     DO UPDATE SET corp_name = EXCLUDED.corp_name,
                   market = EXCLUDED.market,
                   name_chosung = EXCLUDED.name_chosung,
                   security_type = EXCLUDED.security_type,
                   parent_code = EXCLUDED.parent_code,
                   market_value = EXCLUDED.market_value,
                   updated_at = NOW()
     WHERE stocks.security_type <> 'STOCK'`,
    [
      entries.map((e) => e.stockCode),
      entries.map((e) => e.name),
      entries.map((e) => e.market),
      entries.map((e) => toChosung(e.name)),
      entries.map((e) => e.securityType),
      entries.map((e) => e.parentCode),
      entries.map((e) => e.marketValue ?? null),
    ]
  );
  return result.rowCount;
}

// 수천 건을 한 건씩 보내면 클라우드 DB 왕복 시간 때문에 몇 분이 걸린다 → 배열로 묶어 쿼리 1번에 처리
async function updateCorpCodes(entries) {
  const result = await pool.query(
    `UPDATE stocks s
     SET corp_code = v.corp_code, updated_at = NOW()
     FROM UNNEST($1::text[], $2::text[]) AS v(stock_code, corp_code)
     WHERE s.stock_code = v.stock_code
       AND s.corp_code IS DISTINCT FROM v.corp_code`,
    [entries.map((e) => e.stockCode), entries.map((e) => e.corpCode)]
  );
  return result.rowCount;
}

async function updateMarketValues(entries) {
  const result = await pool.query(
    `UPDATE stocks s
     SET market_value = v.market_value
     FROM UNNEST($1::text[], $2::bigint[]) AS v(stock_code, market_value)
     WHERE s.stock_code = v.stock_code`,
    [entries.map((e) => e.stockCode), entries.map((e) => e.marketValue)]
  );
  return result.rowCount;
}

// 검색 순서: 정확히 일치·별칭 → 시가총액 큰 순 (그래서 '하이' 를 치면 SK하이닉스가 위로 온다)
// 지원: 이름 일부('하이'), 종목코드('005930'), 초성('ㅅㅅㅈㅈ'), 별칭('삼전', '하닉'), 영문 표기('엘지' → LG)
async function search(query, limit = 20) {
  const q = query.trim();
  const lower = q.toLowerCase();
  const variants = [...new Set([q, normalizeKoreanBrand(q)])];

  const result = await pool.query(
    `WITH alias_hits AS (
       SELECT stock_code FROM stock_aliases WHERE alias = $1 OR alias LIKE $1 || '%'
     )
     SELECT s.stock_code, s.corp_name, s.market, s.market_value, s.security_type,
            (s.corp_name ILIKE ANY($2) OR s.stock_code = UPPER($3)) AS exact,
            (s.stock_code IN (SELECT stock_code FROM alias_hits)) AS alias_hit
     FROM stocks s
     WHERE s.corp_name ILIKE ANY($4)
        OR s.stock_code LIKE UPPER($3) || '%'
        OR s.stock_code IN (SELECT stock_code FROM alias_hits)
        OR ($5 AND s.name_chosung LIKE '%' || $3 || '%')
     ORDER BY exact DESC, alias_hit DESC, s.market_value DESC NULLS LAST, LENGTH(s.corp_name), s.corp_name
     LIMIT $6`,
    [lower, variants, q, variants.map((v) => `%${v}%`), isChosungOnly(q), limit]
  );
  return result.rows.map(({ exact, alias_hit, ...row }) => row);
}

// 한글로 쓴 영문 기업명 앞부분을 실제 표기로: '엘지전자' → 'LG전자'
const BRAND_MAP = [
  ['엘지', 'LG'],
  ['에스케이', 'SK'],
  ['케이티', 'KT'],
  ['씨제이', 'CJ'],
  ['지에스', 'GS'],
  ['에이치디', 'HD'],
  ['케이비', 'KB'],
  ['디비', 'DB'],
  ['네이버', 'NAVER'],
];

function normalizeKoreanBrand(text) {
  for (const [ko, en] of BRAND_MAP) {
    if (text.startsWith(ko)) return en + text.slice(ko.length);
  }
  return text;
}

// 우선주는 자기 DART 고유번호가 없어서 보통주(parent)의 것을 쓴다 → 공시·뉴스를 보통주 기준으로 수집
async function findByCode(stockCode) {
  const result = await pool.query(
    `SELECT s.stock_code, COALESCE(s.corp_code, p.corp_code) AS corp_code, s.corp_name, s.market,
            s.security_type, s.parent_code, p.corp_name AS parent_name
     FROM stocks s
     LEFT JOIN stocks p ON p.stock_code = s.parent_code
     WHERE s.stock_code = $1`,
    [stockCode]
  );
  return result.rows[0] || null;
}

// 주어진 코드 중 종목 마스터에 있는 것만 (우선주 등은 KRX 상장법인목록에 없어 빠져 있음)
async function findExistingCodes(stockCodes) {
  if (stockCodes.length === 0) return new Set();
  const result = await pool.query('SELECT stock_code FROM stocks WHERE stock_code = ANY($1)', [stockCodes]);
  return new Set(result.rows.map((row) => row.stock_code));
}

async function count() {
  const result = await pool.query('SELECT COUNT(*)::int AS total, COUNT(corp_code)::int AS with_corp_code, COUNT(market_value)::int AS with_market_value FROM stocks');
  return result.rows[0];
}

async function findTopByMarketValue(limit) {
  const result = await pool.query(
    `SELECT stock_code, corp_name, market, market_value FROM stocks
     WHERE market_value IS NOT NULL ORDER BY market_value DESC LIMIT $1`,
    [limit]
  );
  return result.rows;
}

module.exports = { upsertListed, upsertExtraSecurities, updateCorpCodes, updateMarketValues, search, findByCode, findExistingCodes, count, findTopByMarketValue };
