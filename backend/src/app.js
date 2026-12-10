
require('dotenv').config();

const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');

const authRoutes = require('./routes/authRoutes');
const stockRoutes = require('./routes/stockRoutes');
const watchlistRoutes = require('./routes/watchlistRoutes');
const calendarRoutes = require('./routes/calendarRoutes');
const communityRoutes = require('./routes/communityRoutes');
const publicRoutes = require('./routes/publicRoutes');
const feedRoutes = require('./routes/feedRoutes');
const visitRoutes = require('./routes/visitRoutes');
const { notFound, errorHandler } = require('./middlewares/errorHandler');
const collectorService = require('./services/collectorService');
const pool = require('./config/db');

if (!process.env.JWT_SECRET) {
  throw new Error('JWT_SECRET 환경변수가 필요합니다.');
}

const app = express();

// 배포 시 Nginx 뒤에서 실행: 실제 접속 프로토콜(https)·IP 를 Nginx 가 넘겨준 헤더로 판단
if (process.env.TRUST_PROXY === 'true') app.set('trust proxy', 1);
const PORT = Number(process.env.PORT) || 5000;
const CORS_ORIGIN = process.env.CORS_ORIGIN || 'http://localhost:5173';

app.use(cors({
  origin: CORS_ORIGIN,
  credentials: true, // 로그인 쿠키를 주고받기 위해 필요
}));

app.use(express.json());
app.use(cookieParser());

app.get('/', (req, res) => {
  res.send('Express 서버 정상 실행!');
});

// 서버·DB 상태 확인용 (배포 후 curl 로 점검)
app.get('/api/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ success: true, db: 'ok' });
  } catch {
    res.status(503).json({ success: false, db: 'error' });
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/stocks', stockRoutes);
app.use('/api/watchlist', watchlistRoutes);
app.use('/api/calendar', calendarRoutes);
app.use('/api/community', communityRoutes);
app.use('/api/public', publicRoutes);
app.use('/api/feed', feedRoutes);
app.use('/api/visits', visitRoutes);

app.use(notFound);
app.use(errorHandler);

// 배포 시 HOST=127.0.0.1 로 두면 서버 밖에서 5000 포트로 직접 접속할 수 없다 (Nginx 로만 접근)
const HOST = process.env.HOST || '0.0.0.0';
const server = app.listen(PORT, HOST, () => {
  console.log(`Express server running on http://${HOST}:${PORT}`);
  startCollectorSchedule();
});

// PM2 재시작·서버 종료 때 처리 중인 요청을 마무리하고 DB 연결을 닫는다
function shutdown(signal) {
  console.log(`[server] ${signal} 받음, 종료 중...`);
  server.close(() => pool.end().finally(() => process.exit(0)));
  setTimeout(() => process.exit(1), 10000).unref();
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

// 관심종목 공시·뉴스 주기 수집. 0이면 끔 (서버에서는 cron 으로 npm run collect 를 돌려도 됨)
function startCollectorSchedule() {
  const minutes = Number(process.env.COLLECT_INTERVAL_MINUTES ?? 60);
  if (!minutes) return;

  const run = () =>
    collectorService
      .collectAll()
      .then((results) => console.log(`[collect] ${results.length}개 종목 수집 완료`))
      .catch((error) => console.error('[collect] 실패:', error.message));

  // 재배포로 자주 재시작돼도 수집이 밀리지 않게 시작하자마자 한 번 돌린다
  run();
  setInterval(run, minutes * 60 * 1000);

  console.log(`[collect] ${minutes}분마다 관심종목 수집`);
}
