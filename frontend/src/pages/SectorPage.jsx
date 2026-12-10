import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { publicApi } from "../api/stockApi";
import { errorMessage } from "../api/http";
import { SECTOR_KINDS, formatRate, rateClass } from "../utils/sector";
import { formatAsOf, formatMarketValue, formatNumber } from "../utils/format";

// 업종·테마 상세: 소속 종목을 급등순으로
function SectorPage() {
  const { kind, no } = useParams();
  const [data, setData] = useState(null);
  const [stocks, setStocks] = useState([]);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const kindLabel = SECTOR_KINDS.find((k) => k.value === kind)?.label || "업종";

  const load = useCallback(
    async (pageNo) => {
      setLoading(true);
      setError("");
      try {
        const response = await publicApi.sector(kind, no, pageNo);
        setData(response.data);
        setStocks((prev) => (pageNo === 1 ? response.data.stocks : [...prev, ...response.data.stocks]));
        setPage(pageNo);
      } catch (err) {
        setError(errorMessage(err, "종목을 불러오지 못했어요."));
      } finally {
        setLoading(false);
      }
    },
    [kind, no]
  );

  useEffect(() => {
    load(1);
  }, [load]);

  const group = data?.group;
  const asOf = formatAsOf(stocks.find((s) => s.tradedAt)?.tradedAt);

  return (
    <div className="sector-page">
      <Link to="/market" className="link-back">
        ← 주가
      </Link>

      {error && !group && <p className="form-error">{error}</p>}
      {!group && !error && <p className="muted">불러오는 중...</p>}

      {group && (
        <>
          <div className="page-head">
            <div>
              <span className="eyebrow">{kindLabel}</span>
              <h1>
                {group.name} <span className={`change ${rateClass(group.changeRate)}`}>{formatRate(group.changeRate)}</span>
              </h1>
              <p className="muted">
                {group.totalCount}종목 · 상승 {group.riseCount} · 하락 {group.fallCount} · 보합 {group.steadyCount}
                {asOf && ` · ${asOf} 기준`}
              </p>
            </div>
          </div>

          {data.description && <p className="notice sector-desc">{data.description}</p>}

          <section className="card">
            <ol className="movers-list sector-stocks">
              {stocks.map((stock, i) => {
                const dir = rateClass(stock.changeRate);
                return (
                  <li key={stock.stockCode}>
                    <span className="rank">{i + 1}</span>
                    <span className="sector-stock-name">
                      {stock.hasPage ? (
                        <Link to={`/stocks/${stock.stockCode}`} className="name">
                          {stock.name}
                        </Link>
                      ) : (
                        <span className="name">{stock.name}</span>
                      )}
                      {stock.reason && <small title={stock.reason}>{stock.reason}</small>}
                    </span>
                    <span className="price">{formatNumber(stock.price)}</span>
                    <span className={`change ${dir}`}>{formatRate(stock.changeRate)}</span>
                    <span className="value">{formatMarketValue(Math.round((stock.tradingValue || 0) / 100))}</span>
                  </li>
                );
              })}
            </ol>

            {error && group && <p className="form-error">{error}</p>}
            {data.hasMore && (
              <button type="button" className="btn-ghost btn-block" onClick={() => load(page + 1)} disabled={loading}>
                {loading ? "불러오는 중..." : `더 보기 (${stocks.length}/${data.totalCount})`}
              </button>
            )}
            <p className="chart-source">시세: 네이버 금융 · 오른쪽 숫자는 오늘 거래대금 · 등락률 높은 순</p>
          </section>
        </>
      )}
    </div>
  );
}

export default SectorPage;
