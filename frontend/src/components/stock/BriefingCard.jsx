import { useState } from "react";
import { Link } from "react-router-dom";
import { stockApi } from "../../api/stockApi";
import { errorMessage } from "../../api/http";
import { timeAgo } from "../../utils/format";

const SENTIMENT = {
  POSITIVE: { label: "긍정적", className: "sentiment-positive" },
  NEUTRAL: { label: "중립", className: "sentiment-neutral" },
  NEGATIVE: { label: "부정적", className: "sentiment-negative" },
  MIXED: { label: "엇갈림", className: "sentiment-mixed" },
};

// itemsById: 근거 항목(id)을 제목·링크로 보여주기 위한 피드 맵
function BriefingCard({ stockCode, briefing, onChange, itemsById }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const handleGenerate = async () => {
    setLoading(true);
    setError("");
    setNotice("");
    try {
      const response = await stockApi.createBriefing(stockCode);
      onChange(response.data.briefing);
      if (response.data.cached) setNotice("새로 들어온 소식이 없어 오늘 만든 브리핑을 그대로 보여드려요.");
    } catch (err) {
      setError(errorMessage(err, "브리핑 생성에 실패했습니다."));
    } finally {
      setLoading(false);
    }
  };

  const content = briefing?.content;
  const sentiment = content && SENTIMENT[content.sentiment];

  return (
    <section className="card briefing">
      <div className="card-head">
        <div>
          <span className="eyebrow">AI BRIEFING</span>
          <h2>최근 7일 브리핑</h2>
        </div>
        <button type="button" className="btn-primary" onClick={handleGenerate} disabled={loading}>
          {loading ? "AI가 정리하는 중..." : briefing ? "다시 정리하기" : "브리핑 만들기"}
        </button>
      </div>

      {error && <p className="form-error">{error}</p>}
      {notice && <p className="muted">{notice}</p>}

      {!content && !loading && (
        <p className="muted">수집된 공시와 뉴스 헤드라인을 AI가 읽고 핵심만 정리해 드려요.</p>
      )}

      {content && (
        <>
          <p className="briefing-headline">{content.headline}</p>

          <div className="briefing-sentiment">
            <span className={`sentiment ${sentiment?.className}`}>{sentiment?.label}</span>
            <span>{content.sentiment_reason}</span>
          </div>

          <ol className="briefing-points">
            {content.points.map((point, index) => (
              <li key={index}>
                {point.text}
                <SourceRefs ids={point.source_ids} itemsById={itemsById} />
              </li>
            ))}
          </ol>

          {content.disclosure_notes.length > 0 && (
            <div className="briefing-notes">
              <h3>공시 풀이</h3>
              <ul>
                {content.disclosure_notes.map((note) => {
                  const item = itemsById[note.source_id];
                  return (
                    <li key={note.source_id}>
                      {item ? (
                        <Link to={`/feed/${item.id}`}>{item.title}</Link>
                      ) : (
                        <strong>공시 #{note.source_id}</strong>
                      )}
                      <p>{note.explanation}</p>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          <p className="briefing-footer">
            {timeAgo(briefing.created_at)} · 자료 {briefing.item_count}건 · {briefing.model}
            <br />
            헤드라인 기반 AI 요약이며 투자 권유가 아닙니다. 원문을 꼭 확인하세요.
          </p>
        </>
      )}
    </section>
  );
}

function SourceRefs({ ids, itemsById }) {
  const found = ids.map((id) => itemsById[id]).filter(Boolean);
  if (found.length === 0) return null;

  return (
    <span className="source-refs">
      {found.map((item, index) => (
        <Link key={item.id} to={`/feed/${item.id}`} title={item.title}>
          [{index + 1}]
        </Link>
      ))}
    </span>
  );
}

export default BriefingCard;
