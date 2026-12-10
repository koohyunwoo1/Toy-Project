// 로그인 없이 볼 수 있는 API (랜딩 페이지용)
const express = require('express');
const publicService = require('../services/publicService');

const router = express.Router();

router.get('/overview', async (req, res) => {
  res.json({ success: true, ...(await publicService.getOverview()) });
});

module.exports = router;
