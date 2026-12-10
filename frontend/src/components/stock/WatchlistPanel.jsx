import { Link } from "react-router-dom";
import { useWatchlistStore } from "../../stores/watchlistStore";
import { timeAgo } from "../../utils/format";

function WatchlistPanel() {
  const items = useWatchlistStore((state) => state.items);
  const loaded = useWatchlistStore((state) => state.loaded);
  const remove = useWatchlistStore((state) => state.remove);

  if (!loaded) return <p className="muted">불러오는 중...</p>;

  if (items.length === 0) {
    return <p className="muted">아직 관심종목이 없어요. 위에서 종목을 검색해 추가해 보세요.</p>;
  }

  return (
    <ul className="watchlist">
      {items.map((item) => (
        <li key={item.stock_code}>
          <Link to={`/stocks/${item.stock_code}`} className="watchlist-link">
            <strong>{item.corp_name}</strong>
            <span>
              {item.stock_code} · {item.last_item_at ? `최근 소식 ${timeAgo(item.last_item_at)}` : "수집 대기 중"}
            </span>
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
      ))}
    </ul>
  );
}

export default WatchlistPanel;
