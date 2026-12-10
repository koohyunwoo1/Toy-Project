// 업종·테마별 평균 등락률과 소속 종목 (네이버 금융 기준)
const naverFinanceClient = require('../clients/naverFinanceClient');
const stockRepository = require('../repositories/stockRepository');
const AppError = require('../utils/AppError');

const KINDS = ['industry', 'theme'];
const PAGE_SIZE = 50;

function checkKind(kind) {
  if (!KINDS.includes(kind)) throw new AppError(400, '업종(industry) 또는 테마(theme)만 볼 수 있습니다.');
}

async function getGroups(kind) {
  checkKind(kind);
  try {
    return await naverFinanceClient.fetchGroups(kind);
  } catch (error) {
    console.error('[sector]', error.message);
    throw new AppError(502, '업종·테마 시세를 불러오지 못했습니다.');
  }
}

async function getGroupStocks(kind, no, page) {
  checkKind(kind);
  const groupNo = Number(no);
  if (!Number.isInteger(groupNo) || groupNo <= 0) throw new AppError(400, '잘못된 업종·테마 번호입니다.');
  const pageNo = Math.max(1, Math.min(Number(page) || 1, 50));

  let result;
  try {
    result = await naverFinanceClient.fetchGroupStocks(kind, groupNo, pageNo, PAGE_SIZE);
  } catch (error) {
    console.error('[sector]', error.message);
    throw new AppError(502, '업종·테마 종목을 불러오지 못했습니다.');
  }
  if (!result.group) throw new AppError(404, '업종·테마를 찾을 수 없습니다.');

  // 상세 페이지가 있는 종목만 링크하도록 표시
  const known = await stockRepository.findExistingCodes(result.stocks.map((s) => s.stockCode)).catch(() => new Set());

  return {
    ...result,
    page: pageNo,
    hasMore: pageNo * PAGE_SIZE < result.totalCount,
    stocks: result.stocks.map((s) => ({ ...s, hasPage: known.has(s.stockCode) })),
  };
}

module.exports = { getGroups, getGroupStocks };
