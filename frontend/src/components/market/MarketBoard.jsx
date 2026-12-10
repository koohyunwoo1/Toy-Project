import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { publicApi } from "../../api/stockApi";
import { formatMarketValue, formatNumber, formatTradeDate } from "../../utils/format";
import IndexCard from "./IndexCard";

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
                </Link>
              ) : (
                <span className="name" title="상세 페이지가 없는 종목이에요">
                  {stock.name}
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

// 주가 탭: 지수 4종 + 등락률 상위·하위 (최근 거래일 종가 기준, 공공데이터)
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

    load(); // 하루 1번 바뀌는 데이터라 자동 갱신은 하지 않는다
    return () => {
      cancelled = true;
    };
  }, []);

  if (!data) {
    return (
      <section className="card market-board">
        <p className="muted">{failed ? "시세를 불러오지 못했어요." : "시세 불러오는 중..."}</p>
      </section>
    );
  }

  const asOf = formatTradeDate(data.date);
  const upList = pickMovers(data.movers, "up", market);
  const downList = pickMovers(data.movers, "down", market);

  return (
    <section className="market-board">
      {asOf && (
        <p className="market-asof">
          <strong>{asOf}</strong> 종가 기준 · 실시간 시세가 아니에요
        </p>
      )}
      <div className="index-strip">
        {data.indices.map((index) => (
          <div className="card index-strip-item" key={index.code}>
            <IndexCard index={index} asOf={index.date !== data.date ? formatTradeDate(index.date) : null} />
          </div>
        ))}
      </div>

      <div className="card movers">
        <div className="card-head">
          <div>
            <span className="eyebrow">RANKING</span>
            <h2>등락률 상위 · 하위</h2>
            {asOf && <p className="muted movers-asof">{asOf} 종가 기준</p>}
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
          <MoverList title="▲ 상승률 상위" stocks={upList} dir="up" />
          <MoverList title="▼ 하락률 상위" stocks={downList} dir="down" />
        </div>
        <p className="chart-source">
          출처: 금융위원회 주식·지수시세정보 (공공데이터포털) · 보통주·우선주 대상 · 오른쪽 숫자는 그날 거래대금
        </p>
      </div>
    </section>
  );
}

export default MarketBoard;
