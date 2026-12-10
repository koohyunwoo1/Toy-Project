import { useEffect, useState } from "react";
import { publicApi } from "../../api/stockApi";
import { changeInfo, formatNumber, formatTradeDate } from "../../utils/format";
import Sparkline from "../stock/Sparkline";

const MARKETS = [
  { value: "KOSPI", label: "코스피" },
  { value: "KOSDAQ", label: "코스닥" },
];
const ORDERS = [
  { value: "up", label: "상승순" },
  { value: "down", label: "하락순" },
];

const rateText = (rate) => `${rate > 0 ? "+" : ""}${rate.toFixed(2)}%`;
const dirOf = (rate) => (rate > 0 ? "up" : rate < 0 ? "down" : "flat");

// 펼친 업종의 지수 흐름 (누를 때만 불러옴)
function SectorDetail({ market, sector }) {
  const [spark, setSpark] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    publicApi
      .sectorHistory(market, sector.name)
      .then((response) => !cancelled && setSpark(response.data.spark))
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [market, sector.name]);

  const change = changeInfo(sector.change, sector.changeRate, 2);
  return (
    <div className="sector-detail">
      <div>
        <strong>{formatNumber(sector.value, 2)}</strong>
        <span className={`change ${change.dir}`}>{change.text}</span>
        <span className="muted">구성 종목 {formatNumber(sector.count)}개</span>
      </div>
      {failed && <span className="muted">흐름을 불러오지 못했어요.</span>}
      {!failed && !spark && <span className="muted">불러오는 중...</span>}
      {spark && (
        <Sparkline
          points={spark}
          width={240}
          height={56}
          color={dirOf(spark[spark.length - 1].close - spark[0].close) === "down" ? "var(--down)" : "var(--up)"}
          label={`${sector.name} 업종 지수 최근 60거래일 흐름`}
        />
      )}
    </div>
  );
}

// 주가 탭: 코스피·코스닥 업종 지수 등락률 (공공데이터, 최근 거래일 종가 기준)
function SectorBoard() {
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [market, setMarket] = useState("KOSPI");
  const [order, setOrder] = useState("up");
  const [openName, setOpenName] = useState(null);

  useEffect(() => {
    let cancelled = false;
    publicApi
      .sectors()
      .then((response) => !cancelled && setData(response.data))
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, []);

  const sectors = [...(data?.[market] || [])].sort((a, b) =>
    order === "up" ? b.changeRate - a.changeRate : a.changeRate - b.changeRate
  );
  // 막대 길이 기준: 이 시장에서 가장 크게 움직인 업종
  const maxAbs = Math.max(0.01, ...sectors.map((s) => Math.abs(s.changeRate)));
  const rising = sectors.filter((s) => s.changeRate > 0).length;

  const changeMarket = (value) => {
    setMarket(value);
    setOpenName(null);
  };

  return (
    <section className="card sectors">
      <div className="card-head">
        <div>
          <span className="eyebrow">SECTOR</span>
          <h2>업종별 등락</h2>
          {data && (
            <p className="muted sectors-sub">
              {formatTradeDate(data.date)} 종가 기준 · {sectors.length}개 업종 중 {rising}개 상승
            </p>
          )}
        </div>
        <div className="sectors-controls">
          <div className="tabs" role="tablist" aria-label="시장 선택">
            {MARKETS.map((m) => (
              <button
                key={m.value}
                type="button"
                role="tab"
                aria-selected={market === m.value}
                className={market === m.value ? "active" : ""}
                onClick={() => changeMarket(m.value)}
              >
                {m.label}
              </button>
            ))}
          </div>
          <div className="tabs" role="tablist" aria-label="정렬">
            {ORDERS.map((o) => (
              <button
                key={o.value}
                type="button"
                role="tab"
                aria-selected={order === o.value}
                className={order === o.value ? "active" : ""}
                onClick={() => setOrder(o.value)}
              >
                {o.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {!data && <p className="muted">{failed ? "업종 지수를 불러오지 못했어요." : "불러오는 중..."}</p>}

      {data && (
        <ol className="sector-list">
          {sectors.map((sector, i) => {
            const dir = dirOf(sector.changeRate);
            const open = openName === sector.name;
            return (
              <li key={sector.name}>
                <button
                  type="button"
                  className="sector-row"
                  aria-expanded={open}
                  onClick={() => setOpenName(open ? null : sector.name)}
                >
                  <span className="rank">{i + 1}</span>
                  <span className="sector-name">{sector.name}</span>
                  <span className="sector-bar" aria-hidden="true">
                    <i className={dir} style={{ width: `${(Math.abs(sector.changeRate) / maxAbs) * 100}%` }} />
                  </span>
                  <span className={`change ${dir}`}>{rateText(sector.changeRate)}</span>
                </button>
                {open && <SectorDetail market={market} sector={sector} />}
              </li>
            );
          })}
        </ol>
      )}

      <p className="chart-source">
        출처: 금융위원회 지수시세정보 (공공데이터포털) · 한국거래소 업종 지수의 등락률 그대로 · 업종을 누르면 최근 60거래일 흐름
      </p>
    </section>
  );
}

export default SectorBoard;
