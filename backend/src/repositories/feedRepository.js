const pool = require('../config/db');

// 여러 건을 한 번에 저장하고 새로 들어간 건수를 반환
// - 같은 기사가 다른 ID 로 들어오는 걸 막기 위해 뉴스는 같은 종목·같은 제목이 이미 있으면 건너뛴다
//   (공시는 'IR 개최'처럼 같은 제목이 날짜만 달리해 반복되므로 제목으로 거르지 않는다)
// - 이미 있는 뉴스에 요약이 비어 있으면 이번에 받은 요약으로 채운다 (Google → 네이버로 바꾼 경우)
async function insertMany(stockCode, sourceType, items) {
  if (items.length === 0) return 0;

  const params = [
    stockCode,
    sourceType,
    items.map((i) => i.externalId),
    items.map((i) => i.title),
    items.map((i) => i.url),
    items.map((i) => i.publisher),
    items.map((i) => i.publishedAt),
    items.map((i) => i.summary ?? null),
  ];

  if (sourceType === 'NEWS') {
    await pool.query(
      `UPDATE feed_items f SET summary = v.summary
       FROM UNNEST($3::text[], $4::text[]) AS v(title, summary)
       WHERE f.stock_code = $1 AND f.source_type = $2 AND f.title = v.title
         AND f.summary IS NULL AND v.summary IS NOT NULL`,
      [stockCode, sourceType, params[3], params[7]]
    );
  }

  const result = await pool.query(
    `INSERT INTO feed_items (stock_code, source_type, external_id, title, url, publisher, published_at, summary)
     SELECT DISTINCT ON (CASE WHEN $2::text = 'NEWS' THEN v.title ELSE v.external_id END)
            $1::varchar, $2::varchar, v.external_id, v.title, v.url, v.publisher, v.published_at, v.summary
     FROM UNNEST($3::text[], $4::text[], $5::text[], $6::text[], $7::timestamptz[], $8::text[])
          AS v(external_id, title, url, publisher, published_at, summary)
     WHERE $2::text <> 'NEWS' OR NOT EXISTS (
       SELECT 1 FROM feed_items e WHERE e.stock_code = $1::varchar AND e.source_type = 'NEWS' AND e.title = v.title
     )
     ON CONFLICT (stock_code, source_type, external_id) DO NOTHING`,
    params
  );
  return result.rowCount;
}

const FEED_COLUMNS = `f.id, f.stock_code, s.corp_name, f.source_type, f.title, f.url, f.publisher, f.published_at`;

// 로그인한 사용자의 관심종목 전체 피드
async function findForUser(userId, { sourceType, limit, offset }) {
  const result = await pool.query(
    `SELECT ${FEED_COLUMNS}
     FROM feed_items f
     JOIN watchlist_items w ON w.stock_code = f.stock_code AND w.user_id = $1
     JOIN stocks s ON s.stock_code = f.stock_code
     WHERE ($2::text IS NULL OR f.source_type = $2)
     ORDER BY f.published_at DESC, f.id DESC
     LIMIT $3 OFFSET $4`,
    [userId, sourceType || null, limit, offset]
  );
  return result.rows;
}

async function findByStock(stockCode, { sourceType, limit, offset }) {
  const result = await pool.query(
    `SELECT ${FEED_COLUMNS}
     FROM feed_items f
     JOIN stocks s ON s.stock_code = f.stock_code
     WHERE f.stock_code = $1 AND ($2::text IS NULL OR f.source_type = $2)
     ORDER BY f.published_at DESC, f.id DESC
     LIMIT $3 OFFSET $4`,
    [stockCode, sourceType || null, limit, offset]
  );
  return result.rows;
}

// AI 브리핑 입력: 최근 N일 자료
async function findRecentForBriefing(stockCode, days, limit) {
  const result = await pool.query(
    `SELECT id, source_type, title, publisher, published_at
     FROM feed_items
     WHERE stock_code = $1 AND published_at >= NOW() - ($2 || ' days')::interval
     ORDER BY (source_type = 'DISCLOSURE') DESC, published_at DESC
     LIMIT $3`,
    [stockCode, String(days), limit]
  );
  return result.rows;
}

// 캘린더: 관심종목 공시를 KST 날짜별로
async function findDisclosuresForUserInRange(userId, fromDate, toDate) {
  const result = await pool.query(
    `SELECT f.id, f.stock_code, s.corp_name, f.title, f.url,
            TO_CHAR(f.published_at AT TIME ZONE 'Asia/Seoul', 'YYYY-MM-DD') AS day
     FROM feed_items f
     JOIN watchlist_items w ON w.stock_code = f.stock_code AND w.user_id = $1
     JOIN stocks s ON s.stock_code = f.stock_code
     WHERE f.source_type = 'DISCLOSURE'
       AND (f.published_at AT TIME ZONE 'Asia/Seoul')::date BETWEEN $2::date AND $3::date
     ORDER BY f.published_at`,
    [userId, fromDate, toDate]
  );
  return result.rows;
}

// 공시·뉴스 1건 상세
async function findById(id) {
  const result = await pool.query(
    `SELECT ${FEED_COLUMNS}, f.summary, f.external_id, s.market
     FROM feed_items f JOIN stocks s ON s.stock_code = f.stock_code
     WHERE f.id = $1`,
    [id]
  );
  return result.rows[0] || null;
}

// 같은 종목의 다른 소식 (해당 항목 제외)
async function findRelated(stockCode, excludeId, limit) {
  const result = await pool.query(
    `SELECT ${FEED_COLUMNS}
     FROM feed_items f JOIN stocks s ON s.stock_code = f.stock_code
     WHERE f.stock_code = $1 AND f.id <> $2
     ORDER BY f.published_at DESC, f.id DESC
     LIMIT $3`,
    [stockCode, excludeId, limit]
  );
  return result.rows;
}

async function findDocument(rceptNo) {
  const result = await pool.query('SELECT html, truncated FROM disclosure_documents WHERE rcept_no = $1', [rceptNo]);
  return result.rows[0] || null;
}

async function saveDocument(rceptNo, { html, truncated }) {
  await pool.query(
    `INSERT INTO disclosure_documents (rcept_no, html, truncated) VALUES ($1, $2, $3)
     ON CONFLICT (rcept_no) DO NOTHING`,
    [rceptNo, html, truncated]
  );
}

async function findComments(feedItemId) {
  const result = await pool.query(
    `SELECT c.id, c.user_id, c.content, c.created_at, u.username AS author_name, u.profile_image_url AS author_image
     FROM feed_comments c JOIN users u ON u.id = c.user_id
     WHERE c.feed_item_id = $1
     ORDER BY c.created_at, c.id`,
    [feedItemId]
  );
  return result.rows;
}

async function createComment({ feedItemId, userId, content }) {
  await pool.query('INSERT INTO feed_comments (feed_item_id, user_id, content) VALUES ($1, $2, $3)', [feedItemId, userId, content]);
}

async function findComment(id) {
  const result = await pool.query('SELECT id, feed_item_id, user_id FROM feed_comments WHERE id = $1', [id]);
  return result.rows[0] || null;
}

async function deleteComment(id) {
  await pool.query('DELETE FROM feed_comments WHERE id = $1', [id]);
}

module.exports = {
  findById,
  findRelated,
  findDocument,
  saveDocument,
  findComments,
  createComment,
  findComment,
  deleteComment,
  insertMany, findForUser, findByStock, findRecentForBriefing, findDisclosuresForUserInRange };
