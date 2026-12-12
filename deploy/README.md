# 주목 배포 안내 (Oracle Cloud 무료 서버 + DuckDNS + HTTPS, 0원)

```
[브라우저] ──https──▶ [Nginx :443] ──┬─ /        → /var/www/jumok (React 빌드)
                                     └─ /api/*   → 127.0.0.1:5000 (Express, PM2)
                                                        │
                                                        └──▶ Neon PostgreSQL
```

화면과 API 가 **같은 도메인**이라 로그인 쿠키가 그대로 동작한다.
백엔드는 PM2 가 24시간 띄워 두므로 60분마다 관심종목 수집도 계속 돈다.

---

## 0. 준비물

| 항목 | 비용 |
|---|---|
| Oracle Cloud 계정 (본인 확인용 카드 등록 필요, Always Free 범위만 쓰면 0원) | 0원 |
| DuckDNS 무료 도메인 (`xxx.duckdns.org`) | 0원 |
| GitHub 저장소 (지금 쓰는 것) | 0원 |
| 로컬 `backend/.env` 값 (Neon 주소, DART 키, 카카오 키) | - |

> ⚠️ Oracle 콘솔에서 **"Upgrade to Paid / 유료 계정으로 업그레이드"는 누르지 않는다.**

---

## 1. Oracle Cloud 서버 만들기

1. https://www.oracle.com/cloud/free/ → **Start for free** 로 가입
   - **Home Region: South Korea Central (Seoul) 또는 South Korea North (Chuncheon)** ← 나중에 못 바꿈
2. 콘솔 → **Compute → Instances → Create instance**
   - **Image**: Canonical **Ubuntu 24.04**
   - **Shape**: `VM.Standard.A1.Flex` (Ampere ARM, 1 OCPU / 6GB 면 충분, *Always Free-eligible* 표시 확인)
     - "Out of capacity" 가 뜨면 시간을 두고 다시 시도하거나 `VM.Standard.E2.1.Micro` (AMD, 1GB) 선택
   - **Networking**: *Assign a public IPv4 address* 체크
   - **SSH keys**: *Generate a key pair for me* → **Save private key** (`ssh-key-xxxx.key` 다운로드, 잃어버리면 접속 불가)
3. 만들어지면 인스턴스 화면에서 **Public IP address** 를 메모

### 1-1. 80/443 포트 열기 (클라우드 쪽)

인스턴스 화면 → **Subnet** 링크 → **Security Lists** → *Default Security List* → **Add Ingress Rules** 를 두 번:

| Source CIDR | IP Protocol | Destination Port |
|---|---|---|
| `0.0.0.0/0` | TCP | `80` |
| `0.0.0.0/0` | TCP | `443` |

(서버 안쪽 방화벽은 `setup-server.sh` 가 연다)

---

## 2. 무료 도메인 (DuckDNS)

1. https://www.duckdns.org → GitHub 또는 Google 로 로그인
2. **sub domain** 에 원하는 이름 입력 (예: `jumok`) → **add domain**
3. **current ip** 칸에 1단계의 **Public IP** 를 넣고 **update ip**
4. 이제 `jumok.duckdns.org` 가 내 서버를 가리킨다 (아래에서 `내도메인` 으로 표기)

---

## 3. 서버 접속 (Windows PowerShell)

```powershell
# 키 파일 권한 정리 (Windows 는 권한이 넓으면 ssh 가 키를 거부함)
icacls "C:\경로\ssh-key-xxxx.key" /inheritance:r /grant:r "$($env:USERNAME):R"

ssh -i "C:\경로\ssh-key-xxxx.key" ubuntu@서버_공인_IP
```

처음 접속할 때 `yes` 입력. 프롬프트가 `ubuntu@...:~$` 로 바뀌면 성공.

---

## 4. 코드 받기 + 서버 설치 (한 번만)

```bash
git clone https://github.com/koohyunwoo1/Toy-Project.git
cd Toy-Project
bash deploy/setup-server.sh 내도메인.duckdns.org
```

Nginx, Node.js 24, PM2, certbot 설치 / 방화벽 80·443 열기 / 메모리 작으면 스왑 추가 / 시간대 서울 설정까지 한다.

---

## 5. 서버용 `.env` 만들기

```bash
cp deploy/env.production.example backend/.env
openssl rand -hex 64        # 출력된 값을 JWT_SECRET 에 붙여 넣기
nano backend/.env           # 값 채우기 → Ctrl+O, Enter (저장) → Ctrl+X (나가기)
```

- `DATABASE_URL`, `DART_API_KEY`, `KAKAO_*` 는 로컬 `backend/.env` 와 같은 값
- `YOUR_DOMAIN` 세 군데를 `내도메인.duckdns.org` 로
- `.env` 는 절대 git 에 올리지 않는다 (이미 .gitignore 에 있음)

---

## 6. 배포

```bash
bash deploy/deploy.sh
```

`✔ 배포 완료 — 서버·DB 정상` 이 나오면 `http://내도메인.duckdns.org` 로 접속해 화면 확인.

---

## 7. HTTPS 인증서 (무료, Let's Encrypt)

```bash
sudo certbot --nginx -d 내도메인.duckdns.org
```

- 이메일 입력, 약관 동의(`Y`) → 끝나면 `https://` 로 접속됨 (http 는 자동으로 https 로 이동)
- 인증서 3개월마다 **자동 갱신**됨 (`sudo certbot renew --dry-run` 으로 확인 가능)
- ⚠️ 운영 모드는 로그인 쿠키에 `Secure` 가 붙어서 **https 로 접속해야 로그인이 된다**

---

## 8. 카카오 로그인 주소 추가

[Kakao Developers](https://developers.kakao.com) → 내 앱 → REST API 키 상세(또는 카카오 로그인 → Redirect URI)

- **리다이렉트 URI 추가**: `https://내도메인.duckdns.org/api/auth/kakao/callback`
- (있다면) **플랫폼 → Web 사이트 도메인** 에 `https://내도메인.duckdns.org` 추가
- 로컬용 `http://localhost:5000/...` 은 지우지 말고 **같이 두면** 로컬 개발도 계속 된다

---

## 9. 종목 목록 매일 갱신 (선택, 권장)

신규 상장·시가총액 변화를 반영하려고 매일 아침 7시에 종목 동기화:

```bash
crontab -e     # 처음이면 편집기 선택에서 1 (nano)
```

맨 아래에 추가:

```
0 7 * * * cd /home/ubuntu/Toy-Project/backend && /usr/bin/npm run sync:stocks >> /home/ubuntu/sync-stocks.log 2>&1
```

방문 통계의 **지역(시/도)** 데이터도 매달 갱신 (매달 3일 새벽 4시, 배포 때도 35일 넘었으면 자동으로 받음):

```
0 4 3 * * cd /home/ubuntu/Toy-Project/backend && /usr/bin/npm run geo:update >> /home/ubuntu/geo-update.log 2>&1
```

---

## 이후 업데이트

로컬에서 작업 → GitHub 에 푸시 → 서버에서:

```bash
cd ~/Toy-Project
bash deploy/deploy.sh
```

---

## 자주 쓰는 명령

| 하고 싶은 것 | 명령 |
|---|---|
| 백엔드 상태 | `pm2 status` |
| 백엔드 로그 (실시간) | `pm2 logs jumok-api` |
| 백엔드 재시작 | `pm2 restart jumok-api` |
| 서버·DB 상태 확인 | `curl http://127.0.0.1:5000/api/health` |
| Nginx 설정 검사 / 재적용 | `sudo nginx -t && sudo systemctl reload nginx` |
| Nginx 에러 로그 | `sudo tail -n 50 /var/log/nginx/error.log` |
| 수집 바로 실행 | `cd ~/Toy-Project/backend && npm run collect` |

## 문제 해결

| 증상 | 확인할 것 |
|---|---|
| 브라우저에서 아예 안 열림 | 1-1 보안 목록에 80/443 추가했는지, DuckDNS IP 가 맞는지 (`ping 내도메인.duckdns.org`) |
| `502 Bad Gateway` | 백엔드가 죽음 → `pm2 logs jumok-api` (대부분 `.env` 값 누락) |
| 로그인해도 바로 풀림 | `https://` 로 접속했는지 (7단계) |
| 카카오 KOE006 | 8단계 Redirect URI 가 `https://내도메인/api/auth/kakao/callback` 과 정확히 같은지 |
| `npm ci` 중 멈추거나 `Killed` | 메모리 부족 → `free -h` 로 스왑 있는지 확인 |
| 서버가 정지됨 (Oracle 회수) | 무료 계정은 7일간 거의 안 쓰이면 회수될 수 있음. 콘솔에서 Start, 지워졌으면 1·3·4~8단계 다시 (DB 는 Neon 이라 데이터는 그대로) |

## 참고

- DB 는 로컬과 **같은 Neon DB** 를 쓴다. 로컬에서 만든 테스트 계정·글이 운영에도 보이므로, 나중에 분리하려면 Neon 콘솔에서 운영용 브랜치를 만들어 `DATABASE_URL` 만 바꾸면 된다.
- 백엔드는 1개만 실행한다 (`ecosystem.config.cjs` 의 `instances: 1`). 여러 개 띄우면 60분 수집이 중복으로 돈다.

---

## CI/CD (master 에 머지하면 자동 배포)

`.github/workflows/ci-cd.yml`

- **PR** → 프론트 린트·빌드, 백엔드 문법 검사
- **master 푸시(머지)** → 검사 통과 후 GitHub 가 서버에 SSH 로 접속해 `deploy/deploy.sh` 실행
- 수동 실행: GitHub → Actions → CI/CD → **Run workflow**

### 1회 설정 (서버)

GitHub 전용 배포 키를 따로 만든다. 이 키로는 **deploy.sh 실행만** 할 수 있게 제한한다 (셸 접속·포트포워딩 불가).

```bash
ssh-keygen -t ed25519 -f ~/.ssh/github_deploy -N "" -C github-actions-deploy
echo "command=\"cd ~/Toy-Project && bash deploy/deploy.sh\",no-port-forwarding,no-agent-forwarding,no-X11-forwarding,no-pty $(cat ~/.ssh/github_deploy.pub)" >> ~/.ssh/authorized_keys

cat ~/.ssh/github_deploy                                                # → SSH_PRIVATE_KEY (BEGIN~END 줄 포함 전체)
echo "$(curl -s ifconfig.me) $(cut -d' ' -f1,2 /etc/ssh/ssh_host_ed25519_key.pub)"   # → SSH_KNOWN_HOSTS
rm ~/.ssh/github_deploy                                                 # GitHub 에 넣은 뒤 서버의 개인키는 삭제
```

### 1회 설정 (GitHub)

저장소 → **Settings → Secrets and variables → Actions → New repository secret**

| Name | Value |
|---|---|
| `SSH_HOST` | 서버 공인 IP |
| `SSH_USER` | `ubuntu` |
| `SSH_PRIVATE_KEY` | 위 `cat ~/.ssh/github_deploy` 출력 전체 |
| `SSH_KNOWN_HOSTS` | 위 `echo ...` 출력 한 줄 |

자동 배포를 끊으려면 서버 `~/.ssh/authorized_keys` 에서 `github-actions-deploy` 줄을 지우면 된다.
