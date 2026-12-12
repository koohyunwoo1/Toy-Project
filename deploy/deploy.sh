#!/usr/bin/env bash
# 배포 / 업데이트. 코드를 푸시한 뒤 서버에서 실행: bash deploy/deploy.sh
set -euo pipefail
cd "$(dirname "$0")/.."

if [ ! -f backend/.env ]; then
  echo "backend/.env 가 없습니다. deploy/env.production.example 을 보고 먼저 만들어 주세요."
  exit 1
fi

echo "▶ 최신 코드 받기"
git pull --ff-only

echo "▶ 백엔드 패키지 설치 + DB 스키마 반영"
(cd backend && npm ci --omit=dev && npm run db:migrate)

# 방문 지역(시/도)용 IP 위치 데이터: 없거나 35일 넘었으면 받기 (실패해도 배포는 계속, 지역만 비어 있음)
if [ ! -f backend/data/geo-kr.json ] || [ -n "$(find backend/data/geo-kr.json -mtime +35)" ]; then
  echo "▶ IP 위치 데이터 받기 (1~2분)"
  (cd backend && npm run geo:update) || echo "⚠ IP 위치 데이터 갱신 실패 — 방문 지역이 비어 있게 됩니다"
fi

echo "▶ 화면 빌드 (API 는 같은 도메인의 /api 로)"
(cd frontend && npm ci && VITE_API_BASE_URL= npm run build)
sudo rsync -a --delete frontend/dist/ /var/www/jumok/

echo "▶ 백엔드 (재)시작"
pm2 startOrReload deploy/ecosystem.config.cjs --env production
pm2 save

sleep 2
if curl -fsS http://127.0.0.1:5000/api/health >/dev/null; then
  echo "✔ 배포 완료 — 서버·DB 정상"
else
  echo "✖ 헬스체크 실패. 로그 확인: pm2 logs jumok-api --lines 50"
  exit 1
fi
