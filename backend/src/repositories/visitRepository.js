const pool = require('../config/db');

// 같은 날 같은 방문자는 한 번만 (PK 충돌은 무시)
async function record(visitDate, visitorHash, region) {
  await pool.query(
    `INSERT INTO daily_visits (visit_date, visitor_hash, region) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`,
    [visitDate, visitorHash, region]
  );
}

async function deleteBefore(visitDate) {
  await pool.query(`DELETE FROM daily_visits WHERE visit_date < $1`, [visitDate]);
}

// 기간 안의 일별 방문자 수 (기록이 있는 날만)
async function countByDay(fromDate) {
  const result = await pool.query(
    `SELECT to_char(visit_date, 'YYYY-MM-DD') AS date, COUNT(*)::int AS visitors
     FROM daily_visits
     WHERE visit_date >= $1
     GROUP BY visit_date
     ORDER BY visit_date`,
    [fromDate]
  );
  return result.rows;
}

// 기간 안의 시/도별 방문자 수 (지역 기록 전 방문은 region 이 NULL)
async function countByRegion(fromDate) {
  const result = await pool.query(
    `SELECT region, COUNT(*)::int AS visitors
     FROM daily_visits
     WHERE visit_date >= $1
     GROUP BY region
     ORDER BY visitors DESC, region`,
    [fromDate]
  );
  return result.rows;
}

// 회원 수 (created_at 은 'YYYYMMDDHH24MISS' 한국 시각 문자열)
async function countUsers(todayYmd) {
  const result = await pool.query(
    `SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE created_at LIKE $1 || '%')::int AS today FROM users`,
    [todayYmd]
  );
  return result.rows[0];
}

module.exports = { record, deleteBefore, countByDay, countByRegion, countUsers };
