// 업종별 등락 (공공데이터 지수시세정보의 코스피·코스닥 업종 지수)
// - 값은 거래소가 계산한 업종 지수 등락률 그대로 (평균을 직접 계산하지 않음)
// - 지수 데이터에는 구성 종목 목록이 없어서, 업종을 누르면 지수 흐름만 보여준다
const publicDataClient = require('../clients/publicDataClient');
const AppError = require('../utils/AppError');

const SERIES = { KOSPI: 'KOSPI시리즈', KOSDAQ: 'KOSDAQ시리즈' };

// 같은 시리즈 안에서 업종 지수가 아닌 것: 시장 전체·규모별·소속부·파생 지수
function isSectorIndex(name) {
  return !/^(코스피|코스닥)/.test(name) && name !== '제조';
}

async function getSectors() {
  const { date, list } = await publicDataClient.fetchIndexSnapshot();
  const pick = (series) =>
    list
      .filter((r) => r.series === series && isSectorIndex(r.name) && r.changeRate != null)
      .map((r) => ({ name: r.name, value: r.value, change: r.change, changeRate: r.changeRate, count: r.count }));
  return { date, KOSPI: pick(SERIES.KOSPI), KOSDAQ: pick(SERIES.KOSDAQ) };
}

// 업종 지수 최근 약 3개월 흐름
async function getSectorHistory(market, name) {
  const series = SERIES[market];
  if (!series) throw new AppError(400, 'market 은 KOSPI 또는 KOSDAQ 이어야 합니다.');
  const sectorName = String(name || '').trim();
  if (!sectorName || sectorName.length > 50 || !isSectorIndex(sectorName)) throw new AppError(400, '업종 이름이 올바르지 않습니다.');

  const rows = await publicDataClient.fetchIndexHistory(sectorName, 100, series);
  if (rows.length === 0) throw new AppError(404, '업종 지수를 찾을 수 없습니다.');
  return { market, name: sectorName, spark: rows.slice(-60).map((r) => ({ time: r.date, close: r.value })) };
}

module.exports = { getSectors, getSectorHistory };
