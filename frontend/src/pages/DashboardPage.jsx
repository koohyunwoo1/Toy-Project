import { useCallback, useEffect, useState } from "react";
import { watchlistApi } from "../api/stockApi";
import StockSearch from "../components/stock/StockSearch";
import WatchlistPanel from "../components/stock/WatchlistPanel";
import FeedList, { FeedTabs } from "../components/stock/FeedList";
import UpcomingEvents from "../components/stock/UpcomingEvents";
import { useWatchlistStore } from "../stores/watchlistStore";
import { usePagedFeed } from "../hooks/usePagedFeed";

function DashboardPage() {
  const [type, setType] = useState("");
  const loadWatchlist = useWatchlistStore((state) => state.load);
  const watchCount = useWatchlistStore((state) => state.items.length);

  const fetchPage = useCallback((params) => watchlistApi.feed(params), []);
  const feed = usePagedFeed(fetchPage, type);

  useEffect(() => {
    loadWatchlist();
  }, [loadWatchlist]);

  // 종목을 추가하면 서버가 바로 수집을 시작하므로 잠시 뒤 피드를 다시 불러온다
  const handleAdded = () => {
    setTimeout(() => {
      feed.reload();
      loadWatchlist();
    }, 4000);
  };

  return (
    <div className="dashboard">
      <aside className="dashboard-side">
        <section className="card">
          <h2>관심종목</h2>
          <StockSearch onAdded={handleAdded} />
          <WatchlistPanel />
        </section>

        <UpcomingEvents />
      </aside>

      <section className="dashboard-main card">
        <div className="card-head">
          <div>
            <span className="eyebrow">MY FEED</span>
            <h2>관심종목 소식</h2>
          </div>
          <button type="button" className="btn-ghost" onClick={feed.reload}>
            새로고침
          </button>
        </div>

        <FeedTabs value={type} onChange={setType} />

        <FeedList
          items={feed.items}
          loading={feed.loading}
          hasMore={feed.hasMore}
          onLoadMore={feed.loadMore}
          showStock
          emptyText={
            watchCount === 0
              ? "관심종목을 추가하면 공시와 뉴스가 여기에 모여요."
              : "아직 수집된 소식이 없어요. 잠시 후 새로고침해 보세요."
          }
        />
      </section>
    </div>
  );
}

export default DashboardPage;
