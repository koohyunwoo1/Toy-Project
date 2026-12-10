import { useEffect } from "react";
import { Link } from "react-router-dom";
import { useWatchlistStore } from "../../stores/watchlistStore";
import { formatNumber, securityLabel, timeAgo } from "../../utils/format";

const REFRESH_MS = 30 * 60 * 1000; // 시세는 하루 1번 바뀌는 종가라 자주 볼 필요 없음 (새 소식 확인용)

// 오늘 등락률: 상승 빨강 ▲ / 하락 파랑 ▼ (색과 화살표로 같이 구분)
function rateText(rate) {
  if (rate > 0) return `▲ ${rate.toFixed(2)}%`;
  if (rate < 0) return `▼ ${Math.abs(rate).toFixed(2)}%`;
  return "0.00%";
}

function WatchlistPanel() {
  const items = useWatchlistStore((state) => state.items);
  const loaded = useWatchlistStore((state) => state.loaded);
  const load = useWatchlistStore((state) => state.load);
  const remove = useWatchlistStore((state) => state.remove);

  // 화면을 띄워 둔 동안 시세가 갱신되도록 주기적으로 다시 불러온다 (탭이 안 보일 땐 쉼)
  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") load().catch(() => {});
    }, REFRESH_MS);
    return () => clearInterval(timer);
  }, [load]);

  if (!loaded) return <p className="muted">불러오는 중...</p>;

  if (items.length === 0) {
    return <p className="muted">아직 관심종목이 없어요. 위에서 종목을 검색해 추가해 보세요.</p>;
  }

  return (
    <ul className="watchlist">
      {items.map((item) => {
        const q = item.quote;
        const dir = !q ? "" : q.changeRate > 0 ? "up" : q.changeRate < 0 ? "down" : "flat";
        return (
          <li key={item.stock_code}>
            <Link to={`/stocks/${item.stock_code}`} className="watchlist-link">
              <span className="watchlist-name">
                <strong>{item.corp_name}</strong>
                <span>
                  {item.stock_code}
                  {securityLabel(item.security_type) && ` · ${securityLabel(item.security_type)}`} ·{" "}
                  {item.last_item_at ? `최근 소식 ${timeAgo(item.last_item_at)}` : "수집 대기 중"}
                </span>
              </span>
              {q && (
                <span className="watchlist-quote">
                  <span className="watchlist-price">{formatNumber(q.price)}</span>
                  <span className={`change ${dir}`}>{rateText(q.changeRate)}</span>
                </span>
              )}
            </Link>
            <button
              type="button"
              className="watchlist-remove"
              onClick={() => remove(item.stock_code)}
              aria-label={`${item.corp_name} 관심종목에서 삭제`}
            >
              ×
            </button>
          </li>
        );
      })}
    </ul>
  );
}

export default WatchlistPanel;
