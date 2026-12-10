const pool = require('../config/db');

async function findInRange(fromDate, toDate) {
  const result = await pool.query(
    `SELECT id, TO_CHAR(event_date, 'YYYY-MM-DD') AS day, title, category, description, source_url
     FROM market_events
     WHERE event_date BETWEEN $1::date AND $2::date
     ORDER BY event_date, id`,
    [fromDate, toDate]
  );
  return result.rows;
}

async function findUpcoming(fromDate, limit) {
  const result = await pool.query(
    `SELECT id, TO_CHAR(event_date, 'YYYY-MM-DD') AS day, title, category, description, source_url
     FROM market_events
     WHERE event_date >= $1::date
     ORDER BY event_date, id
     LIMIT $2`,
    [fromDate, limit]
  );
  return result.rows;
}

module.exports = { findInRange, findUpcoming };
