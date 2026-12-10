import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { communityApi } from "../../api/stockApi";
import PostList from "./PostList";

// 종목 상세 화면의 '종목 토론' 미리보기
function StockDiscussion({ stockCode, corpName }) {
  const [posts, setPosts] = useState(null);

  useEffect(() => {
    let cancelled = false;
    communityApi
      .list({ stock: stockCode, limit: 5 })
      .then((response) => !cancelled && setPosts(response.data.posts))
      .catch(() => !cancelled && setPosts([]));
    return () => {
      cancelled = true;
    };
  }, [stockCode]);

  return (
    <section className="card">
      <div className="card-head">
        <div>
          <span className="eyebrow">COMMUNITY</span>
          <h2>{corpName} 토론</h2>
        </div>
        <div className="stock-actions">
          <Link to={`/community?stock=${stockCode}`} className="btn-ghost">
            전체 보기
          </Link>
          <Link to={`/community/write?stock=${stockCode}`} className="btn-primary">
            글쓰기
          </Link>
        </div>
      </div>
      {posts === null ? (
        <p className="muted">불러오는 중...</p>
      ) : (
        <PostList posts={posts} showStock={false} compact emptyText="첫 번째 의견을 남겨 보세요." />
      )}
    </section>
  );
}

export default StockDiscussion;
