import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { publicApi } from "../api/stockApi";
import Sparkline from "../components/stock/Sparkline";
import KakaoButton from "../components/auth/KakaoButton";
import { changeInfo, formatDay, formatMarketValue, formatNumber, timeAgo } from "../utils/format";
import Brand from "../components/layout/Brand";
import ThemeToggle from "../components/layout/ThemeToggle";
import { BRAND_NAME } from "../utils/brand";

const FEATURES = [
  { icon: "📑", title: "DART 공시 자동 수집", text: "관심종목의 공시를 금융감독원 전자공시에서 바로 가져와요." },
  { icon: "📰", title: "뉴스 모아보기", text: "흩어진 종목 뉴스를 시간순으로 한 피드에 모아 드려요." },
  { icon: "📈", title: "일·주·월봉 차트", text: "캔들, 거래량, 이동평균선으로 흐름을 한눈에 확인해요." },
  { icon: "✨", title: "AI 브리핑", text: "최근 7일 공시와 뉴스를 AI가 읽고 핵심만 정리해요." },
  { icon: "🗓️", title: "경제 캘린더", text: "금통위·FOMC 금리 결정일과 관심종목 공시를 달력으로." },
  { icon: "💬", title: "종목 토론", text: "종목별 게시판에서 다른 투자자들과 의견을 나눠요." },
];

const CURRENT_YEAR = new Date().getFullYear();

const STEPS = [
  { title: "관심종목 등록", text: "'하이'만 쳐도 SK하이닉스가 나와요. 삼전, 하닉 같은 줄임말도 OK." },
  { title: "자동으로 모아보기", text: "공시와 뉴스가 1시간마다 자동으로 수집돼 내 피드에 쌓여요." },
  { title: "흐름 파악 & 토론", text: "차트와 AI 브리핑으로 상황을 파악하고 토론방에서 의견을 나눠요." },
];

function IndexCard({ index }) {
  const change = changeInfo(index.change, index.changeRate, 2);
  return (
    <div className="index-card">
      <div>
        <span className="index-name">{index.name}</span>
        <strong>{formatNumber(index.value, 2)}</strong>
        <span className={`change ${change.dir}`}>{change.text}</span>
      </div>
      <Sparkline
        points={index.spark}
        color={change.dir === "down" ? "var(--down)" : "var(--up)"}
        label={`${index.name} 최근 60거래일 흐름`}
      />
    </div>
  );
}

function LandingPage() {
  const [data, setData] = useState(null);

  useEffect(() => {
    publicApi
      .overview()
      .then((response) => setData(response.data))
      .catch(() => setData({ indices: [], topStocks: [], events: [], disclosures: [], posts: [] }));
  }, []);

  return (
    <div className="landing">
      <header className="lp-header">
        <Brand />
        <nav className="lp-nav">
          <a href="#market">시장</a>
          <a href="#features">기능</a>
          <a href="#community">커뮤니티</a>
        </nav>
        <div className="lp-header-actions">
          <ThemeToggle />
          <Link to="/login" className="btn-ghost">
            로그인
          </Link>
          <Link to="/signup" className="btn-primary">
            무료로 시작하기
          </Link>
        </div>
      </header>

      <section className="lp-hero">
        <div className="lp-hero-copy">
          <span className="lp-pill">
            <i /> 국내 주식 정보 플랫폼
          </span>
          <h1>
            관심종목 소식,
            <br />
            <span>한 곳에서 빠르게.</span>
          </h1>
          <p>
            공시, 뉴스, 차트, 경제 일정, 종목 토론까지.
            <br />
            여기저기 찾아다니지 말고 한 화면에서 확인하세요.
          </p>
          <div className="lp-hero-actions">
            <Link to="/signup" className="btn-primary btn-lg">
              무료로 시작하기 →
            </Link>
            <KakaoButton />
          </div>
          <ul className="lp-hero-points">
            <li>✓ 코스피·코스닥 2,700여 종목</li>
            <li>✓ DART 공시 연동</li>
            <li>✓ 회원가입 무료</li>
          </ul>
        </div>

        <div className="lp-market-card" id="market">
          <div className="lp-market-head">
            <strong>오늘의 시장</strong>
            <span className="muted">실시간 · 네이버 금융</span>
          </div>
          {!data && <p className="muted">시세 불러오는 중...</p>}
          {data?.indices.map((index) => (
            <IndexCard key={index.code} index={index} />
          ))}

          {data?.topStocks.length > 0 && (
            <>
              <div className="lp-market-subhead">코스피 시가총액 상위</div>
              <ul className="lp-top-stocks">
                {data.topStocks.map((stock, i) => {
                  const change = changeInfo(stock.change, stock.changeRate);
                  return (
                    <li key={stock.stockCode}>
                      <span className="rank">{i + 1}</span>
                      <span className="name">
                        {stock.name}
                        <small>{formatMarketValue(stock.marketValue)}</small>
                      </span>
                      <span className="price">{formatNumber(stock.price)}</span>
                      <span className={`change ${change.dir}`}>
                        {stock.changeRate > 0 ? "+" : ""}
                        {stock.changeRate.toFixed(2)}%
                      </span>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </div>
      </section>

      <section className="lp-section" id="features">
        <div className="lp-section-head">
          <span className="eyebrow">FEATURES</span>
          <h2>투자 정보, 이제 찾아다니지 마세요</h2>
          <p className="muted">관심종목만 등록하면 필요한 정보가 알아서 모여요.</p>
        </div>
        <div className="lp-features">
          {FEATURES.map((f) => (
            <article key={f.title} className="lp-feature">
              <span className="lp-feature-icon" aria-hidden="true">
                {f.icon}
              </span>
              <h3>{f.title}</h3>
              <p>{f.text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="lp-section lp-live">
        <div className="lp-section-head">
          <span className="eyebrow">LIVE</span>
          <h2>지금 이런 소식이 올라오고 있어요</h2>
        </div>
        <div className="lp-live-grid">
          <div className="card">
            <h3 className="lp-card-title">최근 공시</h3>
            {data?.disclosures.length ? (
              <ul className="lp-disclosures">
                {data.disclosures.map((d) => (
                  <li key={d.id}>
                    <span className="badge badge-disclosure">공시</span>
                    <div>
                      <Link to={`/feed/${d.id}`}>{d.title}</Link>
                      <span>
                        {d.corp_name} · {timeAgo(d.published_at)}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted">회원들이 관심종목을 등록하면 공시가 여기에 보여요.</p>
            )}
          </div>

          <div className="card">
            <h3 className="lp-card-title">다가오는 경제 일정</h3>
            {data?.events.length ? (
              <ul className="event-list">
                {data.events.map((e) => (
                  <li key={e.id}>
                    <span className={`event-dot ${e.category === "KR_RATE" ? "kr" : "us"}`} />
                    <div>
                      <strong>{e.title}</strong>
                      <span>{formatDay(e.day)}</span>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted">예정된 일정이 없어요.</p>
            )}
          </div>
        </div>
      </section>

      <section className="lp-section" id="community">
        <div className="lp-section-head">
          <span className="eyebrow">COMMUNITY</span>
          <h2>투자자들의 이야기</h2>
          <p className="muted">로그인하면 글을 읽고 의견을 남길 수 있어요.</p>
        </div>
        <div className="card lp-posts">
          {data?.posts.length ? (
            <ul>
              {data.posts.map((p) => (
                <li key={p.id}>
                  <Link to="/login">
                    {p.corp_name ? <span className="post-stock">{p.corp_name}</span> : <span className="post-stock free">자유</span>}
                    <strong>{p.title}</strong>
                    <span className="lp-post-meta">
                      {p.author_name} · ♥ {p.like_count} · 댓글 {p.comment_count} · {timeAgo(p.created_at)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">아직 글이 없어요. 첫 번째 글의 주인공이 되어 보세요!</p>
          )}
        </div>
      </section>

      <section className="lp-section">
        <div className="lp-section-head">
          <span className="eyebrow">HOW IT WORKS</span>
          <h2>3단계면 충분해요</h2>
        </div>
        <ol className="lp-steps">
          {STEPS.map((s, i) => (
            <li key={s.title}>
              <span className="lp-step-num">{i + 1}</span>
              <h3>{s.title}</h3>
              <p>{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="lp-cta">
        <h2>지금 관심종목을 등록해 보세요</h2>
        <p>가입은 무료이고, 카카오 계정으로 바로 시작할 수 있어요.</p>
        <div className="lp-hero-actions">
          <Link to="/signup" className="btn-primary btn-lg">
            무료로 시작하기 →
          </Link>
          <KakaoButton />
        </div>
      </section>

      <footer className="lp-footer">
        <div>
          <strong>{BRAND_NAME}</strong>
          <p>
            데이터 출처: 금융감독원 DART, KRX, 네이버 금융, 각 언론사.
            <br />
            제공되는 정보는 투자 참고용이며 투자 권유가 아닙니다. 투자 판단의 책임은 본인에게 있습니다.
          </p>
        </div>
        <span>© {CURRENT_YEAR} {BRAND_NAME}</span>
      </footer>
    </div>
  );
}

export default LandingPage;
