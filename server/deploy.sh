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

echo -e "${YELLOW}[1/5] 创建数据目录...${NC}"
mkdir -p data/logs data/nginx/html

if [ ! -f target/errand-server-*.jar ]; then
  echo -e "${YELLOW}[2/5] 未找到 jar，用 Maven 容器打包 (约 2 分钟)...${NC}"
  docker run --rm -v "$PWD":/app -w /app maven:3.9-eclipse-temurin-17 mvn package -DskipTests -q
else
  echo -e "${YELLOW}[2/5] jar 已存在，跳过打包${NC}"
fi

echo -e "${YELLOW}[3/5] 构建 Docker 镜像...${NC}"
docker build -t errand-server:1.0.0 .

echo -e "${YELLOW}[4/5] 停止旧容器...${NC}"
docker compose -f docker-compose.prod.yml down || true

echo -e "${YELLOW}[5/5] 启动新容器...${NC}"
docker compose -f docker-compose.prod.yml up -d

echo ""
echo -e "${GREEN}✅ 部署完成！${NC}"
echo ""
echo "  查看日志:  docker logs -f errand-app"
echo "  查看状态:  docker ps"
echo "  后端端口:  http://<服务器IP>:8080"
echo "  Nginx:    http://<服务器IP>"
echo ""
echo -e "${YELLOW}公网安全组需开放端口: 80, 443, 8080 (仅 Nginx 的话只需 80)${NC}"
