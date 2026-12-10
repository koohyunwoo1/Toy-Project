import { Link } from "react-router-dom";
import { timeAgo } from "../../utils/format";

function PostList({ posts, showStock = true, compact = false, emptyText = "아직 글이 없어요." }) {
  if (posts.length === 0) return <p className="empty-box">{emptyText}</p>;

  return (
    <ul className={`post-list ${compact ? "compact" : ""}`}>
      {posts.map((post) => (
        <li key={post.id}>
          <Link to={`/community/${post.id}`} className="post-row">
            <div className="post-row-main">
              <div className="post-row-title">
                {showStock && post.corp_name && <span className="post-stock">{post.corp_name}</span>}
                {showStock && !post.corp_name && <span className="post-stock free">자유</span>}
                <strong>{post.title}</strong>
                {post.comment_count > 0 && <span className="post-comments">[{post.comment_count}]</span>}
              </div>
              {!compact && post.preview && <p className="post-preview">{post.preview}</p>}
              <div className="post-meta">
                <span>{post.author_name}</span>
                <span>{timeAgo(post.created_at)}</span>
                {!compact && <span>조회 {post.view_count}</span>}
              </div>
            </div>
            <div className="post-like" aria-label={`좋아요 ${post.like_count}개`}>
              ♥ {post.like_count}
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default PostList;
