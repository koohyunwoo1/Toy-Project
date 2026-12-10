// 로그인 없이 볼 수 있는 API (랜딩 페이지용)
const express = require('express');
const publicService = require('../services/publicService');
const sectorService = require('../services/sectorService');

const router = express.Router();

router.get('/overview', async (req, res) => {
  res.json({ success: true, ...(await publicService.getOverview()) });
});

// 지수 4종 + 등락률 순위 (최근 거래일 종가 기준, 로그인 불필요)
router.get('/market', async (req, res) => {
  res.json({ success: true, ...(await publicService.getMarketBoard()) });
});


// 업종별 등락 (코스피·코스닥 업종 지수, 최근 거래일 종가 기준)
router.get('/sectors', async (req, res) => {
  res.json({ success: true, ...(await sectorService.getSectors()) });
});

// 업종 지수 최근 흐름 (미니 차트)
router.get('/sectors/:market/history', async (req, res) => {
  res.json({ success: true, ...(await sectorService.getSectorHistory(req.params.market, req.query.name)) });
});

module.exports = router;
