#!/bin/bash
set -e

RED='\033[0;31m'; GREEN='\033[0;32m'; YELLOW='\033[1;33m'; NC='\033[0m'
echo -e "${GREEN}=== 校园跑腿后端部署脚本 ===${NC}"

cd "$(dirname "$0")"

if ! command -v docker &>/dev/null; then
  echo -e "${RED}[ERROR] Docker 未安装${NC}"
  exit 1
fi
if ! docker info &>/dev/null; then
  echo -e "${RED}[ERROR] Docker daemon 未启动${NC}"
  exit 1
fi

if [ ! -f .env.prod ]; then
  echo -e "${YELLOW}[INFO] 未找到 .env.prod，从模板复制...${NC}"
  cp .env.prod.example .env.prod
  echo -e "${RED}[WARN] ⚠️  请先编辑 .env.prod 填入真实配置后再运行此脚本！${NC}"
  echo "   vim .env.prod"
  exit 1
fi

if [ ! -f target/errand-server-*.jar ]; then
  echo -e "${RED}[ERROR] 未找到 jar 包！${NC}"
  echo "  请先上传: scp errand-server-1.0.0.jar root@服务器IP:~/campus-errand/server/target/"
  exit 1
fi

JAR=$(ls target/errand-server-*.jar | head -1)
echo -e "${GREEN}[jar] 找到: $JAR ($(du -sh $JAR | cut -f1))${NC}"

echo -e "${YELLOW}[1/3] 创建数据目录...${NC}"
mkdir -p data/logs data/nginx/html

echo -e "${YELLOW}[2/3] 构建 Docker 镜像...${NC}"
docker build -t errand-server:1.0.0 .

echo -e "${YELLOW}[3/3] 停止旧容器 + 启动新容器...${NC}"
docker compose -f docker-compose.prod.yml --env-file .env.prod down || true
docker compose -f docker-compose.prod.yml --env-file .env.prod up -d

echo ""
echo -e "${GREEN}✅ 部署完成！${NC}"
echo ""
echo "  查看日志:  docker logs -f errand-app"
echo "  查看状态:  docker ps"
echo "  API 入口:  http://<服务器IP>/api/"
echo ""
echo -e "${YELLOW}公网安全组需开放端口: 80 (Nginx)${NC}"
