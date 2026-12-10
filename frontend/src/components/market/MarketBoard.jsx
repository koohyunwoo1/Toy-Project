import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { publicApi } from "../../api/stockApi";
import { formatAsOf, formatMarketValue, formatNumber } from "../../utils/format";
import IndexCard from "./IndexCard";

const REFRESH_MS = 60 * 1000; // 서버도 1분 캐시
const MARKETS = [
  { value: "ALL", label: "전체" },
  { value: "KOSPI", label: "코스피" },
  { value: "KOSDAQ", label: "코스닥" },
];

const TOP_N = 10;

// '전체'는 코스피·코스닥 각 상위 10개를 합쳐 다시 정렬 → 전체 상위 10개와 같다
function pickMovers(movers, direction, market) {
  if (market !== "ALL") return movers[direction][market];
  const merged = [...movers[direction].KOSPI, ...movers[direction].KOSDAQ];
  merged.sort((a, b) => (direction === "up" ? b.changeRate - a.changeRate : a.changeRate - b.changeRate));
  return merged.slice(0, TOP_N);
}

const STATUS = { OPEN: "장중", CLOSE: "장 마감" };

// 여러 시세 중 가장 늦은 기준 시각
function latest(values) {
  const times = values.filter(Boolean).map((v) => new Date(v).getTime());
  return times.length ? new Date(Math.max(...times)).toISOString() : null;
}

function limitTag(stock, dir) {
  if (!stock.limit) return null;
  return <span className={`limit-tag ${dir}`}>{dir === "up" ? "상한가" : "하한가"}</span>;
}

function MoverList({ title, stocks, dir }) {
  return (
    <div className="movers-col">
      <h3 className={`movers-title ${dir}`}>{title}</h3>
      {stocks.length === 0 ? (
        <p className="muted">데이터가 없어요.</p>
      ) : (
        <ol className="movers-list">
          {stocks.map((stock, i) => (
            <li key={stock.stockCode}>
              <span className="rank">{i + 1}</span>
              {/* 우선주처럼 종목 마스터에 없는 종목은 상세 페이지가 없어 링크하지 않는다 */}
              {stock.hasPage ? (
                <Link to={`/stocks/${stock.stockCode}`} className="name">
                  {stock.name}
                  {limitTag(stock, dir)}
                </Link>
              ) : (
                <span className="name" title="상세 페이지가 없는 종목이에요 (우선주 등)">
                  {stock.name}
                  {limitTag(stock, dir)}
                </span>
              )}
              <span className="price">{formatNumber(stock.price)}</span>
              <span className={`change ${dir}`}>
                {stock.changeRate > 0 ? "+" : ""}
                {stock.changeRate.toFixed(2)}%
              </span>
              <span className="value">{formatMarketValue(Math.round((stock.tradingValue || 0) / 100))}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

// 로그인 후 대시보드 상단: 지수 5종 + 급등·급락
function MarketBoard() {
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [market, setMarket] = useState("ALL");

  useEffect(() => {
    let cancelled = false;
    const load = () =>
      publicApi
        .market()
        .then((response) => {
          if (cancelled) return;
          setData(response.data);
          setFailed(false);
        })
        .catch(() => !cancelled && setFailed(true));

    load();
    // 화면을 띄워 둔 동안 갱신 (탭이 안 보일 땐 쉼)
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") load();
    }, REFRESH_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, []);

  if (!data) {
    return (
      <section className="card market-board">
        <p className="muted">{failed ? "시세를 불러오지 못했어요." : "시세 불러오는 중..."}</p>
      </section>
    );
  }

  // 지수는 코스피 기준 시각, 그와 다른 지수(선물 등)는 카드에 따로 표시
  const main = data.indices.find((index) => index.code === "KOSPI") || data.indices[0];
  const indexAsOf = formatAsOf(main?.tradedAt);
  const marketStatus = STATUS[main?.marketStatus] || "";
  const upList = pickMovers(data.movers, "up", market);
  const downList = pickMovers(data.movers, "down", market);
  const movers = [...upList, ...downList];
  const moversAsOf = formatAsOf(latest(movers.map((s) => s.tradedAt)));

  return (
    <section className="market-board">
      {indexAsOf && (
        <p className="market-asof">
          <strong>{indexAsOf}</strong> 기준{marketStatus && ` · ${marketStatus}`}
        </p>
      )}
      <div className="index-strip">
        {data.indices.map((index) => {
          const own = formatAsOf(index.tradedAt);
          return (
            <div className="card index-strip-item" key={index.code}>
              <IndexCard index={index} asOf={own && own !== indexAsOf ? own : null} />
            </div>
          );
        })}
      </div>

      <div className="card movers">
        <div className="card-head">
          <div>
            <span className="eyebrow">TODAY</span>
            <h2>급등 · 급락</h2>
            {moversAsOf && <p className="muted movers-asof">{moversAsOf} 기준</p>}
          </div>
          <div className="tabs" role="tablist" aria-label="시장 선택">
            {MARKETS.map((m) => (
              <button
                key={m.value}
                type="button"
                role="tab"
                aria-selected={market === m.value}
                className={market === m.value ? "active" : ""}
                onClick={() => setMarket(m.value)}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        <div className="movers-grid">
          <MoverList title="▲ 급등" stocks={upList} dir="up" />
          <MoverList title="▼ 급락" stocks={downList} dir="down" />
        </div>
        <p className="chart-source">
          시세: 네이버 금융 · 오른쪽 숫자는 오늘 거래대금 · 코스피200 선물은 정규장
          기준(야간선물 미제공)
        </p>
      </div>
    </section>
  );
}

export default MarketBoard;
