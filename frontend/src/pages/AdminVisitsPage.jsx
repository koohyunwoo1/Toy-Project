import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { adminApi } from "../api/stockApi";
import { errorMessage } from "../api/http";
import { useAuthStore } from "../stores/authStore";
import { formatNumber } from "../utils/format";

const shortDate = (ymd) => `${Number(ymd.slice(5, 7))}/${Number(ymd.slice(8, 10))}`;

// 관리자 전용: 일별 방문자 수 (서버도 관리자만 응답하도록 막혀 있음)
function AdminVisitsPage() {
  const user = useAuthStore((state) => state.user);
  const [stats, setStats] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user?.isAdmin) return undefined;
    let cancelled = false;
    adminApi
      .visitStats()
      .then((response) => !cancelled && setStats(response.data))
      .catch((err) => !cancelled && setError(errorMessage(err, "통계를 불러오지 못했어요.")));
    return () => {
      cancelled = true;
    };
  }, [user?.isAdmin]);

  if (!user?.isAdmin) return <Navigate to="/" replace />;

  const max = Math.max(1, ...(stats?.daily || []).map((d) => d.visitors));
  const regions = stats?.regions || [];
  const regionMax = Math.max(1, ...regions.map((r) => r.visitors));

  return (
    <div className="admin-page">
      <div className="page-head">
        <div>
          <span className="eyebrow">ADMIN</span>
          <h1>방문 통계</h1>
          <p className="muted">하루에 같은 기기·브라우저는 1명으로 세요. 봇과 90일 지난 기록은 빠져요.</p>
        </div>
      </div>

      {error && <p className="form-error">{error}</p>}
      {!stats && !error && <p className="muted">불러오는 중...</p>}

      {stats && (
        <>
          <div className="admin-stats">
            {[
              { label: "오늘", value: stats.today },
              { label: "어제", value: stats.yesterday },
              { label: "최근 7일", value: stats.last7 },
              { label: "최근 30일", value: stats.last30 },
              { label: "회원 수", value: stats.users.total, sub: `오늘 가입 ${stats.users.today}` },
            ].map((item) => (
              <div className="card admin-stat" key={item.label}>
                <span className="muted">{item.label}</span>
                <strong>{formatNumber(item.value)}</strong>
                {item.sub && <small className="muted">{item.sub}</small>}
              </div>
            ))}
          </div>

          <section className="card">
            <div className="card-head">
              <h2>최근 30일 일별 방문자</h2>
            </div>
            <ol className="visit-bars" aria-label="최근 30일 일별 방문자 수">
              {stats.daily.map((d) => (
                <li key={d.date} title={`${d.date}: ${d.visitors}명`}>
                  <span className="visit-bar-value">{d.visitors > 0 ? d.visitors : ""}</span>
                  <span className="visit-bar" style={{ height: `${(d.visitors / max) * 100}%` }} />
                  <span className="visit-bar-date">{shortDate(d.date)}</span>
                </li>
              ))}
            </ol>
          </section>

          <section className="card">
            <div className="card-head">
              <h2>최근 30일 지역별 방문자</h2>
            </div>
            {regions.length === 0 ? (
              <p className="muted">아직 기록이 없어요.</p>
            ) : (
              <ul className="region-bars" aria-label="최근 30일 시/도별 방문자 수">
                {regions.map((r) => (
                  <li key={r.region}>
                    <span className="region-name">{r.region}</span>
                    <span className="region-track">
                      <span className="region-bar" style={{ width: `${(r.visitors / regionMax) * 100}%` }} />
                    </span>
                    <strong>{formatNumber(r.visitors)}</strong>
                  </li>
                ))}
              </ul>
            )}
            <p className="muted admin-note">
              접속 IP로 추정한 시/도예요. 휴대폰 데이터로 접속하면 실제 위치와 달리 서울·경기로 잡히는 경우가 많아요. IP 위치:{" "}
              <a href="https://db-ip.com" target="_blank" rel="noreferrer">DB-IP</a>
            </p>
          </section>
        </>
      )}
    </div>
  );
}

export default AdminVisitsPage;
