// 로그인 없이 볼 수 있는 API (랜딩 페이지용)
const express = require('express');
const publicService = require('../services/publicService');

const router = express.Router();

router.get('/overview', async (req, res) => {
  res.json({ success: true, ...(await publicService.getOverview()) });
});

// 지수 4종 + 등락률 순위 (최근 거래일 종가 기준, 로그인 불필요)
router.get('/market', async (req, res) => {
  res.json({ success: true, ...(await publicService.getMarketBoard()) });
});


module.exports = router;
