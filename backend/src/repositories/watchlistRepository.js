const pool = require('../config/db');

async function findByUser(userId) {
  const result = await pool.query(
    `SELECT s.stock_code, s.corp_name, s.market, s.security_type, w.created_at,
            (SELECT MAX(f.published_at) FROM feed_items f WHERE f.stock_code = s.stock_code) AS last_item_at
     FROM watchlist_items w
     JOIN stocks s ON s.stock_code = w.stock_code
     WHERE w.user_id = $1
     ORDER BY w.created_at`,
    [userId]
  );
  return result.rows;
}

async function add(userId, stockCode) {
  const result = await pool.query(
    `INSERT INTO watchlist_items (user_id, stock_code) VALUES ($1, $2)
     ON CONFLICT DO NOTHING`,
    [userId, stockCode]
  );
  return result.rowCount > 0;
}

async function remove(userId, stockCode) {
  const result = await pool.query(
    `DELETE FROM watchlist_items WHERE user_id = $1 AND stock_code = $2`,
    [userId, stockCode]
  );
  return result.rowCount > 0;
}

async function countByUser(userId) {
  const result = await pool.query(`SELECT COUNT(*)::int AS n FROM watchlist_items WHERE user_id = $1`, [userId]);
  return result.rows[0].n;
}

// 수집 대상: 누군가의 관심종목에 들어 있는 종목 전체
async function findAllWatchedStocks() {
  const result = await pool.query(
    `SELECT DISTINCT s.stock_code, COALESCE(s.corp_code, p.corp_code) AS corp_code, s.corp_name, s.market,
            s.security_type, p.corp_name AS parent_name
     FROM watchlist_items w
     JOIN stocks s ON s.stock_code = w.stock_code
     LEFT JOIN stocks p ON p.stock_code = s.parent_code`
  );
  return result.rows;
}

module.exports = { findByUser, add, remove, countByUser, findAllWatchedStocks };
