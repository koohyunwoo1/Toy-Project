const stockService = require('../services/stockService');

async function search(req, res) {
  res.json({ success: true, stocks: await stockService.search(req.query.q) });
}

async function detail(req, res) {
  const stock = await stockService.getStockOrThrow(req.params.code);
  const { corp_code, ...publicStock } = stock;
  res.json({ success: true, stock: { ...publicStock, has_dart: Boolean(corp_code) } });
}

async function feed(req, res) {
  res.json({ success: true, items: await stockService.getStockFeed(req.params.code, req.query) });
}

async function refresh(req, res) {
  res.json({ success: true, result: await stockService.refreshStock(req.params.code) });
}

async function chart(req, res) {
  res.json({ success: true, ...(await stockService.getChart(req.params.code, req.query.timeframe)) });
}

async function quote(req, res) {
  res.json({ success: true, quote: await stockService.getQuote(req.params.code) });
}

module.exports = { search, detail, feed, refresh, chart, quote };
