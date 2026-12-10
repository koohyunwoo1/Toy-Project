// PM2 실행 설정 — 서버에서: pm2 startOrReload deploy/ecosystem.config.cjs --env production
const path = require('path');

module.exports = {
  apps: [
    {
      name: 'jumok-api',
      cwd: path.join(__dirname, '..', 'backend'),
      script: 'src/app.js',
      // 1개만 실행: 여러 개 띄우면 60분 수집이 개수만큼 중복으로 돈다
      instances: 1,
      exec_mode: 'fork',
      max_memory_restart: '400M',
      time: true, // 로그에 시간 표시
      env_production: {
        NODE_ENV: 'production',
        HOST: '127.0.0.1', // 바깥에서는 Nginx(80/443)로만 접근
        TRUST_PROXY: 'true',
      },
    },
  ],
};
