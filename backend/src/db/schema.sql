-- 여러 번 실행해도 안전하도록 IF NOT EXISTS로 작성 (npm run db:migrate)

-- 상장 종목 마스터 (KRX 상장법인목록 + DART 고유번호)
CREATE TABLE IF NOT EXISTS stocks (
  stock_code  VARCHAR(6)   PRIMARY KEY,
  corp_code   VARCHAR(8)   UNIQUE,          -- DART 고유번호 (공시 조회용)
  corp_name   VARCHAR(100) NOT NULL,
  market      VARCHAR(20),                  -- 유가증권 / 코스닥 / 코넥스
  updated_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_stocks_corp_name ON stocks (corp_name);

-- 사용자별 관심종목
CREATE TABLE IF NOT EXISTS watchlist_items (
  user_id     BIGINT      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  stock_code  VARCHAR(6)  NOT NULL REFERENCES stocks(stock_code),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, stock_code)
);

-- 수집한 공시·뉴스 (종목 단위로 저장, 사용자 간 공유)
CREATE TABLE IF NOT EXISTS feed_items (
  id            BIGSERIAL    PRIMARY KEY,
  stock_code    VARCHAR(6)   NOT NULL REFERENCES stocks(stock_code),
  source_type   VARCHAR(20)  NOT NULL CHECK (source_type IN ('DISCLOSURE', 'NEWS')),
  external_id   TEXT         NOT NULL,      -- 공시 접수번호 또는 뉴스 고유 ID
  title         TEXT         NOT NULL,
  url           TEXT         NOT NULL,
  publisher     VARCHAR(100),               -- 언론사 또는 공시 제출인
  published_at  TIMESTAMPTZ  NOT NULL,
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  UNIQUE (stock_code, source_type, external_id)
);
CREATE INDEX IF NOT EXISTS idx_feed_items_stock_published ON feed_items (stock_code, published_at DESC);

-- 경제 일정 (금통위, FOMC 등)
CREATE TABLE IF NOT EXISTS market_events (
  id           BIGSERIAL    PRIMARY KEY,
  event_date   DATE         NOT NULL,
  title        VARCHAR(200) NOT NULL,
  category     VARCHAR(20)  NOT NULL,        -- KR_RATE / US_RATE ...
  description  TEXT,
  source_url   TEXT,
  UNIQUE (event_date, title)
);
CREATE INDEX IF NOT EXISTS idx_market_events_date ON market_events (event_date);

-- ===== 검색 개선: 시가총액 순 정렬, 초성 검색, 별칭(삼전·하닉 등) =====
ALTER TABLE stocks ADD COLUMN IF NOT EXISTS market_value BIGINT;        -- 시가총액(억원)
ALTER TABLE stocks ADD COLUMN IF NOT EXISTS name_chosung VARCHAR(100);  -- 'ㅅㅅㅈㅈ'
-- 종목 종류: STOCK(보통주) / PREFERRED(우선주) / ETF / ETN — 공공데이터 시세 목록으로 구분한다
ALTER TABLE stocks ADD COLUMN IF NOT EXISTS security_type VARCHAR(10) NOT NULL DEFAULT 'STOCK';
ALTER TABLE stocks ADD COLUMN IF NOT EXISTS parent_code VARCHAR(6);    -- 우선주의 보통주 종목코드
CREATE INDEX IF NOT EXISTS idx_stocks_market_value ON stocks (market_value DESC NULLS LAST);

CREATE TABLE IF NOT EXISTS stock_aliases (
  alias       VARCHAR(50) NOT NULL,
  stock_code  VARCHAR(6)  NOT NULL REFERENCES stocks(stock_code) ON DELETE CASCADE,
  PRIMARY KEY (alias, stock_code)
);

-- ===== 소셜 로그인 (카카오 등) =====
-- 소셜 가입자는 비밀번호가 없고, 카카오는 이메일을 안 줄 수도 있다
ALTER TABLE users ALTER COLUMN password DROP NOT NULL;
ALTER TABLE users ALTER COLUMN email DROP NOT NULL;
ALTER TABLE users ADD COLUMN IF NOT EXISTS profile_image_url TEXT;

CREATE TABLE IF NOT EXISTS user_identities (
  provider          VARCHAR(20)  NOT NULL,   -- 'kakao'
  provider_user_id  VARCHAR(100) NOT NULL,
  user_id           BIGINT       NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at        TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  PRIMARY KEY (provider, provider_user_id)
);

-- ===== 커뮤니티 =====
CREATE TABLE IF NOT EXISTS posts (
  id             BIGSERIAL    PRIMARY KEY,
  user_id        BIGINT       NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  stock_code     VARCHAR(6)   REFERENCES stocks(stock_code),  -- NULL 이면 자유게시판
  title          VARCHAR(100) NOT NULL,
  content        TEXT         NOT NULL,
  like_count     INTEGER      NOT NULL DEFAULT 0,
  comment_count  INTEGER      NOT NULL DEFAULT 0,
  view_count     INTEGER      NOT NULL DEFAULT 0,
  created_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_posts_created ON posts (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_posts_stock_created ON posts (stock_code, created_at DESC);

CREATE TABLE IF NOT EXISTS comments (
  id          BIGSERIAL   PRIMARY KEY,
  post_id     BIGINT      NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  user_id     BIGINT      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  content     TEXT        NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_comments_post ON comments (post_id, created_at);

CREATE TABLE IF NOT EXISTS post_likes (
  post_id     BIGINT      NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  user_id     BIGINT      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (post_id, user_id)
);

-- 뉴스 요약 (네이버 검색 API 가 주는 2~3줄 요약. Google RSS 는 요약이 없어 NULL)
ALTER TABLE feed_items ADD COLUMN IF NOT EXISTS summary TEXT;

-- DART 공시 원문 캐시. 공시 원문은 바뀌지 않으므로 한 번 받아 정리한 HTML 을 저장해 DART 호출을 줄인다
CREATE TABLE IF NOT EXISTS disclosure_documents (
  rcept_no    VARCHAR(20) PRIMARY KEY,
  html        TEXT        NOT NULL,
  truncated   BOOLEAN     NOT NULL DEFAULT FALSE,
  fetched_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 공시·뉴스별 댓글
CREATE TABLE IF NOT EXISTS feed_comments (
  id            BIGSERIAL   PRIMARY KEY,
  feed_item_id  BIGINT      NOT NULL REFERENCES feed_items(id) ON DELETE CASCADE,
  user_id       BIGINT      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  content       TEXT        NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_feed_comments_item ON feed_comments (feed_item_id, created_at);

-- 일별 방문자 (관리자만 보는 통계). IP 는 저장하지 않고 '날짜 + IP + 브라우저 + 비밀값' 해시만 → 되돌릴 수 없음
-- 같은 날 같은 해시는 1번만 → 행 수 = 그날 방문자 수. 90일 지난 행은 자동 삭제
CREATE TABLE IF NOT EXISTS daily_visits (
  visit_date    DATE        NOT NULL,
  visitor_hash  CHAR(64)    NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (visit_date, visitor_hash)
);
-- 접속 지역(시/도). IP 는 저장하지 않고 이름만 (예: '경기', '해외'). 이 칸을 추가하기 전 기록은 NULL
ALTER TABLE daily_visits ADD COLUMN IF NOT EXISTS region VARCHAR(10);
