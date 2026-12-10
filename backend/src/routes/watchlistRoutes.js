const express = require('express');
const watchlistController = require('../controllers/watchlistController');
const { requireAuth } = require('../middlewares/auth');

const router = express.Router();

router.use(requireAuth);

router.get('/', watchlistController.list);
router.post('/', watchlistController.add);
router.get('/feed', watchlistController.feed);
router.delete('/:code', watchlistController.remove);

module.exports = router;
