import { Link } from "react-router-dom";
import { timeAgo } from "../../utils/format";

const TABS = [
  { value: "", label: "전체" },
  { value: "DISCLOSURE", label: "공시" },
  // 뉴스는 NAVER API HUB 키를 받으면 다시 켠다: { value: "NEWS", label: "뉴스" },
];

export function FeedTabs({ value, onChange }) {
  return (
    <div className="tabs" role="tablist">
      {TABS.map((tab) => (
        <button
          key={tab.value}
          type="button"
          role="tab"
          aria-selected={value === tab.value}
          className={value === tab.value ? "active" : ""}
          onClick={() => onChange(tab.value)}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}

function FeedList({ items, loading, hasMore, onLoadMore, showStock = false, emptyText }) {
  if (!loading && items.length === 0) {
    return <p className="empty-box">{emptyText || "표시할 소식이 없습니다."}</p>;
  }

  return (
    <>
      <ul className="feed">
        {items.map((item) => (
          <li key={item.id} className="feed-item">
            <span className={`badge ${item.source_type === "DISCLOSURE" ? "badge-disclosure" : "badge-news"}`}>
              {item.source_type === "DISCLOSURE" ? "공시" : "뉴스"}
            </span>
            <div className="feed-body">
              <Link to={`/feed/${item.id}`} className="feed-title">
                {item.title}
              </Link>
              <div className="feed-meta">
                {showStock && (
                  <Link to={`/stocks/${item.stock_code}`} className="feed-stock">
                    {item.corp_name}
                  </Link>
                )}
                {item.publisher && <span>{item.publisher}</span>}
                <span>{timeAgo(item.published_at)}</span>
              </div>
            </div>
          </li>
        ))}
      </ul>

      {loading && <p className="muted center">불러오는 중...</p>}
      {!loading && hasMore && (
        <button type="button" className="btn-ghost btn-block" onClick={onLoadMore}>
          더 보기
        </button>
      )}
    </>
  );
}

export default FeedList;
