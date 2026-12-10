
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
const { notFound, errorHandler } = require('./middlewares/errorHandler');
const collectorService = require('./services/collectorService');

if (!process.env.JWT_SECRET) {
  throw new Error('JWT_SECRET 환경변수가 필요합니다.');
}

const app = express();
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

app.use('/api/auth', authRoutes);
app.use('/api/stocks', stockRoutes);
app.use('/api/watchlist', watchlistRoutes);
app.use('/api/calendar', calendarRoutes);
app.use('/api/community', communityRoutes);
app.use('/api/public', publicRoutes);
app.use('/api/feed', feedRoutes);

app.use(notFound);
app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`Express server running on http://localhost:${PORT}`);
  startCollectorSchedule();
});

// 관심종목 공시·뉴스 주기 수집. 0이면 끔 (서버에서는 cron 으로 npm run collect 를 돌려도 됨)
function startCollectorSchedule() {
  const minutes = Number(process.env.COLLECT_INTERVAL_MINUTES ?? 60);
  if (!minutes) return;

  setInterval(() => {
    collectorService
      .collectAll()
      .then((results) => console.log(`[collect] ${results.length}개 종목 수집 완료`))
      .catch((error) => console.error('[collect] 실패:', error.message));
  }, minutes * 60 * 1000);

  console.log(`[collect] ${minutes}분마다 관심종목 수집`);
}
