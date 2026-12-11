# 주목 (Jumok)

> **관심종목 소식을 한곳에서**
> 국내 주식 관심종목의 공시, 종가·일봉 차트, 시장 요약, 경제 일정, 커뮤니티를 한 화면에 모아 보여주는 웹 서비스

🔗 **서비스:** https://jumok.duckdns.org

- **주목(注目)**: "주(株)를 눈여겨본다"는 뜻이에요.
- 여러 사이트(DART, 시세 사이트, 커뮤니티)를 돌아다니지 않고, 내 관심종목 소식만 모아 보는 것을 목표로 만들었어요.
- **공식 API와 공공데이터만 사용해요.** 크롤링 같은 비공식 수집은 하지 않아요.
- **운영 비용은 월 0원이에요.** 모든 외부 서비스를 무료 범위 안에서 쓰고, 비상업적으로 운영해요.

---

## 목차

1. [주요 기능](#1-주요-기능)
2. [기술 스택](#2-기술-스택)
3. [인프라 구조](#3-인프라-구조)
4. [요청이 처리되는 흐름](#4-요청이-처리되는-흐름)
5. [배포 흐름 (CI/CD)](#5-배포-흐름-cicd)
6. [데이터 출처](#6-데이터-출처)
7. [프로젝트 구조](#7-프로젝트-구조)
8. [로컬에서 실행하기](#8-로컬에서-실행하기)
9. [운영 명령어](#9-운영-명령어)

---

## 1. 주요 기능

| 기능 | 설명 |
|---|---|
| **관심종목 대시보드** | 관심종목을 추가하면 최근 거래일 종가와 등락률, 새로 나온 공시를 한 피드로 모아 보여줘요 |
| **종목 상세** | 일봉 차트(1개월 ~ 전체 기간), 종가, 그 종목의 공시 목록을 한 페이지에서 봐요. 보통주, 우선주, ETF, ETN을 지원해요 |
| **공시 원문 보기** | DART 공시 원문을 사이트 안에서 읽기 좋게 정리해 보여주고, 공시마다 댓글을 달 수 있어요 |
| **시장 요약** | 코스피, 코스닥, 코스피 200, 코스닥 150 지수와 등락률 상위·하위 종목을 보여줘요 |
| **업종별 등락** | 코스피·코스닥 업종 지수의 등락을 막대로 비교하고, 업종을 누르면 최근 흐름을 보여줘요 |
| **경제 캘린더** | 월별 공시 일정과 주요 경제 일정(FOMC, 금통위, 물가 지표 등)을 달력으로 보여줘요 |
| **커뮤니티** | 게시글, 댓글, 좋아요 |
| **회원** | 이메일 회원가입, 카카오 로그인, 회원 탈퇴, 개인정보처리방침 |
| **방문 통계 (관리자)** | 일별 방문자 수를 관리자 계정에서만 볼 수 있어요. IP는 저장하지 않고 되돌릴 수 없는 해시만 남겨요 |
| **다크·라이트 모드 / 모바일** | 블랙 + 라임 포인트 디자인, 모바일 화면 대응 |

> 시세는 공공데이터 기준이라 **실시간이 아니라 최근 거래일 종가**예요. 공공데이터는 다음 영업일 오후에 하루 한 번 갱신돼요.

---

## 2. 기술 스택

| 영역 | 기술 |
|---|---|
| **Frontend** | React 19, Vite, React Router, zustand, axios, lightweight-charts |
| **Backend** | Node.js 24, Express 5, pg (SQL 직접 작성), JWT, bcrypt, zod |
| **Database** | PostgreSQL (Neon, 관리형 무료 플랜) |
| **Infra** | Oracle Cloud (Ubuntu 24.04, 무료 VM), Nginx, PM2, Let's Encrypt, DuckDNS |
| **CI/CD** | GitHub Actions |
| **인증** | JWT (httpOnly 쿠키), 카카오 OAuth 2.0 |
| **외부 API** | DART Open API, 공공데이터포털 (금융위원회), 카카오 로그인 |

---

## 3. 인프라 구조

```mermaid
flowchart TB
    user["👤 사용자 브라우저"]
    dns["DuckDNS<br/>jumok.duckdns.org → 서버 IP"]

    subgraph oracle["☁️ Oracle Cloud VM (Ubuntu 24.04, 오사카)"]
        direction TB
        nginx["<b>Nginx</b> (80 / 443)<br/>HTTPS · 정적 파일 · 리버스 프록시"]
        static["/var/www/jumok<br/>React 빌드 결과"]
        subgraph pm2["PM2"]
            api["<b>jumok-api</b><br/>Express · 127.0.0.1:5000<br/>매시간 공시 수집"]
        end
        cron["crontab<br/>평일 종목 목록 동기화"]
    end

    db[("Neon PostgreSQL<br/>(관리형 DB)")]

    subgraph ext["외부 공식 API"]
        dart["DART Open API<br/>공시 · 원문 · 기업코드"]
        pdp["공공데이터포털<br/>금융위원회 시세 · 지수"]
        kakao["카카오<br/>OAuth 로그인"]
    end

    gh["GitHub Actions<br/>검사 → SSH 배포"]

    user -- "DNS 조회" --> dns
    user -- "HTTPS" --> nginx
    nginx -- "/, /assets/*" --> static
    nginx -- "/api/*" --> api
    api --> db
    api --> dart
    api --> pdp
    api --> kakao
    cron -. "npm run sync:stocks" .-> db
    gh -. "deploy.sh 실행" .-> oracle
```

### 구성 요소별 역할

| 구성 요소 | 역할 |
|---|---|
| **DuckDNS** | 무료 도메인. `jumok.duckdns.org`를 서버 공인 IP로 연결해요 |
| **Nginx** | 바깥에서 들어오는 모든 요청을 가장 먼저 받는 문지기예요. HTTPS 처리, 화면 파일 응답, `/api` 요청을 백엔드로 넘기는 리버스 프록시를 맡아요 |
| **Let's Encrypt (certbot)** | 무료 HTTPS 인증서를 받고 자동으로 갱신해요 |
| **PM2** | 백엔드 Node 프로세스를 계속 켜 두는 관리인이에요. 죽으면 다시 켜고, 서버가 재부팅되면 자동으로 시작하고, 로그를 보관해요 |
| **jumok-api** | Express API 서버예요. `127.0.0.1`에서만 열려 있어서 바깥에서는 Nginx를 거쳐야만 접근할 수 있어요. 매시간 관심종목 공시를 수집하는 스케줄러도 여기서 돌아요 |
| **Neon** | 관리형 PostgreSQL이에요. 회원, 관심종목, 공시, 커뮤니티, 종목 목록을 저장해요 |
| **GitHub Actions** | PR마다 린트·빌드를 검사하고, `master`에 머지되면 서버에 SSH로 접속해서 배포해요 |

### Nginx가 주소별로 하는 일

| 요청 주소 | 처리 |
|---|---|
| `/api/*` | 백엔드(`127.0.0.1:5000`)로 전달해요. 진짜 사용자 IP와 프로토콜을 헤더(`X-Forwarded-For`, `X-Forwarded-Proto`)로 함께 넘겨요 |
| `/assets/*` | 빌드된 JS·CSS를 바로 응답해요. 파일 이름에 해시가 붙어 있어서 1년 동안 캐시해요 |
| 그 밖의 주소 | `index.html`을 돌려줘요. `/stocks/005930` 같은 주소에서 새로고침해도 React가 화면을 그릴 수 있게 하려는 거예요 |

### PM2 설정 포인트 (`deploy/ecosystem.config.cjs`)

- **인스턴스 1개만 실행해요.** 여러 개 띄우면 매시간 공시 수집이 개수만큼 중복으로 돌아요.
- **메모리가 400MB를 넘으면 재시작해요.** 무료 VM이라 메모리 여유가 크지 않아요.
- `HOST=127.0.0.1`, `TRUST_PROXY=true`: 백엔드는 서버 안에서만 열고, Nginx가 넘겨준 실제 IP를 믿어요.

---

## 4. 요청이 처리되는 흐름

### 화면 요청부터 데이터까지

```mermaid
sequenceDiagram
    autonumber
    participant B as 브라우저
    participant N as Nginx
    participant A as Express (PM2)
    participant D as Neon DB
    participant P as 공공데이터포털

    B->>N: GET https://jumok.duckdns.org/stocks/005930
    N-->>B: index.html + JS (React 화면)
    B->>N: GET /api/stocks/005930/candles?range=3m (쿠키 포함)
    N->>A: proxy_pass → 127.0.0.1:5000
    A->>A: JWT 쿠키 확인 (requireAuth)
    A->>P: 일봉 시세 요청 (메모리 캐시 30분)
    P-->>A: 날짜별 시가·고가·저가·종가
    A-->>N: JSON
    N-->>B: JSON → 차트 그리기
```

### 백엔드 내부 구조

```mermaid
flowchart LR
    R["routes<br/>URL · 로그인 필요 여부"] --> C["controllers<br/>요청 값 꺼내기 · 응답"]
    C --> S["services<br/>기능 로직"]
    S --> RP["repositories<br/>SQL"]
    S --> CL["clients<br/>외부 API 호출"]
    RP --> DB[("PostgreSQL")]
    CL --> EXT["DART · 공공데이터 · 카카오"]
```

### 백그라운드 작업

| 작업 | 언제 | 하는 일 |
|---|---|---|
| **공시 수집** | 서버 실행 중 매시간 (PM2 안의 스케줄러) | 관심종목으로 등록된 종목의 새 공시를 DART에서 받아 DB에 저장해요 |
| **종목 목록 동기화** (`npm run sync:stocks`) | 평일 하루 한 번 (crontab) | 공공데이터 시세로 상장 종목·우선주·ETF·ETN 목록과 시가총액을 갱신하고, DART 기업코드를 연결해요 |

---

## 5. 배포 흐름 (CI/CD)

```mermaid
flowchart LR
    dev["개발 브랜치에서 작업"] --> pr["master로 PR"]
    pr --> ci["GitHub Actions 검사<br/>프론트 lint · build<br/>백엔드 문법 검사"]
    ci -- "통과 후 머지" --> cd["SSH로 서버 접속"]
    cd --> deploy["deploy/deploy.sh"]

    subgraph server["서버에서 실행되는 순서"]
        direction TB
        s1["1. git pull"] --> s2["2. 백엔드 설치 + DB 마이그레이션"]
        s2 --> s3["3. 프론트 빌드 → /var/www/jumok 복사"]
        s3 --> s4["4. pm2 startOrReload (백엔드 재시작)"]
        s4 --> s5["5. /api/health 확인"]
    end

    deploy --> s1
```

- PR에서는 검사만 하고, **`master`에 머지될 때만 배포**해요.
- 배포가 겹치지 않게 한 번에 하나씩만 실행해요.
- DB 마이그레이션은 `CREATE TABLE IF NOT EXISTS` 방식이라 여러 번 실행해도 안전해요.
- **Nginx 설정은 배포할 때 건드리지 않아요.** `deploy/nginx/jumok.conf`는 서버를 처음 세팅할 때 `setup-server.sh`가 `YOUR_DOMAIN`을 실제 도메인으로 바꿔 한 번 설치하는 템플릿이에요.

| 무엇을 바꿨나 | 필요한 작업 |
|---|---|
| 코드 (프론트·백엔드) | `master`에 머지하면 자동 배포 |
| 서버 `backend/.env` | `pm2 restart jumok-api --update-env` |
| Nginx 설정 | `sudo nginx -t && sudo systemctl reload nginx` |

서버 최초 세팅 방법은 [`deploy/README.md`](deploy/README.md)에 정리돼 있어요.

---

## 6. 데이터 출처

| 데이터 | 출처 | 비고 |
|---|---|---|
| 공시 목록, 공시 원문, 기업코드 | [DART Open API](https://opendart.fss.or.kr) (금융감독원) | 무료 키 |
| 주식·ETF·ETN 시세, 일봉 | [공공데이터포털](https://www.data.go.kr) 금융위원회 주식시세정보, 증권상품시세정보 | 하루 한 번 갱신, 2020년부터 |
| 지수, 업종 지수 | 공공데이터포털 금융위원회 지수시세정보 | 하루 한 번 갱신 |
| 로그인 | 카카오 로그인 (OAuth 2.0) | |

- 공공데이터는 **공공누리 제4유형**(출처 표시, 비상업적 이용, 변경 금지) 조건으로 이용해요. 그래서 사이트에 출처를 표시하고, 광고나 유료 기능은 붙이지 않아요.
- 차트는 [TradingView lightweight-charts](https://github.com/tradingview/lightweight-charts) 오픈소스 라이브러리로 그려요. 라이선스에 따라 차트에 표시되는 출처 링크를 유지해요.

---

## 7. 프로젝트 구조

```
Toy-Project/
├─ backend/                      Express API 서버
│  └─ src/
│     ├─ app.js                  서버 시작점, 라우트 연결, 공시 수집 스케줄러
│     ├─ routes/                 URL ↔ 컨트롤러, 로그인 필요 여부
│     ├─ controllers/            요청 → 서비스 호출 → JSON 응답
│     ├─ services/               기능 로직 (종목, 시장, 업종, 공시, 캘린더, 커뮤니티, 방문 통계)
│     ├─ repositories/           SQL
│     ├─ clients/                외부 API (DART, 공공데이터, 카카오)
│     ├─ middlewares/            로그인 확인, 에러 처리
│     ├─ jobs/                   종목 목록 동기화, 공시 수동 수집
│     ├─ db/                     schema.sql, 마이그레이션, 경제 일정
│     └─ utils/
├─ frontend/                     React 화면
│  └─ src/
│     ├─ pages/                  페이지 (대시보드, 종목 상세, 시장, 캘린더, 커뮤니티 등)
│     ├─ components/             차트, 시장 보드, 업종 보드, 피드, 레이아웃
│     ├─ api/                    axios API 호출
│     ├─ stores/                 zustand 상태 (로그인 등)
│     └─ styles/
├─ deploy/                       서버 세팅·배포 스크립트, Nginx·PM2 설정
└─ .github/workflows/ci-cd.yml   GitHub Actions (검사 + 자동 배포)
```

---

## 8. 로컬에서 실행하기

**준비물:** Node.js 24 이상, PostgreSQL DB (Neon 무료 플랜이나 로컬 PostgreSQL)

```bash
git clone https://github.com/koohyunwoo1/Toy-Project.git
cd Toy-Project
```

### 백엔드

```bash
cd backend
npm install
cp .env.example .env      # 값 채우기 (아래 표 참고)
npm run db:migrate        # 테이블 생성
npm run sync:stocks       # 종목 목록 받기 (공공데이터 키 필요)
npm run dev               # http://localhost:5000
```

### 프론트엔드

```bash
cd frontend
npm install
echo "VITE_API_BASE_URL=http://localhost:5000" > .env
npm run dev               # http://localhost:5173
```

### 주요 환경변수 (`backend/.env`)

| 이름 | 설명 |
|---|---|
| `DATABASE_URL` | PostgreSQL 접속 주소 |
| `JWT_SECRET` | 로그인 토큰 서명용 비밀값 (필수) |
| `DART_API_KEY` | DART Open API 키 |
| `DATA_GO_KR_SERVICE_KEY` | 공공데이터포털 일반 인증키 (Decoding) |
| `KAKAO_REST_API_KEY`, `KAKAO_CLIENT_SECRET`, `KAKAO_REDIRECT_URI` | 카카오 로그인 |
| `CORS_ORIGIN`, `FRONTEND_URL` | 프론트 주소 (로컬은 `http://localhost:5173`) |
| `ADMIN_USER_IDS` | 방문 통계를 볼 관리자 회원번호 (쉼표로 여러 명) |

전체 목록과 설명은 [`backend/.env.example`](backend/.env.example)에 있어요.

> 백엔드를 켜면 공시 수집이 한 번 바로 실행돼요. 운영 DB를 가리키는 `.env`로 로컬 서버를 켜면 운영 데이터에 기록되니 주의하세요.

---

## 9. 운영 명령어

```bash
# 백엔드 (PM2)
pm2 status                              # 실행 상태
pm2 logs jumok-api --lines 50           # 로그
pm2 restart jumok-api --update-env      # .env 수정 후 재시작

# Nginx
sudo nginx -t                           # 설정 문법 검사
sudo systemctl reload nginx             # 설정 다시 읽기 (접속 안 끊김)
sudo tail -f /var/log/nginx/error.log   # 에러 로그

# 상태 확인
curl https://jumok.duckdns.org/api/health
```
