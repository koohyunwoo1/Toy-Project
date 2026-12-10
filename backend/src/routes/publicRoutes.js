// 로그인 없이 볼 수 있는 API (랜딩 페이지용)
const express = require('express');
const publicService = require('../services/publicService');
const sectorService = require('../services/sectorService');

const router = express.Router();

router.get('/overview', async (req, res) => {
  res.json({ success: true, ...(await publicService.getOverview()) });
});

// 지수 5종 + 급등·급락 (대시보드용, 공개 시세라 로그인 불필요)
router.get('/market', async (req, res) => {
  res.json({ success: true, ...(await publicService.getMarketBoard()) });
});

// 업종·테마 평균 등락률 목록 (kind: industry | theme)
router.get('/sectors/:kind', async (req, res) => {
  res.json({ success: true, groups: await sectorService.getGroups(req.params.kind) });
});

// 업종·테마 소속 종목 (급등순)
router.get('/sectors/:kind/:no', async (req, res) => {
  res.json({ success: true, ...(await sectorService.getGroupStocks(req.params.kind, req.params.no, req.query.page)) });
});

module.exports = router;
