// 스키마 생성 + 경제 일정 시드. 실행: npm run db:migrate
require('dotenv').config();

const fs = require('fs');
const path = require('path');
const pool = require('../config/db');
const marketEvents = require('./marketEvents');
const stockAliases = require('./stockAliases');

async function migrate() {
  const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  await pool.query(schema);
  console.log('✔ 스키마 적용 완료');

  for (const event of marketEvents) {
    await pool.query(
      `INSERT INTO market_events (event_date, title, category, description, source_url)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (event_date, title)
       DO UPDATE SET category = EXCLUDED.category,
                     description = EXCLUDED.description,
                     source_url = EXCLUDED.source_url`,
      [event.event_date, event.title, event.category, event.description, event.source_url]
    );
  }
  console.log(`✔ 경제 일정 ${marketEvents.length}건 반영`);

  // 별칭은 종목 마스터가 있어야 들어간다 (없는 종목코드는 건너뜀)
  const result = await pool.query(
    `INSERT INTO stock_aliases (alias, stock_code)
     SELECT v.alias, v.stock_code
     FROM UNNEST($1::text[], $2::text[]) AS v(alias, stock_code)
     JOIN stocks s ON s.stock_code = v.stock_code
     ON CONFLICT DO NOTHING`,
    [stockAliases.map((a) => a[0].toLowerCase()), stockAliases.map((a) => a[1])]
  );
  console.log(`✔ 종목 별칭 ${result.rowCount}건 추가`);
}

migrate()
  .catch((error) => {
    console.error('마이그레이션 실패:', error.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
