#!/usr/bin/env bash
# 서버 첫 설치 (Ubuntu 22.04/24.04, Oracle Cloud). 한 번만 실행
#   사용: bash deploy/setup-server.sh 내도메인.duckdns.org
set -euo pipefail

DOMAIN="${1:-}"
if [ -z "$DOMAIN" ]; then
  echo "사용법: bash deploy/setup-server.sh 내도메인.duckdns.org"
  exit 1
fi
REPO_DIR="$(cd "$(dirname "$0")/.." && pwd)"

echo "▶ 1/7 패키지 업데이트 + Nginx, git, certbot 설치"
sudo apt-get update -y
# fail2ban: SSH 접속을 계속 실패하는 IP 를 자동 차단 (공인 IP 서버는 봇이 항상 두드림)
sudo apt-get install -y nginx git curl rsync certbot python3-certbot-nginx fail2ban unattended-upgrades
sudo systemctl enable --now fail2ban

echo "▶ 2/7 Node.js 24 LTS 설치"
if ! command -v node >/dev/null || [ "$(node -v | cut -d. -f1 | tr -d v)" -lt 22 ]; then
  curl -fsSL https://deb.nodesource.com/setup_24.x | sudo -E bash -
  sudo apt-get install -y nodejs
fi
node -v

echo "▶ 3/7 PM2 설치 + 재부팅 시 자동 실행 등록"
sudo npm install -g pm2
sudo env PATH="$PATH" pm2 startup systemd -u "$USER" --hp "$HOME" >/dev/null

echo "▶ 4/7 시간대 서울로"
sudo timedatectl set-timezone Asia/Seoul

echo "▶ 5/7 메모리가 2GB 미만이면 스왑 2GB 추가 (빌드 중 메모리 부족 방지)"
if [ "$(free -m | awk '/^Mem:/{print $2}')" -lt 2000 ] && ! swapon --show | grep -q /swapfile; then
  sudo fallocate -l 2G /swapfile
  sudo chmod 600 /swapfile
  sudo mkswap /swapfile
  sudo swapon /swapfile
  echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab >/dev/null
fi

echo "▶ 6/7 방화벽: 80(HTTP), 443(HTTPS) 열기"
# Oracle Ubuntu 이미지는 iptables 가 22번 외에는 막혀 있다 (클라우드 콘솔 보안 목록과 별개)
for port in 80 443; do
  if ! sudo iptables -C INPUT -p tcp --dport "$port" -m conntrack --ctstate NEW -j ACCEPT 2>/dev/null; then
    sudo iptables -I INPUT -p tcp --dport "$port" -m conntrack --ctstate NEW -j ACCEPT
  fi
done
if command -v netfilter-persistent >/dev/null; then sudo netfilter-persistent save; fi

echo "▶ 7/7 Nginx 설정 ($DOMAIN)"
sudo mkdir -p /var/www/jumok
sed "s/YOUR_DOMAIN/$DOMAIN/g" "$REPO_DIR/deploy/nginx/bot-log.conf" | sudo tee /etc/nginx/conf.d/bot-log.conf >/dev/null
sed "s/YOUR_DOMAIN/$DOMAIN/g" "$REPO_DIR/deploy/nginx/jumok.conf" | sudo tee /etc/nginx/sites-available/jumok >/dev/null
sudo ln -sf /etc/nginx/sites-available/jumok /etc/nginx/sites-enabled/jumok
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t
sudo systemctl reload nginx

echo
echo "✔ 설치 끝. 다음 순서:"
echo "  1) backend/.env 작성 (deploy/env.production.example 참고)"
echo "  2) bash deploy/deploy.sh"
echo "  3) sudo certbot --nginx -d $DOMAIN   (HTTPS 인증서)"
