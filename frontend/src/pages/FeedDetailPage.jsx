import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { feedApi } from "../api/stockApi";
import { errorMessage } from "../api/http";
import { formatDateTime, timeAgo } from "../utils/format";
import QuoteBadge from "../components/stock/QuoteBadge";
import CommentSection from "../components/community/CommentSection";

// 공시 원문: 서버가 허용한 태그(표·문단)만 남겨 정리한 HTML 이라 그대로 넣는다
function DisclosureDocument({ id }) {
  const [doc, setDoc] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    feedApi
      .document(id)
      .then((response) => !cancelled && setDoc(response.data.document))
      .catch((err) => !cancelled && setError(errorMessage(err, "공시 원문을 불러오지 못했습니다.")));
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (error) return <p className="empty-box">{error}</p>;
  if (!doc) return <p className="doc-loading">공시 원문을 불러오는 중... (처음 열 때는 몇 초 걸릴 수 있어요)</p>;

  return (
    <>
      <div className="doc-body" dangerouslySetInnerHTML={{ __html: doc.html }} />
      {doc.truncated && <p className="doc-note">문서가 길어 앞부분만 표시했어요. 전체 내용은 DART에서 확인해 주세요.</p>}
    </>
  );
}

function FeedDetail({ id }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    feedApi
      .detail(id)
      .then((response) => !cancelled && setData(response.data))
      .catch((err) => !cancelled && setError(errorMessage(err, "소식을 불러오지 못했습니다.")));
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (error) {
    return (
      <div className="card">
        <p className="form-error">{error}</p>
        <Link to="/">← 대시보드로</Link>
      </div>
    );
  }
  if (!data) return <p className="muted center">불러오는 중...</p>;

  const { item, related, comments } = data;
  const isDisclosure = item.source_type === "DISCLOSURE";

  const handleAddComment = async (content) => {
    const response = await feedApi.addComment(id, content);
    setData((d) => ({ ...d, comments: response.data.comments }));
  };

  const handleDeleteComment = async (commentId) => {
    await feedApi.removeComment(commentId);
    setData((d) => ({ ...d, comments: d.comments.filter((c) => c.id !== commentId) }));
  };

  return (
    <div className="feed-detail">
      <Link to={`/stocks/${item.stock_code}`} className="link-back">
        ← {item.corp_name}
      </Link>

      <div className="feed-detail-grid">
        <div className="feed-detail-main">
          <article className="card">
            <div className="feed-detail-meta">
              <span className={`badge ${isDisclosure ? "badge-disclosure" : "badge-news"}`}>{isDisclosure ? "공시" : "뉴스"}</span>
              {item.publisher && <strong>{item.publisher}</strong>}
              <span>{formatDateTime(item.published_at, !isDisclosure)}</span>
            </div>
            <h1 className="post-title">{item.title}</h1>

            {isDisclosure ? (
              item.has_document ? (
                <DisclosureDocument id={id} />
              ) : (
                <p className="empty-box">DART API 키가 없어 원문을 표시할 수 없어요.</p>
              )
            ) : item.summary ? (
              <p className="news-summary">{item.summary}</p>
            ) : (
              <p className="empty-box">아직 요약문의 기능이 완료되지 않았습니다.</p>
            )}

            <div className="feed-detail-actions">
              <a href={item.url} target="_blank" rel="noreferrer" className={isDisclosure ? "btn-ghost" : "btn-primary"}>
                {isDisclosure ? "DART에서 보기 ↗" : "원문 기사 보기 ↗"}
              </a>
            </div>
            <p className="doc-note">
              {isDisclosure
                ? "출처: 금융감독원 전자공시시스템(DART). 투자 판단 전 반드시 원문을 확인하세요."
                : `기사의 저작권은 ${item.publisher || "해당 언론사"}에 있으며, 요약문은 네이버 검색 API가 제공한 내용입니다.`}
            </p>
          </article>

          <CommentSection
            comments={comments}
            onAdd={handleAddComment}
            onDelete={handleDeleteComment}
            placeholder={isDisclosure ? "이 공시에 대한 생각을 남겨 보세요" : "이 뉴스에 대한 생각을 남겨 보세요"}
          />
        </div>

        <aside className="feed-detail-side">
          <section className="card feed-stock-card">
            <Link to={`/stocks/${item.stock_code}`} className="feed-stock-name">
              <strong>{item.corp_name}</strong>
              <span>
                {item.stock_code} · {item.market}
              </span>
            </Link>
            <QuoteBadge stockCode={item.stock_code} />
            <Link to={`/stocks/${item.stock_code}`} className="btn-ghost btn-block">
              차트·종목 상세 보기
            </Link>
          </section>

          {related.length > 0 && (
            <section className="card">
              <h2>{item.corp_name}의 다른 소식</h2>
              <ul className="related-list">
                {related.map((r) => (
                  <li key={r.id}>
                    <Link to={`/feed/${r.id}`}>
                      <span className={`badge ${r.source_type === "DISCLOSURE" ? "badge-disclosure" : "badge-news"}`}>
                        {r.source_type === "DISCLOSURE" ? "공시" : "뉴스"}
                      </span>
                      <span className="related-title">{r.title}</span>
                    </Link>
                    <span className="related-time">{timeAgo(r.published_at)}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}

// 다른 소식으로 넘어갈 때 상태를 깨끗하게 초기화하려고 id 를 key 로 쓴다
function FeedDetailPage() {
  const { id } = useParams();
  return <FeedDetail key={id} id={id} />;
}

export default FeedDetailPage;
