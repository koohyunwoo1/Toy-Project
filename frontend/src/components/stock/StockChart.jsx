import { useEffect, useRef, useState } from "react";
import { createChart, CandlestickSeries, HistogramSeries, LineSeries } from "lightweight-charts";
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
    ma: v("--muted"),
    text: v("--muted"),
    grid: v("--chart-grid"),
    border: v("--border"),
  };
}

const TIMEFRAMES = [
  { value: "min1", label: "1분" },
  { value: "min5", label: "5분" },
  { value: "min30", label: "30분" },
  { value: "day", label: "일" },
  { value: "week", label: "주" },
  { value: "month", label: "월" },
];

const isIntraday = (tf) => tf.startsWith("min");

const MA_LABEL = { day: "20일", week: "20주", month: "20개월" };

// 분봉 time 은 한국 시각을 UTC 로 넣은 초 단위 값 (백엔드 참고) → UTC 로 읽으면 한국 시각
function formatCandleTime(time) {
  if (typeof time !== "number") return time;
  const d = new Date(time * 1000);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getUTCMonth() + 1}/${d.getUTCDate()} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}

function movingAverage(candles, period) {
  const result = [];
  let sum = 0;
  candles.forEach((c, i) => {
    sum += c.close;
    if (i >= period) sum -= candles[i - period].close;
    if (i >= period - 1) result.push({ time: c.time, value: sum / period });
  });
  return result;
}

function StockChart({ stockCode }) {
  const containerRef = useRef(null);
  const [timeframe, setTimeframe] = useState("day");
  const [candles, setCandles] = useState([]);
  // 지금 그려진 캔들의 기간 (탭을 누른 직후엔 timeframe 만 바뀌고 candles 는 아직 이전 값이라 따로 둔다)
  const [loadedTf, setLoadedTf] = useState("day");
  const [hover, setHover] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const theme = useThemeStore((state) => state.theme);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    chartApi
      .candles(stockCode, timeframe)
      .then((response) => {
        if (cancelled) return;
        setCandles(response.data.candles);
        setLoadedTf(response.data.timeframe || timeframe);
      })
      .catch((err) => !cancelled && setError(errorMessage(err, "차트를 불러오지 못했습니다.")))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [stockCode, timeframe]);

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
      timeScale: { borderVisible: false, timeVisible: isIntraday(loadedTf), secondsVisible: false },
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

    const ma20 = chart.addSeries(LineSeries, {
      color: C.ma,
      lineWidth: 2,
      priceLineVisible: false,
      lastValueVisible: false,
      crosshairMarkerVisible: false,
    });
    ma20.setData(movingAverage(candles, 20));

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
    // 분봉은 며칠치라 한 화면에 다 넣으면 너무 촘촘해서 최근 120개만 먼저 보여준다 (드래그로 이전 구간)
    if (isIntraday(loadedTf) && candles.length > 120) {
      chart.timeScale().setVisibleLogicalRange({ from: candles.length - 120, to: candles.length });
    } else {
      chart.timeScale().fitContent();
    }

    const byTime = new Map(candles.map((c) => [c.time, c]));
    chart.subscribeCrosshairMove((param) => {
      setHover(param.time ? byTime.get(param.time) || null : null);
    });

    return () => chart.remove();
  }, [candles, loadedTf, theme]);

  const shown = hover || candles[candles.length - 1];

  return (
    <section className="card">
      <div className="card-head">
        <div>
          <span className="eyebrow">CHART</span>
          <h2>주가 차트</h2>
        </div>
        <div className="tabs" role="tablist" aria-label="차트 기간">
          {TIMEFRAMES.map((tf) => (
            <button
              key={tf.value}
              type="button"
              role="tab"
              aria-selected={timeframe === tf.value}
              className={timeframe === tf.value ? "active" : ""}
              onClick={() => setTimeframe(tf.value)}
            >
              {tf.label}
            </button>
          ))}
        </div>
      </div>

      {shown && (
        <div className="chart-legend" aria-live="polite">
          <span className="chart-legend-date">{formatCandleTime(shown.time)}</span>
          <span>시 {formatNumber(shown.open)}</span>
          <span>고 {formatNumber(shown.high)}</span>
          <span>저 {formatNumber(shown.low)}</span>
          <span>
            종 <strong>{formatNumber(shown.close)}</strong>
          </span>
          <span>거래량 {formatNumber(shown.volume)}</span>
          <span className="chart-legend-ma">
            <i /> {MA_LABEL[loadedTf] || "20봉"} 이동평균
          </span>
        </div>
      )}

      {error && <p className="form-error">{error}</p>}
      {loading && candles.length === 0 && <div className="chart-placeholder">차트 불러오는 중...</div>}
      <div ref={containerRef} className="chart-box" />
      <p className="chart-source">
        시세: 네이버 금융 · 장중에는 지연될 수 있어요
        {isIntraday(loadedTf) && " · 분봉은 최근 약 1주일치, 1분 체결가로 만든 근사치예요"}
      </p>
    </section>
  );
}

export default StockChart;
