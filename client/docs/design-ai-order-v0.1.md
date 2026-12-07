# 校园跑腿 · AI 下单模块 需求设计文档

> 版本：v0.1
> 更新时间：2026-12-03
> 状态：待评审
> 基准版本：校园跑腿 PRD v0.6
> 作者：Chuangyang

---

## 一、需求概述

### 1.1 背景

校园跑腿现有"发任务"页是**填表式下单**：选驿站 → 加快递 → 填地址 → 付款，用户要点 6-8 步。

实际场景中，学生经常是：
- 手上拿着外卖/书，没空打字
- 赶课间 10 分钟，想快速下单
- 懒，不想填表

UU 跑腿在 2026 年 4 月发布了行业首个跑腿 MCP Server + AI 智能下单，学生说一句话就能发单。校园跑腿需要补这个能力。

### 1.2 目标

新增"AI 下单"入口，用户用**一句话**或**按住说**完成下单，最终和"发任务"页走同一个 `POST /api/orders` 接口，复用全部后端逻辑。

### 1.3 定位

| 对比 | 现有发任务页 | 新增 AI 下单 |
|------|------------|-------------|
| 操作方式 | 填表（选填选填） | 说话或打字 |
| 适合人群 | 习惯精准填写的用户 | 懒人 / 手上没空 / 赶时间 |
| 步骤数 | 6-8 步 | 理想情况 2 步（说一句话 → 确认支付） |
| 后端 | Java 主服务 | Python AI 服务（解析）→ Java 主服务（下单） |
| 价格 | 统一定价（小¥3/中¥5/大¥10/急¥15） | 同左 |

### 1.4 改动范围

```
项目目录：
/Users/chuangyang/project/
├── todo/                          ← 现有项目（不动 Java 后端）
│   ├── client/                    ← 小程序前端（改）
│   └── server/                    ← Java 后端（一行不改！）
│
└── ai-order/                      ← 【新增】Python AI 服务（独立项目）
    ├── app.py                     ← FastAPI 入口
    ├── config.py                  ← 配置
    ├── services/
    │   ├── llm_service.py          ← LLM 调用（Prompt 组装 + HTTP 请求）
    │   ├── intent_parser.py       ← 意图解析（LLM 返回 JSON → AiIntent）
    │   ├── asr_service.py         ← 语音识别（mock + 腾讯云 SDK）
    │   └── station_client.py      ← 调 Java 主服务 GET /api/stations
    ├── models/
    │   └── schemas.py             ← Pydantic 模型
    ├── sessions.py                ← 会话历史管理（内存 Map）
    └── requirements.txt
```

### 1.5 双层后端架构

```
┌─────────────────────────────────────────────────────────────┐
│                   微信小程序前端                              │
│                  (同时调两个后端)                              │
└──────────────┬───────────────────────────┬─────────────────┘
               │                           │
       AI 对话 / 语音              下单 / 订单 / 状态
       POST /api/ai/chat          POST /api/orders
       POST /api/ai/asr           GET  /api/orders/*
               │                           │
               ▼                           ▼
┌─────────────────────┐         ┌─────────────────────┐
│  Python AI 服务      │         │  Java Spring Boot   │
│  FastAPI :8081       │         │  主服务 :8080        │
│                     │         │                     │
│ • LLM 对话解析       │         │ • 订单 CRUD          │
│ • 语音 → 文字        │ ──▶   │ • 状态机             │
│ • 意图识别/补全       │ 查驿站  │ • 用户/跑腿员管理     │
│ • Prompt 组装        │         │ • 支付/退款          │
│ • 会话历史           │         │ • 驿站管理           │
└─────────────────────┘         └─────────────────────┘
```

**数据流：**
```
1. 用户说话/打字
   小程序 ──POST /api/ai/chat──▶ Python AI 服务
                                  │
                                  ├─ 查驿站列表 ──GET /api/stations──▶ Java（直接返回，无鉴权）
                                  │
                                  ├─ 组装 Prompt ──▶ 调 DeepSeek
                                  │
                                  └─ 解析 LLM JSON 返回
                                         │
                                    complete=false ──▶ 追问，直接返回小程序
                                    complete=true  ──▶ 返回结构化 intent 给小程序
                                                         │
2. 小程序拿到 intent                                     │
   和现有 publish.js doCreateOrder() 格式一致            │
   ─────────────────────────────────────┘
                  │
                  ▼
         POST /api/orders  ──────────▶  Java 主服务
                                              │
                                              ▼
                                         创建订单入库
```

**关键点：**
- Python AI 服务**不写订单逻辑**，只管理解用户意图，返回结构化数据
- Java 主服务**一行代码不改**（StationController 已有 /api/stations 接口）
- 小程序前端**组装格式和现有发任务页完全一致**，后端零感知
- 两个后端可以独立部署、独立迭代、独立扩缩容

---

## 二、TabBar 调整

### 2.1 视觉

只给**发单用户**多一个 tab，跑腿员/管理员保持不变。

```
发单用户 TabBar（调整后）：     跑腿员 TabBar（不变）：
┌──────────┐                  ┌──────────┐
│ 🤖 AI下单 │ ← 新增，排第一位  │ 🔔 待接单 │
├──────────┤                  ├──────────┤
│ 📝 发任务 │                  ├──────────┤
├──────────┤                  │ 📋 我的单 │
│ 📋 我的单 │                  ├──────────┤
├──────────┤                  │ 👤 我的   │
│ 👤 我的   │                  └──────────┘
└──────────┘
```

### 2.2 custom-tab-bar/index.js 改动点

现有代码在 `refresh()` 方法里按 role 分两组 tabs。改动：给发单用户组加第一项。

现有逻辑（第 28-38 行）：
```javascript
const defs = role === 'runner'
  ? [/* 跑腿员三个 tab */]
  : [
      { text: '发任务', ... },
      { text: '我的单', ... },
      { text: '我的', ... }
    ];
```

改为：
```javascript
const defs = role === 'runner'
  ? [/* 跑腿员三个 tab，完全不动 */]
  : [
      { text: 'AI下单', iconKey: 'ai',      pagePath: '/pages/ai-order/ai-order' },
      { text: '发任务', iconKey: 'post',    pagePath: '/pages/publish/publish' },
      { text: '我的单', iconKey: 'orders',  pagePath: '/pages/my-orders/my-orders' },
      { text: '我的',   iconKey: 'me',      pagePath: '/pages/profile/profile' }
    ];
```

### 2.3 新增 icon

在 `utils/icons.js` 里加两个 base64 SVG：`ai_normal` 和 `ai_active`（选中用主色 `#ff6b35`，未选中灰色 `#9ca0a6`）。

SVG 设计：一个圆形机器人/气泡头像，中间带个小麦克风或者对话点。

### 2.4 app.json tabBar.list 调整

现有：
```json
"list": [
  { "pagePath": "pages/publish/publish",       "text": "tab1" },
  { "pagePath": "pages/pending/pending",       "text": "tab2" },
  { "pagePath": "pages/my-orders/my-orders",   "text": "tab3" },
  { "pagePath": "pages/profile/profile",       "text": "tab4" }
]
```

改为：
```json
"list": [
  { "pagePath": "pages/ai-order/ai-order",     "text": "tab0" },
  { "pagePath": "pages/publish/publish",        "text": "tab1" },
  { "pagePath": "pages/pending/pending",        "text": "tab2" },
  { "pagePath": "pages/my-orders/my-orders",    "text": "tab3" },
  { "pagePath": "pages/profile/profile",        "text": "tab4" }
]
```

同时 pages 数组里加一行 `"pages/ai-order/ai-order"`。

注意：因为跑腿员 TabBar 只有 3 项，custom-tab-bar 的 wxml 用 `this.data.tabs` 动态渲染（现有代码已经是），所以 wxml 不改。

---

## 三、Python AI 服务设计

### 3.1 技术栈

| 组件 | 选型 | 理由 |
|------|------|------|
| 框架 | **FastAPI** | 轻量、自带 OpenAPI docs、异步友好，写 3 个接口几十行搞定 |
| LLM 调用 | **httpx** | 异步 HTTP 客户端，比 requests 快 |
| 数据模型 | **pydantic v2** | FastAPI 内置，类型安全 |
| ASR | **腾讯云 ASR**（SDK） | 和微信生态同家，Java 那边后续也能接，Python SDK 简单 |
| 会话存储 | **内存 dict**（MVP） | 单实例够⽤，后期换 Redis |
| LLM 服务商 | **DeepSeek** | 最便宜（¥1/M tokens 输入），效果不输 GPT |
| Python 版本 | 3.11+ | 异步支持好 |

### 3.2 目录结构

```
ai-order/                                    ← 项目根目录（独立项目）
├── README.md                                ← 启动说明（不强制）
├── requirements.txt
├── .env.example                             ← 环境变量模板
├── .env                                     ← 本地环境变量（gitignore）
│
├── app.py                                   ← FastAPI 入口，路由注册
├── config.py                                ← 配置读取（pydantic-settings）
│
├── models/
│   ├── __init__.py
│   └── schemas.py                           ← Pydantic 模型定义
│
├── services/
│   ├── __init__.py
│   ├── llm_service.py                       ← LLM 调用封装
│   ├── intent_parser.py                     ← Prompt 组装 + JSON 解析
│   ├── asr_service.py                       ← 语音识别
│   ├── station_client.py                    ← 调 Java 主服务查驿站
│   └── order_client.py                      ← 调 Java 主服务创建订单（可选）
│
├── core/
│   ├── __init__.py
│   └── session_manager.py                   ← 会话历史管理
│
└── logs/                                    ← 运行日志目录
```

### 3.3 requirements.txt

```
fastapi==0.115.0
uvicorn[standard]==0.30.0
pydantic==2.9.0
pydantic-settings==2.5.0
httpx==0.27.0
python-multipart==0.0.9                      # 文件上传（ASR 用）
python-dotenv==1.0.1
```

ASR SDK 可选安装（MVP 先 mock）：
```
# 腾讯云 ASR（MVP 可先不装，speechToText 先返回固定值）
tencentcloud-sdk-python==3.0.1151
```

### 3.4 .env.example

```
# ========== LLM 配置 ==========
LLM_PROVIDER=deepseek                       # deepseek | doubao | qwen
LLM_API_KEY=sk-your-key-here
LLM_BASE_URL=https://api.deepseek.com/v1
LLM_MODEL=deepseek-chat

# ========== Java 主服务地址 ==========
JAVA_API_BASE=http://localhost:8080/api
JAVA_API_TOKEN=                             # 如果 Python 调 Java 需要 token（可选）

# ========== ASR 配置 ==========
ASR_PROVIDER=mock                           # mock | tencent
TENCENT_APP_ID=
TENCENT_SECRET_KEY=

# ========== 服务端口 ==========
PORT=8081
HOST=0.0.0.0
DEBUG=true
```

### 3.5 接口定义（三个对外接口）

#### POST /api/ai/chat — 核心对话接口

请求：
```json
{
  "message": "帮我取个快递，菜鸟的，送到西区5号楼302",
  "session_id": "sess_1733000000_abc123",
  "user_id": 10001,
  "last_address": "西区5号楼302"
}
```

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| message | str | ✅ | 用户输入文字 |
| session_id | str | ✅ | 会话标识，用于上下文记忆 |
| user_id | int | ❌ | 用户 ID（用于 prompt 里个性化） |
| last_address | str | ❌ | 常用送达地址，前端从 LocalStorage 取了传过来 |

成功响应（两种情况）：

**情况 A：信息不全，需要追问**
```json
{
  "reply": "好的～我还需要几个信息：取件码和手机尾号告诉我一下？",
  "intent": null,
  "complete": false,
  "missing": ["取件码", "手机尾号"]
}
```

**情况 B：信息完整，可以下单**
```json
{
  "reply": "好的，已经帮你整理好了，确认后就能下单 👌",
  "intent": {
    "stationId": "cainiao_e",
    "stationName": "菜鸟驿站（东门店）",
    "stationAddr": "东门体育馆旁",
    "address": "西区5号楼302",
    "note": "",
    "ptype": "mid",
    "price": 5,
    "packages": [
      {
        "express": "菜鸟",
        "code": "6-2-3021",
        "tail": "8888",
        "ptype": "mid",
        "price": 5,
        "name": ""
      }
    ]
  },
  "complete": true,
  "missing": []
}
```

#### POST /api/ai/asr — 语音转文字

请求：`multipart/form-data`，字段 `audio` 是音频文件。

成功响应：
```json
{
  "text": "帮我取个快递，菜鸟的，送到西区5号楼302",
  "duration": 3.2
}
```

#### GET /api/health — 健康检查

```json
{ "status": "ok", "llm": "connected", "stations_count": 8 }
```

### 3.6 models/schemas.py（Pydantic 模型）

```python
from pydantic import BaseModel, Field
from typing import List, Optional
from decimal import Decimal


class AiChatReq(BaseModel):
    message: str = Field(..., min_length=1, max_length=500)
    session_id: str = Field(..., min_length=1, max_length=64)
    user_id: Optional[int] = None
    last_address: Optional[str] = None


class PackageItem(BaseModel):
    express: str = ""
    code: str = ""
    tail: str = ""
    ptype: str = "small"         # small | mid | big | urgent
    price: float = 3.0
    name: str = ""


class AiIntent(BaseModel):
    stationId: Optional[str] = None
    stationName: Optional[str] = None
    stationAddr: Optional[str] = None
    address: Optional[str] = None
    note: Optional[str] = ""
    ptype: Optional[str] = None
    price: float = 0.0
    packages: List[PackageItem] = []


class AiChatResp(BaseModel):
    reply: str
    intent: Optional[AiIntent] = None
    complete: bool = False
    missing: List[str] = []


class AsrResp(BaseModel):
    text: str
    duration: float = 0.0
```

### 3.7 config.py

```python
from pydantic_settings import BaseSettings
from functools import lru_cache


class Settings(BaseSettings):
    # LLM
    llm_provider: str = "deepseek"
    llm_api_key: str = ""
    llm_base_url: str = "https://api.deepseek.com/v1"
    llm_model: str = "deepseek-chat"
    llm_timeout: int = 30

    # Java 主服务
    java_api_base: str = "http://localhost:8080/api"
    java_api_token: str = ""

    # ASR
    asr_provider: str = "mock"
    tencent_app_id: str = ""
    tencent_secret_key: str = ""

    # 服务
    port: int = 8081
    host: str = "0.0.0.0"
    debug: bool = True

    class Config:
        env_file = ".env"


@lru_cache()
def get_settings() -> Settings:
    return Settings()
```

### 3.8 services/station_client.py — 调 Java 主服务

```python
"""
调 Java 主服务 GET /api/stations
获取驿站列表，组装进 LLM Prompt
"""
import httpx
from typing import List, Dict
from config import get_settings


async def fetch_stations() -> List[Dict]:
    """
    从 Java 主服务拉取最新驿站列表
    返回: [{"id": "cainiao_e", "name": "菜鸟驿站（东门店）", "addr": "东门体育馆旁"}, ...]
    """
    settings = get_settings()
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            resp = await client.get(f"{settings.java_api_base}/stations")
            if resp.status_code == 200:
                body = resp.json()
                if body.get("code") == 200:
                    return body.get("data", [])
            # 失败返回空列表，不要让 AI 服务因为 Java 挂了而挂
            print(f"[station_client] Java 主服务不可用，使用空驿站列表: {resp.status_code}")
            return []
    except Exception as e:
        print(f"[station_client] fetch_stations failed: {e}")
        return []
```

### 3.9 services/llm_service.py — LLM 调用

```python
"""
LLM HTTP 调用封装
支持 DeepSeek / 豆包 / 通义千问（都是 OpenAI-compatible API，用 base_url 区分）
"""
import httpx
import json
from typing import List, Dict, Optional
from config import get_settings


async def chat(
    system_prompt: str,
    history: List[Dict[str, str]],
    user_message: str,
    temperature: float = 0.3
) -> str:
    """
    调 LLM，返回原始 content 字符串
    """
    settings = get_settings()

    messages = [{"role": "system", "content": system_prompt}]
    messages.extend(history)
    messages.append({"role": "user", "content": user_message})

    body = {
        "model": settings.llm_model,
        "messages": messages,
        "temperature": temperature,
        "response_format": {"type": "json_object"}   # 强制 JSON 输出
    }

    headers = {
        "Authorization": f"Bearer {settings.llm_api_key}",
        "Content-Type": "application/json"
    }

    url = f"{settings.llm_base_url.rstrip('/')}/chat/completions"

    async with httpx.AsyncClient(timeout=settings.llm_timeout) as client:
        resp = await client.post(url, json=body, headers=headers)
        resp.raise_for_status()
        data = resp.json()

    return data["choices"][0]["message"]["content"]
```

### 3.10 services/intent_parser.py — Prompt 组装 + 解析

```python
"""
意图解析：把 LLM 返回的 JSON → AiChatResp
包含系统 Prompt 组装
"""
import json
import re
from typing import List, Dict, Optional, Tuple
from models.schemas import AiChatResp, AiIntent, PackageItem


PRICING = {
    "small": 3,
    "mid": 5,
    "big": 10,
    "urgent": 15
}

PTYPE_LABELS = {
    "small": "小包裹",
    "mid": "中包裹",
    "big": "大包裹",
    "urgent": "急件"
}


def build_system_prompt(
    stations: List[Dict],
    last_address: Optional[str] = None
) -> str:
    """组装系统 Prompt"""
    sb = []
    sb.append("你是一个校园跑腿下单助手，帮用户把自然语言转换成跑腿订单。")
    sb.append("你的输出会直接被前端程序解析，所以必须严格遵守格式要求。\n")

    # 驿站列表
    sb.append("【可用驿站】")
    if stations:
        for s in stations:
            sb.append(f"- id={s.get('id')}, 名称={s.get('name')}, 地址={s.get('addr')}")
    else:
        sb.append("（暂无可用驿站列表）")
    sb.append("")

    # 定价
    sb.append("【定价规则】")
    sb.append("- small(小包裹) ¥3：衣服、零食、手机壳、耳机")
    sb.append("- mid(中包裹) ¥5：鞋盒、书、日用品、文件")
    sb.append("- big(大包裹) ¥10：行李箱、大箱子、天猫超市")
    sb.append("- urgent(急件) ¥15：易碎品、生鲜、急件、重要文件")
    sb.append("")

    # 用户信息
    if last_address:
        sb.append(f"【用户常用送达地址】{last_address}")
        sb.append("如果用户说'送到宿舍''送到我那'等模糊表述，就用这个地址。")
        sb.append("")

    # 输出格式
    sb.append("【输出要求】")
    sb.append("你必须输出严格的 JSON 格式，不要输出 JSON 之外的任何文字，不要用 markdown code fence。")
    sb.append("")
    sb.append('{')
    sb.append('  "reply": "你要跟用户说的话（追问或简短确认）",')
    sb.append('  "stationId": "驿站ID（从上面列表里选，不确定就留空字符串）",')
    sb.append('  "stationName": "驿站名称",')
    sb.append('  "stationAddr": "驿站地址",')
    sb.append('  "address": "送达地址",')
    sb.append('  "note": "备注",')
    sb.append('  "ptype": "small|mid|big|urgent",')
    sb.append('  "packages": [{"express":"","code":"","tail":"","ptype":"small","price":3,"name":""}],')
    sb.append('  "complete": true')
    sb.append('}')
    sb.append("")

    sb.append("【规则】")
    sb.append("1. complete=true 表示信息足够下单了（驿站、地址、取件码都有了）")
    sb.append("   complete=false 表示还需要追问")
    sb.append("2. 如果用户同时下多个快递，packages 数组里放多个对象，总 price 累加")
    sb.append("3. packages[].price 按 ptype 自动填正确的定价")
    sb.append("4. 如果用户没说包裹类型：'文件''合同''证件'→ urgent；'鞋子''衣服'→ mid；'行李箱'→ big；其他默认 small")
    sb.append("5. reply 要自然、简短，像同学聊天语气，控制在 50 字以内")
    sb.append("6. stationId 必须从【可用驿站】的 id 字段里选，不要自己编")

    return "\n".join(sb)


def parse_llm_output(raw: str) -> AiChatResp:
    """
    把 LLM 返回的字符串解析成 AiChatResp
    容错：LLM 可能返回 markdown fence 包裹、可能有多余文字
    """
    # 尝试直接解析
    try:
        data = json.loads(raw)
    except json.JSONDecodeError:
        # 容错：提取 {} 里的 JSON
        match = re.search(r'\{[\s\S]*\}', raw)
        if match:
            try:
                data = json.loads(match.group(0))
            except json.JSONDecodeError:
                return AiChatResp(
                    reply="我没太听懂，能再说清楚一点吗？",
                    complete=False,
                    missing=[]
                )
        else:
            return AiChatResp(
                reply="我没太听懂，能再说清楚一点吗？",
                complete=False,
                missing=[]
            )

    reply = data.get("reply", "好的")
    complete = bool(data.get("complete", False))

    intent = None
    missing = []

    if complete:
        packages_raw = data.get("packages", [])
        packages = []
        for p in packages_raw:
            ptype = p.get("ptype", "small")
            packages.append(PackageItem(
                express=p.get("express", ""),
                code=p.get("code", ""),
                tail=p.get("tail", ""),
                ptype=ptype,
                price=PRICING.get(ptype, 3),
                name=p.get("name", "")
            ))

        # 计算总价
        total_price = sum(p.price for p in packages)

        intent = AiIntent(
            stationId=data.get("stationId"),
            stationName=data.get("stationName"),
            stationAddr=data.get("stationAddr"),
            address=data.get("address"),
            note=data.get("note", ""),
            ptype=data.get("ptype", "small"),
            price=total_price,
            packages=packages
        )

        # 二次校验：必要字段是否真的有
        if not intent.stationId or not intent.address or not packages:
            complete = False
            if not intent.stationId:
                missing.append("驿站")
            if not intent.address:
                missing.append("送达地址")
            if not packages:
                missing.append("快递信息")

    return AiChatResp(
        reply=reply,
        intent=intent,
        complete=complete,
        missing=missing
    )
```

### 3.11 services/asr_service.py — 语音识别

```python
"""
语音识别服务
MVP: mock（直接返回固定字符串，联调完再接入腾讯云 ASR）
"""
import tempfile
import os
from config import get_settings


async def speech_to_text(audio_bytes: bytes) -> str:
    """
    接收音频文件的 bytes，返回识别文字
    MVP mock 实现：返回一个默认测试文本
    """
    settings = get_settings()

    if settings.asr_provider == "mock":
        # 模拟识别延迟 0.5 秒
        import asyncio
        await asyncio.sleep(0.3)
        return "帮我取个快递，菜鸟的，送到宿舍"

    # 真实实现（腾讯云 ASR）留空，后面接
    # 参考腾讯云 Python SDK：https://github.com/TencentCloud/tencentcloud-sdk-python
    raise NotImplementedError("ASR real implementation not done yet")
```

### 3.12 core/session_manager.py — 会话历史

```python
"""
会话历史管理
MVP: 内存 dict
后期: 换成 Redis
"""
from typing import List, Dict
from collections import defaultdict
import threading


class SessionManager:
    def __init__(self, max_messages_per_session: int = 20):
        self._sessions: Dict[str, List[Dict]] = defaultdict(list)
        self._lock = threading.Lock()
        self._max_messages = max_messages_per_session

    def add(self, session_id: str, role: str, content: str):
        with self._lock:
            self._sessions[session_id].append({
                "role": role,
                "content": content
            })
            # 裁剪：只留最近 N 条
            history = self._sessions[session_id]
            if len(history) > self._max_messages:
                self._sessions[session_id] = history[-self._max_messages:]

    def get(self, session_id: str) -> List[Dict]:
        with self._lock:
            return list(self._sessions.get(session_id, []))

    def clear(self, session_id: str):
        with self._lock:
            self._sessions.pop(session_id, None)

    def count_sessions(self) -> int:
        with self._lock:
            return len(self._sessions)


# 单例
session_manager = SessionManager()
```

### 3.13 app.py — FastAPI 入口

```python
"""
校园跑腿 AI 服务入口
启动: uvicorn app:app --host 0.0.0.0 --port 8081 --reload
"""
from fastapi import FastAPI, HTTPException, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware

from models.schemas import AiChatReq, AiChatResp, AsrResp
from services.llm_service import chat as llm_chat
from services.intent_parser import build_system_prompt, parse_llm_output
from services.station_client import fetch_stations
from services.asr_service import speech_to_text
from core.session_manager import session_manager


app = FastAPI(
    title="校园跑腿 AI 服务",
    version="v0.1",
    description="独立的 Python AI 后端，为小程序 AI 下单提供 LLM 对话、语音识别、意图解析"
)

# CORS（开发期允许小程序调）
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
async def health():
    stations = await fetch_stations()
    return {
        "status": "ok",
        "sessions_count": session_manager.count_sessions(),
        "stations_count": len(stations)
    }


@app.post("/api/ai/chat", response_model=AiChatResp)
async def ai_chat(req: AiChatReq):
    """AI 对话：接收自然语言 → LLM 解析 → 返回追问或结构化订单"""

    # 1. 查驿站列表（从 Java 主服务拉）
    stations = await fetch_stations()

    # 2. 组装系统 Prompt
    system_prompt = build_system_prompt(stations, req.last_address)

    # 3. 取会话历史
    history = session_manager.get(req.session_id)

    # 4. 调 LLM
    try:
        raw = await llm_chat(system_prompt, history, req.message)
    except Exception as e:
        print(f"[ai_chat] LLM call failed: {e}")
        raise HTTPException(status_code=500, detail=f"AI 服务暂时不可用: {str(e)}")

    # 5. 解析返回
    resp = parse_llm_output(raw)

    # 6. 更新会话历史
    session_manager.add(req.session_id, "user", req.message)
    session_manager.add(req.session_id, "assistant", raw)

    return resp


@app.post("/api/ai/asr", response_model=AsrResp)
async def ai_asr(audio: UploadFile = File(...)):
    """语音转文字"""
    audio_bytes = await audio.read()
    if not audio_bytes:
        raise HTTPException(status_code=400, detail="音频文件为空")

    text = await speech_to_text(audio_bytes)
    return AsrResp(text=text, duration=0.0)
```

### 3.14 启动 & 部署

```bash
# 开发期
cd /Users/chuangyang/project/ai-order
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env   # 填你的 DEEPSEEK_API_KEY
uvicorn app:app --host 0.0.0.0 --port 8081 --reload
```

启动后浏览器打开 `http://localhost:8081/docs` 可以看到自动生成的 Swagger 文档，直接在页面上调试接口。

### 3.15 和 Java 主服务的依赖关系

Python AI 服务只依赖 Java 主服务**一个接口**：

| Python 调 Java | 频率 | Java 是否需要鉴权 |
|----------------|------|-------------------|
| `GET /api/stations` | 每次 chat 请求 | **不需要**（现在也不需要，StationController 没加 AuthInterceptor） |

Python AI 服务**不调** Java 的 `POST /api/orders`。下单由**小程序前端**直接调 Java，Python 只负责返回 intent JSON。

---

## 四、前端设计

### 4.1 API 地址调整

现有 `utils/api.js` 里 `BASE_URL = 'http://localhost:8080/api'` 是 Java 主服务。AI 服务跑在 8081。

做法：`utils/api.js` 里保留 `BASE_URL`（Java），新增 AI 相关函数用独立的 `AI_BASE_URL`。

```javascript
// utils/api.js 末尾新增

const AI_BASE_URL = 'http://localhost:8081/api';

/**
 * AI 对话
 */
aiChat(message, sessionId, lastAddress) {
  return new Promise((resolve, reject) => {
    wx.request({
      url: AI_BASE_URL + '/ai/chat',
      method: 'POST',
      data: {
        message,
        session_id: sessionId,
        last_address: lastAddress || ''
      },
      success: res => {
        if (res.statusCode === 200 && res.data && res.data.reply !== undefined) {
          resolve(res.data);   // Python AI 服务直接返回 AiChatResp 结构
        } else {
          reject(res.data || { msg: 'AI 请求失败' });
        }
      },
      fail: reject
    });
  });
},

/**
 * AI 语音转文字
 */
aiAsr(tempFilePath) {
  const url = AI_BASE_URL + '/ai/asr';
  return new Promise((resolve, reject) => {
    wx.uploadFile({
      url,
      filePath: tempFilePath,
      name: 'audio',
      success: res => {
        const body = JSON.parse(res.data);
        if (body.text) {
          resolve(body);
        } else {
          reject(body);
        }
      },
      fail: reject
    });
  });
}
```

### 4.2 Python 返回格式 vs 前端现有格式

Python 返回的 `AiIntent` 和前端传给 Java 的 `CreateOrderReq` **字段完全同名**（stationId / stationName / stationAddr / address / note / packages[].code 等）。前端拿到 intent 后，直接把 `intent` 里的字段 + `intent.price` 组装一下就能给 Java：

```javascript
// ai-order.js 里确认支付按钮的处理
async function handleConfirmPay() {
  const intent = this.data.currentOrder;  // 就是 Python 返回的 intent

  const req = {
    stationId: intent.stationId,
    stationName: intent.stationName,
    stationAddr: intent.stationAddr,
    address: intent.address,
    note: intent.note || '',
    total: intent.price,                  // 直接用 intent.price
    packages: intent.packages.map(p => ({
      express: p.express,
      code: p.code,
      tail: p.tail,
      ptype: p.ptype,
      price: p.price,
      name: p.name
    }))
  };

  await api.createOrder(req);   // 复用现有 Java 接口
}
```

### 4.3 页面设计（和 v0.1 文档一致，不变）

#### 整体布局

```
┌─────────────────────────────────────────┐
│  🤖 AI 帮你跑腿              [重新说 ×] │  ← 顶部导航栏
├─────────────────────────────────────────┤
│                                         │
│  ┌─────────────────────────────────┐   │
│  │  🤖 👋 你好！                     │   │
│  │     说一句话就能帮你下单～        │   │
│  │                                 │   │
│  │     [帮我取快递] [帮我送文件]     │   │
│  │     [跟上次一样]                  │   │
│  └─────────────────────────────────┘   │
│                                         │
│  ┌─────────────────────────────────┐   │
│  │ 👤 帮我取个快递，菜鸟的，         │   │  ← 用户消息（右对齐）
│  │    送到西区5号楼302              │   │
│  └─────────────────────────────────┘   │
│                                         │
│  ┌─────────────────────────────────┐   │
│  │ 🤖 好的～还需要取件码和手机尾号   │   │  ← AI 追问（complete=false）
│  └─────────────────────────────────┘   │
│                                         │
│  ┌─────────────────────────────────┐   │
│  │ 🤖 📦 菜鸟驿站 → 西区5号楼302    │   │
│  │    中包裹 ¥5       [改]          │   │  ← 订单卡片（complete=true）
│  │    取件码: 6-2-3021 [改]          │   │
│  │    尾号: 8888        [改]         │   │
│  │    ─────────────────────        │   │
│  │    💰 总计 ¥5                     │   │
│  │    [✅ 确认支付 ¥5]               │   │
│  └─────────────────────────────────┘   │
│                                         │
├─────────────────────────────────────────┤
│  🎤 按住说话     ────── 或 ──────      │
│  [⌨️ 输入消息...        发送 →]        │
└─────────────────────────────────────────┘
```

#### 页面文件清单（全在 `todo/client/pages/ai-order/`）

| 文件 | 职责 | 大小估算 |
|------|------|---------|
| `ai-order.wxml` | 气泡列表 + 订单卡片 + 底部输入区 | ~150 行 |
| `ai-order.wxss` | 橙色主题，和全局一致 | ~200 行 |
| `ai-order.js` | 录音、对话、API、卡片渲染、编辑、支付 | ~400 行 |
| `ai-order.json` | 配置 | ~5 行 |

#### 语音输入（长按录音）

```
用户手指按下 🎤 按钮
  │
  ▼
按钮变红 + 显示录音时长 + 声波动画
  │
  ├─ 松手正常发送 ──▶ recorderManager.stop() → uploadFile /api/ai/asr
  │                   → 拿到 text 后自动调 /api/ai/chat
  │
  └─ 上滑超 100rpx 松开 ──▶ 取消，Toast 提示
```

小程序代码要点（`ai-order.js`）：

```javascript
const recorderManager = wx.getRecorderManager();

data: {
  recording: false,
  slideToCancel: false,
  startY: 0,
  inputValue: '',
  sessionId: '',
  messages: [],
  currentOrder: null,
  showQuickReplies: true
},

onLoad() {
  // 生成 sessionId
  this.setData({
    sessionId: 'sess_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8)
  });
  // 初始化欢迎消息
  this.addMessage({ role: 'ai', type: 'text', content: '你好！说一句话就能帮你下单～' });
},

handleSend() {
  const text = this.data.inputValue.trim();
  if (!text) return;
  this.setData({ inputValue: '' });
  this.addMessage({ role: 'user', type: 'text', content: text });
  this.callAiChat(text);
},

async callAiChat(text) {
  this.addMessage({ role: 'ai', type: 'loading', content: '' });
  try {
    const addr = store.get('lastAddress', '');
    const resp = await api.aiChat(text, this.data.sessionId, addr);
    this.removeLastLoading();
    if (resp.complete && resp.intent) {
      this.setData({ currentOrder: resp.intent });
      this.addMessage({ role: 'ai', type: 'card', content: resp.reply, intent: resp.intent });
    } else {
      this.addMessage({ role: 'ai', type: 'text', content: resp.reply });
    }
  } catch (e) {
    this.removeLastLoading();
    this.addMessage({ role: 'ai', type: 'text', content: 'AI 暂时休息了，用发任务页下单吧' });
  }
},

async handleConfirmPay() {
  const intent = this.data.currentOrder;
  const req = {
    stationId: intent.stationId,
    stationName: intent.stationName,
    stationAddr: intent.stationAddr,
    address: intent.address,
    note: intent.note || '',
    total: intent.price,
    packages: intent.packages.map(p => ({
      express: p.express, code: p.code, tail: p.tail,
      ptype: p.ptype, price: p.price, name: p.name
    }))
  };
  wx.showModal({
    title: '确认支付 ¥' + intent.price,
    content: '发布跑腿需求',
    confirmText: '确认支付',
    success: async (r) => {
      if (!r.confirm) return;
      wx.showLoading({ title: '发布中...' });
      try {
        await api.createOrder(req);
        wx.hideLoading();
        wx.showToast({ title: '发布成功！', icon: 'success' });
        setTimeout(() => wx.switchTab({ url: '/pages/my-orders/my-orders' }), 800);
      } catch (e) {
        wx.hideLoading();
        wx.showToast({ title: (e && e.msg) || '发布失败', icon: 'none' });
      }
    }
  });
}
```

#### 字段编辑交互

卡片里每个 `[改]` 按钮点击 → 不同方式：

| 字段 | 编辑方式 |
|------|---------|
| 驿站 | `wx.showActionSheet`，列出所有驿站 |
| 送达地址 | `wx.showModal` + editable 输入框 |
| 包裹类型 | 四个胶囊按钮（小/中/大/急），改了自动重算价格 |
| 取件码 | `wx.showModal` 输入框 |
| 手机尾号 | `wx.showModal` 输入框（4 位数字校验） |

编辑后：**前端直接改本地 currentOrder 对象，不调后端**（定价固定，前端自己算）。

---

## 五、Java 主服务改动（零）

**一行代码不改**。

依赖项只有 StationController 的 `GET /api/stations`，这个接口已经存在且无鉴权（AuthInterceptor 没有拦截它）。

如果后续需要鉴权，在 `auth.exclude-paths` 里加一行 `/api/stations` 就行，当前不需要动。

---

## 六、异常场景

| # | 场景 | 期望行为 |
|---|------|---------|
| 1 | Python AI 服务挂了 | 前端 5 秒超时 → Toast "AI 暂时休息了"，引导用发任务页 |
| 2 | LLM 返回不可解析 JSON | `parse_llm_output` 容错 → 返回 complete=false，reply="没太听懂" |
| 3 | LLM 幻觉，编了个不存在的驿站 | Prompt 里给了真实驿站列表 + 后端二次校验（后续可加），前端卡片可改 |
| 4 | Java 主服务挂了，`/api/stations` 调不通 | `station_client.fetch_stations()` 返回空列表，AI 仍然工作（只是不知道有哪些驿站，会追问） |
| 5 | 语音录音被来电打断 | recorderManager.onStop 正常触发，不崩溃 |
| 6 | 录音文件过大（>10MB） | 小程序端限制 60 秒录音，基本不会超 |
| 7 | 用户没登录进入 AI 页面 | 前端 requireLogin()（和 publish 页一样），跳登录 |
| 8 | sessionId 冲突 | 前端生成规则：`sess_时间戳_6位随机`，碰撞率可忽略 |
| 9 | 并发请求 | 前端防抖 500ms，Python 单进程够⽤ |
| 10 | Python 内存泄漏 | SessionManager 限制每个 session 最多 20 条，单进程内存可预测 |

---

## 七、验收标准

| # | 验收项 | 怎么测 |
|---|--------|--------|
| 1 | TabBar 正确显示 | 发单用户看到 4 tab（AI 下单排第一）；跑腿员 3 tab，无 AI |
| 2 | Python AI 服务启动 | `curl http://localhost:8081/api/health` 返回 ok |
| 3 | Java 主服务独立启动 | `curl http://localhost:8080/api/stations` 返回驿站列表 |
| 4 | 文字对话端到端 | 输入"帮我取快递"→ AI 追问 → 补齐 → 卡片 → 确认支付 → 我的单里出现新订单 |
| 5 | 语音对话端到端 | 按住录音说话 → ASR mock 返回文字 → 后续同上 |
| 6 | 复用 Java 订单创建 | AI 下单的订单，在 Java 主服务 `GET /api/orders/mine?role=user` 能查到，状态机正常流转 |
| 7 | 字段编辑 | 卡片点 [改] → 改驿站 → 价格不变 → 仍能下单 |
| 8 | 重新说 | 点顶部 [重新说 ×] → 对话清空 → sessionId 刷新 → 快捷指令重新出现 |
| 9 | Java 服务挂了 AI 还能工作 | 停 Java → AI 说"我还需要你告诉我驿站名称" → 手动输入也能继续 |
| 10 | Python 服务挂了前端引导 | 停 Python → 调 AI 接口超时 → Toast "AI 暂时休息了" |

---

## 八、工作量估算

| # | 任务 | 负责端 | 预估 |
|---|------|--------|------|
| **Python AI 服务** | | | |
| 1 | requirements.txt + .env + config.py | Python | 0.1 天 |
| 2 | models/schemas.py（Pydantic 模型） | Python | 0.2 天 |
| 3 | core/session_manager.py | Python | 0.2 天 |
| 4 | services/station_client.py | Python | 0.2 天 |
| 5 | services/llm_service.py | Python | 0.5 天 |
| 6 | services/intent_parser.py（Prompt 组装 + JSON 解析 + 容错） | Python | 1 天 |
| 7 | services/asr_service.py（MVP mock） | Python | 0.3 天 |
| 8 | app.py（FastAPI 路由） | Python | 0.5 天 |
| | **Python 小计** | | **约 3 天** |
| **小程序前端** | | | |
| 9 | TabBar 改造 + app.json | 前端 | 0.5 天 |
| 10 | utils/api.js 新增 aiChat + aiAsr | 前端 | 0.3 天 |
| 11 | ai-order.wxml + .wxss（气泡 + 卡片 + 输入区） | 前端 | 1 天 |
| 12 | ai-order.js（录音 + 对话 + 卡片渲染） | 前端 | 1.5 天 |
| 13 | 字段编辑交互 | 前端 | 1 天 |
| 14 | 确认支付（组装 CreateOrderReq） | 前端 | 0.5 天 |
| | **前端小计** | | **约 4.8 天** |
| **联调测试** | | | |
| 15 | 全链路联调 + 异常场景覆盖 | 全栈 | 1.5 天 |
| | **总计** | | **约 9 人日** |

可以并行：Python 和前端同时开工（前端用 mock 数据先把页面跑起来），最后联调。实际总耗时可压缩到 **5-6 个工作日**。

---

## 九、后续迭代

| 版本 | 功能 |
|------|------|
| v0.2 | TTS 语音播报、腾讯云 ASR 真接入、订单卡片一键改价格、代买饭品类 |
| v0.3 | AI 智能派单（跑腿员端 AI 抢单）、路线导航建议、用户行为学习 |
| v1.0 | 会话历史换 Redis、多品类（代排队/代送文件）、定时预约下单 |
| v2.0 | Python AI 服务抽成 MCP Server，支持外部 Agent（豆包/扣子/Manus）直接调用校园跑腿运力（对标 UU 跑腿 AI 开放平台） |

---

## 附录

### A. 两个后端的端口 & API 对比

| | Java 主服务 | Python AI 服务 |
|---|---|---|
| 端口 | 8080 | 8081 |
| 框架 | Spring Boot 3.2 | FastAPI |
| 语言 | Java 17 | Python 3.11+ |
| 订单 | ✅ `POST /api/orders` | ❌ |
| 驿站列表 | ✅ `GET /api/stations` | ✅ 内部调 Java 的 |
| AI 对话 | ❌ | ✅ `POST /api/ai/chat` |
| 语音转文字 | ❌ | ✅ `POST /api/ai/asr` |
| 健康检查 | - | ✅ `GET /api/health` |

### B. 数据流图

```
                ┌──────────────┐
                │   微信小程序  │
                └──────┬───────┘
                       │
           ┌───────────┴───────────┐
           │                       │
           ▼                       ▼
   ① 文字/语音 ──────────▶ ② 订单下单
   POST /api/ai/chat        POST /api/orders
   POST /api/ai/asr         GET /api/orders/*
           │                       │
           ▼                       ▼
   ┌──────────────┐         ┌──────────────┐
   │ Python AI    │         │ Java 主服务   │
   │ :8081        │         │ :8080        │
   └──────┬───────┘         └──────────────┘
          │
          │ 内部调用
          ▼
   GET /api/stations ──────────▶ Java 主服务
   （拉驿站列表进 Prompt）
```

### C. 颜色规范

| 用途 | 色值 |
|------|------|
| AI tab 选中 | `#ff6b35`（同主色） |
| AI tab 未选中 | `#9ca0a6` |
| AI 气泡背景 | `#f0f1f3` |
| 用户气泡背景 | `#ff6b35` |
| 订单卡片边框 | `#e8eaed` |
| 订单卡片主按钮 | `#ff6b35` |
| 录音中红色 | `#c62828` |
| 全局背景 | `#f5f6f8` |

### D. Prompt 完整输出格式说明

LLM 被强制要求输出 JSON，格式：

```json
{
  "reply": "给用户看的话（追问或确认）",
  "stationId": "从驿站列表里选的 id，不确定就空字符串",
  "stationName": "驿站名称",
  "stationAddr": "驿站地址",
  "address": "送达地址",
  "note": "备注",
  "ptype": "small|mid|big|urgent",
  "packages": [
    { "express": "快递公司", "code": "取件码", "tail": "手机尾号4位", "ptype": "small", "price": 3, "name": "物品名" }
  ],
  "complete": true
}
```

Python 端 `intent_parser.py` 负责解析这个 JSON + 容错 + 二次校验必要字段。

### E. 风险 & 对策

| 风险 | 概率 | 影响 | 对策 |
|------|------|------|------|
| LLM 幻觉 | 中 | 用户困惑 | ① Prompt 给真实驿站列表；② 结构化字段二次校验；③ 前端有 [改] 按钮 |
| Python 和 Java 驿站数据不一致 | 极低 | AI 解析出的 stationId 不存在 | Python 每次 chat 都实时从 Java 拉，不缓存 |
| 两个后端运维成本 | 低 | 要维护两套 | Python 是纯 AI 逻辑，改动只在 AI 模块，互不影响 |
| Python 服务挂了 | 低 | AI 下单不可用 | 前端自动降级，Toast 引导用发任务页 |
| DeepSeek 成本 | 低 | 钱包 | ¥1/M tokens，MVP 一天几十块 |
