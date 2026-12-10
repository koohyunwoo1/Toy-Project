import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuthStore } from "../../stores/authStore";

// 프로필 버튼 → 닉네임 + 로그아웃 메뉴
function UserMenu() {
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const boxRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const close = (event) => {
      if (event.type === "keydown" ? event.key === "Escape" : !boxRef.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  const handleLogout = async () => {
    setOpen(false);
    await logout();
    navigate("/login");
  };

  return (
    <div className="user-menu" ref={boxRef}>
      <button type="button" className="user-menu-button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-haspopup="menu">
        {user.profile_image_url ? (
          <img className="app-avatar" src={user.profile_image_url} alt="" />
        ) : (
          <span className="app-avatar">{user.username.charAt(0).toUpperCase()}</span>
        )}
        <span className="app-username">{user.username}</span>
      </button>

      {open && (
        <div className="user-menu-panel" role="menu">
          <div className="user-menu-name">
            <strong>{user.username}</strong>
            {user.email && <span>{user.email}</span>}
          </div>
          <button type="button" role="menuitem" onClick={handleLogout}>
            로그아웃
          </button>
        </div>
      )}
    </div>
  );
}

export default UserMenu;
