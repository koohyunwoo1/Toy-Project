const pool = require('../config/db');

async function findLatest(stockCode) {
  const result = await pool.query(
    `SELECT stock_code, TO_CHAR(brief_date, 'YYYY-MM-DD') AS brief_date, content, model,
            item_count, latest_item_id, created_at
     FROM stock_briefings
     WHERE stock_code = $1
     ORDER BY brief_date DESC
     LIMIT 1`,
    [stockCode]
  );
  return result.rows[0] || null;
}

async function upsert({ stockCode, briefDate, content, model, itemCount, latestItemId }) {
  const result = await pool.query(
    `INSERT INTO stock_briefings (stock_code, brief_date, content, model, item_count, latest_item_id)
     VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (stock_code, brief_date)
     DO UPDATE SET content = EXCLUDED.content, model = EXCLUDED.model,
                   item_count = EXCLUDED.item_count, latest_item_id = EXCLUDED.latest_item_id,
                   created_at = NOW()
     RETURNING stock_code, TO_CHAR(brief_date, 'YYYY-MM-DD') AS brief_date, content, model,
               item_count, latest_item_id, created_at`,
    [stockCode, briefDate, JSON.stringify(content), model, itemCount, latestItemId]
  );
  return result.rows[0];
}

module.exports = { findLatest, upsert };
