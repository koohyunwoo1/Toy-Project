import { useState } from "react";
import { errorMessage } from "../../api/http";
import { useAuthStore } from "../../stores/authStore";
import { timeAgo } from "../../utils/format";

export function Avatar({ name, image }) {
  if (image) return <img className="avatar-sm" src={image} alt="" />;
  return <span className="avatar-sm">{(name || "?").charAt(0).toUpperCase()}</span>;
}

// 게시글·공시·뉴스에서 같이 쓰는 댓글 목록 + 입력창
// onAdd(content): 새 댓글 목록을 돌려주는 Promise / onDelete(id): Promise
function CommentSection({ comments, onAdd, onDelete, placeholder = "댓글을 남겨 보세요" }) {
  const user = useAuthStore((state) => state.user);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!text.trim()) return;
    setSending(true);
    setError("");
    try {
      await onAdd(text);
      setText("");
    } catch (err) {
      setError(errorMessage(err, "댓글 등록에 실패했습니다."));
    } finally {
      setSending(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("댓글을 삭제할까요?")) return;
    setError("");
    try {
      await onDelete(id);
    } catch (err) {
      setError(errorMessage(err, "댓글 삭제에 실패했습니다."));
    }
  };

  return (
    <section className="card">
      <h2>댓글 {comments.length}</h2>

      {comments.length > 0 && (
        <ul className="comment-list">
          {comments.map((c) => (
            <li key={c.id}>
              <Avatar name={c.author_name} image={c.author_image} />
              <div className="comment-body">
                <div className="comment-meta">
                  <strong>{c.author_name}</strong>
                  <span>{timeAgo(c.created_at)}</span>
                  {String(c.user_id) === String(user?.id) && (
                    <button type="button" className="link-button" onClick={() => handleDelete(c.id)}>
                      삭제
                    </button>
                  )}
                </div>
                <p>{c.content}</p>
              </div>
            </li>
          ))}
        </ul>
      )}

      <form className="comment-form" onSubmit={handleSubmit}>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={placeholder}
          maxLength={1000}
          rows={3}
          aria-label="댓글 입력"
        />
        {error && <p className="form-error">{error}</p>}
        <button type="submit" className="btn-primary" disabled={sending || !text.trim()}>
          {sending ? "등록 중..." : "댓글 등록"}
        </button>
      </form>
    </section>
  );
}

export default CommentSection;
