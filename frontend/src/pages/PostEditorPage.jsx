import { useEffect, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { communityApi, stockApi } from "../api/stockApi";
import { errorMessage } from "../api/http";

// 글쓰기 / 수정 공용
function PostEditorPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const [params] = useSearchParams();
  const navigate = useNavigate();

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [stock, setStock] = useState(null); // { stock_code, corp_name }
  const [stockQuery, setStockQuery] = useState("");
  const [stockResults, setStockResults] = useState([]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  // 수정: 기존 글 불러오기 / 새 글: ?stock= 으로 종목 미리 선택
  useEffect(() => {
    if (isEdit) {
      communityApi
        .detail(id)
        .then(({ data }) => {
          if (!data.post.is_mine) {
            navigate(`/community/${id}`, { replace: true });
            return;
          }
          setTitle(data.post.title);
          setContent(data.post.content);
          if (data.post.stock_code) setStock({ stock_code: data.post.stock_code, corp_name: data.post.corp_name });
        })
        .catch((err) => setError(errorMessage(err, "글을 불러오지 못했습니다.")));
    } else if (params.get("stock")) {
      stockApi
        .detail(params.get("stock"))
        .then(({ data }) => setStock(data.stock))
        .catch(() => {});
    }
  }, [id, isEdit, params, navigate]);

  useEffect(() => {
    const q = stockQuery.trim();
    if (!q) return undefined;
    const timer = setTimeout(() => {
      stockApi
        .search(q)
        .then(({ data }) => setStockResults(data.stocks.slice(0, 6)))
        .catch(() => setStockResults([]));
    }, 200);
    return () => clearTimeout(timer);
  }, [stockQuery]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    const body = { title, content, stockCode: stock?.stock_code || null };
    try {
      if (isEdit) {
        await communityApi.update(id, body);
        navigate(`/community/${id}`);
      } else {
        const { data } = await communityApi.create(body);
        navigate(`/community/${data.id}`);
      }
    } catch (err) {
      setError(errorMessage(err, "저장에 실패했습니다."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="post-editor">
      <h1>{isEdit ? "글 수정" : "글쓰기"}</h1>

      <form className="card editor-form" onSubmit={handleSubmit}>
        <label>
          종목 <span className="muted">(선택하지 않으면 자유게시판)</span>
        </label>
        {stock ? (
          <div>
            <button type="button" className="filter-chip active" onClick={() => setStock(null)}>
              {stock.corp_name} ✕
            </button>
          </div>
        ) : (
          <div className="stock-search">
            <input
              type="search"
              value={stockQuery}
              onChange={(e) => {
                setStockQuery(e.target.value);
                if (!e.target.value.trim()) setStockResults([]);
              }}
              placeholder="종목 검색"
              aria-label="종목 검색"
            />
            {stockQuery.trim() && stockResults.length > 0 && (
              <ul className="stock-search-results">
                {stockResults.map((s) => (
                  <li key={s.stock_code}>
                    <div>
                      <strong>{s.corp_name}</strong>
                      <span>{s.stock_code}</span>
                    </div>
                    <button
                      type="button"
                      className="btn-small"
                      onClick={() => {
                        setStock(s);
                        setStockQuery("");
                        setStockResults([]);
                      }}
                    >
                      선택
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <label htmlFor="post-title">제목</label>
        <input id="post-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={100} required />

        <label htmlFor="post-content">내용</label>
        <textarea id="post-content" value={content} onChange={(e) => setContent(e.target.value)} maxLength={5000} rows={12} required />
        <span className="char-count">{content.length} / 5000</span>

        {error && <p className="form-error">{error}</p>}

        <div className="editor-actions">
          <button type="button" className="btn-ghost" onClick={() => navigate(-1)}>
            취소
          </button>
          <button type="submit" className="btn-primary" disabled={saving}>
            {saving ? "저장 중..." : isEdit ? "수정하기" : "등록하기"}
          </button>
        </div>
      </form>
    </div>
  );
}

export default PostEditorPage;
