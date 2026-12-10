const express = require('express');
const stockController = require('../controllers/stockController');
const { requireAuth } = require('../middlewares/auth');

const router = express.Router();

router.use(requireAuth);

router.get('/search', stockController.search);
router.get('/:code', stockController.detail);
router.get('/:code/feed', stockController.feed);
router.get('/:code/chart', stockController.chart);
router.get('/:code/quote', stockController.quote);
router.post('/:code/refresh', stockController.refresh);

module.exports = router;
