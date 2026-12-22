#!/usr/bin/env bash
# 星屿 Aster Isle · 服务器端安装脚本
# 用法（在服务器上以 root 执行）：
#   bash /tmp/aster-release/deploy/remote-install.sh /tmp/aster-release
# 目录约定：
#   /opt/aster/server.mjs            后端单文件产物
#   /var/www/aster/{host,remote}     前端静态产物
#   /var/lib/aster/aster.db          SQLite 数据库
#   /etc/aster/aster.env             ASTER_SECRET / ASTER_ORIGIN（首次自动生成，不覆盖）
set -euo pipefail

RELEASE_DIR="${1:-/tmp/aster-release}"
APP_ROOT=/opt/aster
WEB_ROOT=/var/www/aster
DATA_DIR=/var/lib/aster
ENV_DIR=/etc/aster

if ! command -v node >/dev/null 2>&1; then
  echo '[x] 未检测到 Node.js，请先安装 Node.js 22 LTS 或更高版本' >&2
  exit 1
fi
NODE_MAJOR="$(node -p 'process.versions.node.split(".")[0]')"
if [ "$NODE_MAJOR" -lt 22 ]; then
  echo "[x] 需要 Node.js >= 22（node:sqlite），当前为 $(node -v)" >&2
  exit 1
fi

echo '[1/6] 准备运行用户与目录'
id -u aster >/dev/null 2>&1 || useradd --system --home "$DATA_DIR" --shell /usr/sbin/nologin aster
install -d -m 755 "$APP_ROOT" "$WEB_ROOT"
rm -rf "$WEB_ROOT/host" "$WEB_ROOT/remote"
mkdir -p "$WEB_ROOT/host" "$WEB_ROOT/remote"
cp -r "$RELEASE_DIR/host/." "$WEB_ROOT/host/"
cp -r "$RELEASE_DIR/remote/." "$WEB_ROOT/remote/"
chmod -R a+rX "$WEB_ROOT"

echo '[2/6] 安装后端产物与 systemd 单元'
install -m 644 "$RELEASE_DIR/server/server.mjs" "$APP_ROOT/server.mjs"
install -m 644 "$RELEASE_DIR/deploy/aster-api.service" /etc/systemd/system/aster-api.service

echo '[3/6] 准备数据目录与密钥（已有则保留）'
install -d -m 750 -o aster -g aster "$DATA_DIR"
install -d -m 750 "$ENV_DIR"
if [ ! -f "$ENV_DIR/aster.env" ]; then
  SECRET="$(node -e 'console.log(require("crypto").randomBytes(32).toString("hex"))')"
  printf 'ASTER_SECRET=%s\nASTER_ORIGIN=*\n' "$SECRET" > "$ENV_DIR/aster.env"
  chmod 600 "$ENV_DIR/aster.env"
  echo '    已生成新的 ASTER_SECRET'
else
  echo '    保留已有 /etc/aster/aster.env'
fi

echo '[4/6] 安装并配置 Nginx'
NGINX_BIN="$(command -v nginx || true)"
NGINX_IS_BT=0
if [ -d /www/server/panel/vhost/nginx ] && [ -x /www/server/nginx/sbin/nginx ]; then
  # 已安装宝塔面板（BT）的 Nginx：站点配置放在面板 vhost 目录，使用面板自带的 nginx 二进制
  NGINX_IS_BT=1
  NGINX_BIN=/www/server/nginx/sbin/nginx
  install -m 644 "$RELEASE_DIR/deploy/nginx-aster.conf" /www/server/panel/vhost/nginx/aster.conf
elif [ -d /etc/nginx ]; then
  if [ -z "$NGINX_BIN" ]; then
    if command -v apt-get >/dev/null 2>&1; then
      DEBIAN_FRONTEND=noninteractive apt-get update -y && DEBIAN_FRONTEND=noninteractive apt-get install -y nginx
    elif command -v dnf >/dev/null 2>&1; then
      dnf install -y nginx
    else
      yum install -y nginx
    fi
  fi
  install -m 644 "$RELEASE_DIR/deploy/nginx-aster.conf" /etc/nginx/conf.d/aster.conf
  # Debian/Ubuntu 默认站点同样监听 80 default_server，会与 aster.conf 冲突
  rm -f /etc/nginx/sites-enabled/default
else
  if command -v apt-get >/dev/null 2>&1; then
    DEBIAN_FRONTEND=noninteractive apt-get update -y && DEBIAN_FRONTEND=noninteractive apt-get install -y nginx
  elif command -v dnf >/dev/null 2>&1; then
    dnf install -y nginx
  else
    yum install -y nginx
  fi
  NGINX_BIN="$(command -v nginx)"
  install -m 644 "$RELEASE_DIR/deploy/nginx-aster.conf" /etc/nginx/conf.d/aster.conf
  rm -f /etc/nginx/sites-enabled/default
fi

echo '[5/6] 启动服务'
systemctl daemon-reload
systemctl enable aster-api >/dev/null 2>&1 || true
systemctl restart aster-api
if [ "$NGINX_IS_BT" = 1 ]; then
  "$NGINX_BIN" -t
  "$NGINX_BIN" -s reload
else
  systemctl enable nginx >/dev/null 2>&1 || true
  nginx -t
  systemctl restart nginx
fi

echo '[6/6] 健康检查'
sleep 1
curl -fsS http://127.0.0.1:8787/api/health && echo
curl -fsS -o /dev/null -w 'host  %{http_code}\n' http://127.0.0.1/
curl -fsS -o /dev/null -w 'mfe   %{http_code}\n' http://127.0.0.1/mfe/remoteEntry.js
echo '完成：请用浏览器访问 http://<服务器IP>/ 验证'
