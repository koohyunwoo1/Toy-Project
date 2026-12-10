// 관심종목 공시·뉴스 1회 수집. 실행: npm run collect
// 리눅스 서버에서는 crontab 에 등록해서 주기적으로 실행하면 된다.
require('dotenv').config();

const pool = require('../config/db');
const collectorService = require('../services/collectorService');

collectorService
  .collectAll()
  .then((results) => {
    for (const r of results) console.log(JSON.stringify(r));
    console.log(`✔ ${results.length}개 종목 수집 완료`);
  })
  .catch((error) => {
    console.error('수집 실패:', error.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
