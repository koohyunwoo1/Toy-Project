import { useEffect, useRef, useState } from "react";
import { createChart, CandlestickSeries, HistogramSeries } from "lightweight-charts";
import { chartApi } from "../../api/stockApi";
import { errorMessage } from "../../api/http";
import { formatNumber } from "../../utils/format";
import { useThemeStore } from "../../stores/themeStore";

// 차트 라이브러리는 CSS 변수를 직접 못 읽어서, 그릴 때 global.css 의 현재 테마 값을 꺼내 쓴다
// 한국 시장 관례: 상승 빨강(--up), 하락 파랑(--down) — 테마별로 색약 검사 통과한 조합
function themeColors() {
  const css = getComputedStyle(document.documentElement);
  const v = (name) => css.getPropertyValue(name).trim();
  return {
    up: v("--up"),
    down: v("--down"),
    upVol: v("--up-vol"),
    downVol: v("--down-vol"),
    text: v("--muted"),
    grid: v("--chart-grid"),
    border: v("--border"),
  };
}

// 공공데이터(금융위원회) 일별 시세를 그대로 그린다
// (분봉은 공식·무료 출처가 없다. TradingView 위젯도 한국 종목은 지원하지 않아 뺐다)
// 공공누리 제4유형(변경 금지)이라 주·월봉으로 합치거나 이동평균 같은 가공 값은 만들지 않는다
const RANGES = [
  { value: "1m", label: "1개월" },
  { value: "3m", label: "3개월" },
  { value: "6m", label: "6개월" },
  { value: "1y", label: "1년" },
  { value: "3y", label: "3년" },
  { value: "all", label: "전체" },
];

function StockChart({ stockCode }) {
  const containerRef = useRef(null);
  const [range, setRange] = useState("1y");
  const [candles, setCandles] = useState([]);
  const [hover, setHover] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const theme = useThemeStore((state) => state.theme);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    chartApi
      .candles(stockCode, range)
      .then((response) => !cancelled && setCandles(response.data.candles))
      .catch((err) => !cancelled && setError(errorMessage(err, "차트를 불러오지 못했습니다.")))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [stockCode, range]);

  useEffect(() => {
    if (!containerRef.current || candles.length === 0) return undefined;

    const C = themeColors();
    const chart = createChart(containerRef.current, {
      autoSize: true,
      layout: {
        background: { color: "transparent" },
        textColor: C.text,
        fontFamily: "Pretendard Variable, Pretendard, sans-serif",
        panes: { separatorColor: C.border },
      },
      grid: { vertLines: { visible: false }, horzLines: { color: C.grid } },
      rightPriceScale: { borderVisible: false },
      timeScale: { borderVisible: false, timeVisible: false },
      crosshair: { mode: 0 },
      localization: { priceFormatter: (p) => formatNumber(p), locale: "ko-KR" },
    });

    const candleSeries = chart.addSeries(CandlestickSeries, {
      upColor: C.up,
      downColor: C.down,
      borderUpColor: C.up,
      borderDownColor: C.down,
      wickUpColor: C.up,
      wickDownColor: C.down,
    });
    candleSeries.setData(candles);

    // 거래량은 가격과 단위가 달라 별도 영역(pane)에 그린다 (축 두 개를 겹치지 않음)
    const volumeSeries = chart.addSeries(
      HistogramSeries,
      { priceFormat: { type: "volume" }, priceLineVisible: false, lastValueVisible: false },
      1
    );
    volumeSeries.setData(
      candles.map((c) => ({
        time: c.time,
        value: c.volume,
        color: c.close >= c.open ? C.upVol : C.downVol,
      }))
    );
    chart.panes()[1]?.setHeight(90);
    chart.timeScale().fitContent();

    const byTime = new Map(candles.map((c) => [c.time, c]));
    chart.subscribeCrosshairMove((param) => {
      setHover(param.time ? byTime.get(param.time) || null : null);
    });

    return () => chart.remove();
  }, [candles, theme]);

  const shown = hover || candles[candles.length - 1];

  return (
    <section className="card">
      <div className="card-head">
        <div>
          <span className="eyebrow">CHART</span>
          <h2>주가 차트</h2>
        </div>
        <div className="tabs" role="tablist" aria-label="차트 기간">
          {RANGES.map((r) => (
            <button
              key={r.value}
              type="button"
              role="tab"
              aria-selected={range === r.value}
              className={range === r.value ? "active" : ""}
              onClick={() => setRange(r.value)}
            >
              {r.label}
            </button>
          ))}
        </div>

      </div>

      {shown && (
        <div className="chart-legend" aria-live="polite">
          <span className="chart-legend-date">{shown.time}</span>
          <span>시 {formatNumber(shown.open)}</span>
          <span>고 {formatNumber(shown.high)}</span>
          <span>저 {formatNumber(shown.low)}</span>
          <span>
            종 <strong>{formatNumber(shown.close)}</strong>
          </span>
          <span>거래량 {formatNumber(shown.volume)}</span>
        </div>
      )}

      {error && <p className="form-error">{error}</p>}
      {loading && candles.length === 0 && <div className="chart-placeholder">차트 불러오는 중...</div>}
      <div ref={containerRef} className="chart-box" />
      <p className="chart-source">
        출처: 금융위원회 주식시세정보 (공공데이터포털) · 일봉, 하루 1번 갱신 (거래일 다음 날 오후 1시 이후)
      </p>
    </section>
  );
}

export default StockChart;
