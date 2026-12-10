import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { communityApi, stockApi } from "../api/stockApi";
import { errorMessage } from "../api/http";
import PostList from "../components/community/PostList";

const SCOPES = [
  { value: "", label: "전체" },
  { value: "watchlist", label: "내 관심종목" },
  { value: "free", label: "자유게시판" },
];
const PAGE_SIZE = 20;

function CommunityPage() {
  const [params, setParams] = useSearchParams();
  const stock = params.get("stock") || "";
  const scope = params.get("scope") || "";
  const sort = params.get("sort") || "latest";

  const [posts, setPosts] = useState([]);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [stockName, setStockName] = useState("");

  const setParam = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key === "scope") next.delete("stock");
    setParams(next);
  };

  const load = async (offset) => {
    setLoading(true);
    setError("");
    try {
      const response = await communityApi.list({ stock: stock || undefined, scope: scope || undefined, sort, limit: PAGE_SIZE, offset });
      const page = response.data.posts;
      setPosts((prev) => (offset === 0 ? page : [...prev, ...page]));
      setHasMore(page.length === PAGE_SIZE);
    } catch (err) {
      setError(errorMessage(err, "글을 불러오지 못했습니다."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stock, scope, sort]);

  useEffect(() => {
    if (!stock) return;
    stockApi
      .detail(stock)
      .then((response) => setStockName(response.data.stock.corp_name))
      .catch(() => setStockName(stock));
  }, [stock]);

  return (
    <div className="community">
      <div className="page-head">
        <div>
          <span className="eyebrow">COMMUNITY</span>
          <h1>{stock ? `${stockName || stock} 토론` : "커뮤니티"}</h1>
          <p className="muted">종목에 대한 생각을 나누는 공간이에요. 투자 판단의 책임은 본인에게 있어요.</p>
        </div>
        <Link to={`/community/write${stock ? `?stock=${stock}` : ""}`} className="btn-primary">
          글쓰기
        </Link>
      </div>

      <section className="card">
        <div className="community-filters">
          {stock ? (
            <button type="button" className="filter-chip active" onClick={() => setParam("stock", "")}>
              {stockName || stock} ✕
            </button>
          ) : (
            <div className="tabs" role="tablist">
              {SCOPES.map((s) => (
                <button
                  key={s.value}
                  type="button"
                  role="tab"
                  aria-selected={scope === s.value}
                  className={scope === s.value ? "active" : ""}
                  onClick={() => setParam("scope", s.value)}
                >
                  {s.label}
                </button>
              ))}
            </div>
          )}

          <select value={sort} onChange={(e) => setParam("sort", e.target.value === "latest" ? "" : e.target.value)} aria-label="정렬">
            <option value="latest">최신순</option>
            <option value="popular">인기순</option>
          </select>
        </div>

        {error && <p className="form-error">{error}</p>}
        {!loading || posts.length ? (
          <PostList posts={posts} showStock={!stock} emptyText={scope === "watchlist" ? "관심종목에 대한 글이 아직 없어요." : "아직 글이 없어요. 첫 글을 남겨 보세요!"} />
        ) : null}
        {loading && <p className="muted center">불러오는 중...</p>}
        {!loading && hasMore && (
          <button type="button" className="btn-ghost btn-block" onClick={() => load(posts.length)}>
            더 보기
          </button>
        )}
      </section>
    </div>
  );
}

export default CommunityPage;
