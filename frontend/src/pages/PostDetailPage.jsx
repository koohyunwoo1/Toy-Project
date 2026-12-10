import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { communityApi } from "../api/stockApi";
import { errorMessage } from "../api/http";
import { timeAgo } from "../utils/format";
import CommentSection, { Avatar } from "../components/community/CommentSection";

function PostDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [post, setPost] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    communityApi
      .detail(id)
      .then((response) => !cancelled && setPost(response.data.post))
      .catch((err) => !cancelled && setError(errorMessage(err, "글을 불러오지 못했습니다.")));
    return () => {
      cancelled = true;
    };
  }, [id]);

  const handleLike = async () => {
    try {
      const { data } = await communityApi.like(id);
      setPost((p) => ({ ...p, liked: data.liked, like_count: data.likeCount }));
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const handleDelete = async () => {
    if (!window.confirm("이 글을 삭제할까요?")) return;
    try {
      await communityApi.remove(id);
      navigate(post.stock_code ? `/community?stock=${post.stock_code}` : "/community");
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const handleAddComment = async (content) => {
    const { data } = await communityApi.addComment(id, content);
    setPost((p) => ({ ...p, comments: data.comments, comment_count: data.comments.length }));
  };

  const handleDeleteComment = async (commentId) => {
    await communityApi.removeComment(commentId);
    setPost((p) => {
      const comments = p.comments.filter((c) => c.id !== commentId);
      return { ...p, comments, comment_count: comments.length };
    });
  };

  if (error && !post) {
    return (
      <div className="card">
        <p className="form-error">{error}</p>
        <Link to="/community">← 커뮤니티로</Link>
      </div>
    );
  }
  if (!post) return <p className="muted center">불러오는 중...</p>;

  return (
    <div className="post-detail">
      <Link to={post.stock_code ? `/community?stock=${post.stock_code}` : "/community"} className="link-back">
        ← {post.corp_name ? `${post.corp_name} 토론` : "커뮤니티"}
      </Link>

      <article className="card">
        {post.corp_name && (
          <Link to={`/stocks/${post.stock_code}`} className="post-stock">
            {post.corp_name}
          </Link>
        )}
        <h1 className="post-title">{post.title}</h1>
        <div className="post-author">
          <Avatar name={post.author_name} image={post.author_image} />
          <strong>{post.author_name}</strong>
          <span>{timeAgo(post.created_at)}</span>
          {post.updated_at !== post.created_at && <span>(수정됨)</span>}
          <span>조회 {post.view_count}</span>
        </div>

        <div className="post-content">{post.content}</div>

        <div className="post-actions">
          <button type="button" className={`like-button ${post.liked ? "liked" : ""}`} onClick={handleLike} aria-pressed={post.liked}>
            ♥ 좋아요 {post.like_count}
          </button>
          {post.is_mine && (
            <div className="stock-actions">
              <Link to={`/community/${post.id}/edit`} className="btn-ghost">
                수정
              </Link>
              <button type="button" className="btn-ghost danger" onClick={handleDelete}>
                삭제
              </button>
            </div>
          )}
        </div>
        {error && <p className="form-error">{error}</p>}
      </article>

      <CommentSection comments={post.comments} onAdd={handleAddComment} onDelete={handleDeleteComment} />
    </div>
  );
}

export default PostDetailPage;
