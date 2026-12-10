import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { stockApi } from "../api/stockApi";
import { errorMessage } from "../api/http";
import StockChart from "../components/stock/StockChart";
import QuoteBadge from "../components/stock/QuoteBadge";
import StockDiscussion from "../components/community/StockDiscussion";
import FeedList, { FeedTabs } from "../components/stock/FeedList";
import { useWatchlistStore } from "../stores/watchlistStore";
import { usePagedFeed } from "../hooks/usePagedFeed";
import { securityLabel } from "../utils/format";

function StockDetailPage() {
  const { code } = useParams();
  const [stock, setStock] = useState(null);
  const [error, setError] = useState("");
  const [type, setType] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [refreshNote, setRefreshNote] = useState("");

  const watchItems = useWatchlistStore((state) => state.items);
  const loadWatchlist = useWatchlistStore((state) => state.load);
  const addWatch = useWatchlistStore((state) => state.add);
  const removeWatch = useWatchlistStore((state) => state.remove);
  const isWatched = watchItems.some((item) => item.stock_code === code);

  const fetchPage = useCallback((params) => stockApi.feed(code, params), [code]);
  const feed = usePagedFeed(fetchPage, type, 10);

  useEffect(() => {
    setError("");
    setStock(null);
    stockApi
      .detail(code)
      .then((response) => setStock(response.data.stock))
      .catch((err) => setError(errorMessage(err, "종목 정보를 불러오지 못했습니다.")));
    loadWatchlist();
  }, [code, loadWatchlist]);

  const handleRefresh = async () => {
    setRefreshing(true);
    setRefreshNote("");
    try {
      const { data } = await stockApi.refresh(code);
      const { news, disclosures } = data.result;
      const parts = [];
      if (!news.skipped) parts.push(news.error ? `뉴스 실패: ${news.error}` : `뉴스 ${news.inserted}건 추가`);
      if (disclosures.skipped) parts.push(`공시 건너뜀: ${disclosures.skipped}`);
      else parts.push(disclosures.error ? `공시 실패: ${disclosures.error}` : `공시 ${disclosures.inserted}건 추가`);
      setRefreshNote(parts.join(" · "));
      feed.reload();
    } catch (err) {
      setRefreshNote(errorMessage(err, "새로고침에 실패했습니다."));
    } finally {
      setRefreshing(false);
    }
  };

  const toggleWatch = async () => {
    try {
      if (isWatched) await removeWatch(code);
      else await addWatch(code);
    } catch (err) {
      setRefreshNote(errorMessage(err, "관심종목 변경에 실패했습니다."));
    }
  };

  if (error) {
    return (
      <div className="card">
        <p className="form-error">{error}</p>
        <Link to="/">← 대시보드로</Link>
      </div>
    );
  }

  if (!stock) return <p className="muted center">불러오는 중...</p>;

  return (
    <div className="stock-detail">
      <div className="stock-head">
        <div>
          <Link to="/" className="link-back">
            ← 대시보드
          </Link>
          <h1>
            {stock.corp_name}
            <span>
              {stock.stock_code} · {stock.market}
              {securityLabel(stock.security_type) && ` · ${securityLabel(stock.security_type)}`}
            </span>
          </h1>
          <QuoteBadge stockCode={stock.stock_code} />
        </div>

        <div className="stock-actions">
          <button type="button" className={isWatched ? "btn-ghost" : "btn-primary"} onClick={toggleWatch}>
            {isWatched ? "★ 관심종목 해제" : "☆ 관심종목 추가"}
          </button>
          <button type="button" className="btn-ghost" onClick={handleRefresh} disabled={refreshing}>
            {refreshing ? "업데이트 중..." : "최신 업데이트"}
          </button>
        </div>
      </div>

      {refreshNote && <p className="muted">{refreshNote}</p>}
      {stock.security_type === "PREFERRED" && (
        <p className="notice">
          우선주라 공시는 보통주{" "}
          {stock.parent_code ? <Link to={`/stocks/${stock.parent_code}`}>{stock.parent_name || stock.parent_code}</Link> : ""} 기준으로
          모아 보여드려요.
        </p>
      )}
      {(stock.security_type === "ETF" || stock.security_type === "ETN") && (
        <p className="notice">
          {stock.security_type === "ETF" ? "ETF는" : "ETN은"} DART 공시 대상이 아니라 공시는 나오지 않아요. 차트·시세·토론은 그대로 볼 수 있어요.
        </p>
      )}
      {stock.security_type === "STOCK" && !stock.has_dart && (
        <p className="notice">
          DART 고유번호가 연결되지 않아 공시는 수집되지 않아요. backend/.env 에 DART_API_KEY 를 넣고{" "}
          <code>npm run sync:stocks</code> 를 실행해 주세요.
        </p>
      )}

      <StockChart stockCode={stock.stock_code} />

      <StockDiscussion stockCode={stock.stock_code} corpName={stock.corp_name} />

      <section className="card">
        <div className="card-head">
          <h2>공시</h2>
        </div>
        <FeedTabs value={type} onChange={setType} />
        <FeedList
          items={feed.items}
          loading={feed.loading}
          hasMore={feed.hasMore}
          onLoadMore={feed.loadMore}
          emptyText="업데이트된 소식이 없어요. '최신 업데이트'를 눌러 보세요."
        />
      </section>

    </div>
  );
}

export default StockDetailPage;
