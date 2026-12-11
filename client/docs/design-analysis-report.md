# 校园跑腿小程序 · 全面设计分析报告

> 分析日期：2026-12-11
> 分析范围：UI 设计 · 功能设计 · 操作简洁性三大维度
> 评估基准：当前代码实现 vs 同类优秀产品基线

---

## 总览

| 维度 | 得分 | 一句话评价 |
|------|------|-----------|
| UI 设计 | ★★★★☆ (78/100) | 设计系统扎实，但页面内存在大量硬编码偏离 |
| 功能设计 | ★★★☆☆ (65/100) | 核心链路完整，边界能力和管理端缺失 |
| 操作简洁性 | ★★★☆☆ (62/100) | 新手引导空白，高频操作仍有优化空间 |

---

## 一、UI 设计分析

### 1.1 视觉风格一致性

#### ✅ 做得好的地方

1. **全局设计 Token 体系完善**（[app.wxss](file:///Users/chuangyang/project/todo/client/app.wxss)）
   - 定义了 30+ CSS 变量，覆盖品牌色、功能色、中性色、间距、圆角、阴影、字体
   - Vant 组件库主题覆盖完整（`--van-primary-color` 等）
   - 所有变量命名清晰（`--color-primary-light`、`--space-lg`、`--radius-md`）

2. **品牌靛蓝渐变统一应用**
   - 登录页 Hero、发单页 Hero、个人中心 Hero、订单详情头部、收入卡片，全部使用 `#6366f1 → #4f46e5 → #4338ca` 三段渐变
   - 各 Hero 区块的装饰圆圈 `::before/::after` 模式保持一致

3. **图标系统**（[icons.js](file:///Users/chuangyang/project/todo/client/utils/icons.js)）
   - 所有图标为内联 base64 SVG，支持动态换色
   - 每个图标有 gray/orange/green/red 四套变体，覆盖不同语义场景

#### ⚠️ 存在的问题

**问题 U1-1：硬编码颜色大量散落在页面内（P0 · 高优先级）**

虽然定义了 30+ CSS 变量，但大部分页面没有严格遵守，存在严重的"两套体系并行"：

| 文件 | 硬编码示例 | 应使用的变量 |
|------|-----------|-------------|
| [publish.wxss:5](file:///Users/chuangyang/project/todo/client/pages/publish/publish.wxss#L5) | `padding-bottom: calc(200rpx + env(safe-area-inset-bottom))` | `var(--tab-bar-height)` + `var(--safe-bottom)` |
| [publish.wxss:262-263](file:///Users/chuangyang/project/todo/client/pages/publish/publish.wxss#L262) | `bottom: calc(0 + env(safe-area-inset-bottom))` / `bottom: var(--tab-bar-height)` | 统一 sticky-bar 类 |
| [pending.wxss:12](file:///Users/chuangyang/project/todo/client/pages/pending/pending.wxss#L12) | `color: #6b7280` | `var(--text-tertiary)` |
| [pending.wxss:59](file:///Users/chuangyang/project/todo/client/pages/pending/pending.wxss#L59) | `#7FA97A, #5d8a58`（btn-accept 渐变） | `--color-success` + `--color-success-dark` |
| [my-orders.wxss:16](file:///Users/chuangyang/project/todo/client/pages/my-orders/my-orders.wxss#L16) | `color: #1f2937` | `var(--text-primary)` |
| [profile.wxss:129](file:///Users/chuangyang/project/todo/client/pages/profile/profile.wxss#L129) | `color: #1f2937` / `color: #6b7280` | CSS 变量 |
| [profile.wxss:248](file:///Users/chuangyang/project/todo/client/pages/profile/profile.wxss#L248) | `border-bottom: 2rpx solid #f3f4f6` | `var(--border-light)` |
| [login.wxss:16-17](file:///Users/chuangyang/project/todo/client/pages/login/login.wxss#L16) | `background: #fff` / `color: #4f46e5` | CSS 变量 |

**问题 U1-2：全局样式被页面重复定义（P1 · 中优先级）**

多个页面重复定义了全局已有的类，造成样式膨胀和维护困难：

- `.section-label` — app.wxss 已有，pending.wxss 又写了一遍（padding 不同）
- `.page-header / .page-title / .page-sub` — app.wxss 已有，my-orders.wxss 又写一遍
- `.sticky-bar` — app.wxss 已有 `.sticky-bar` / `.sticky-bar--with-tabbar`，但 publish.wxss 又写了 `.publish-sticky`（padding-bottom 逻辑自己算，tab-bar-height 引用的方式不统一）
- `.i-md` — 登录页单独定义了 `.i-md`，覆盖了全局的，导致同名字类行为不一致

**问题 U1-3：各页面底部安全区 padding 不统一（P1 · 中优先级）**

| 页面 | padding-bottom 值 | 问题 |
|------|-----------------|------|
| publish.wxss | `calc(200rpx + env(safe-area-inset-bottom))` | 写死 200rpx |
| pending.wxss | `calc(140rpx + env(safe-area-inset-bottom))` | 写死 140rpx |
| my-orders.wxss | `calc(140rpx + env(safe-area-inset-bottom))` | 同上 |
| profile.wxss | `calc(120rpx + env(safe-area-inset-bottom))` | 同上 |
| app.wxss `.page` | `calc(var(--tab-bar-height) + var(--safe-bottom) + 40rpx)` | 正确做法 |

页面没有使用全局 `.page` 类，而是自行计算，tab-bar-height（100rpx）+ 操作栏高度导致实际数值各不相同。

### 1.2 布局结构规范性

#### ⚠️ 问题 U2-1：TabBar 高度管理方式混乱（P1）

自定义 TabBar 本身高度是 `110rpx`（[custom-tab-bar/index.wxss:14](file:///Users/chuangyang/project/todo/client/custom-tab-bar/index.wxss#L14)），但全局变量 `--tab-bar-height` 定义为 `100rpx`，存在 10rpx 不一致。Sticky 操作栏引用 `var(--tab-bar-height)` 定位，可能导致遮盖或留白。

#### ⚠️ 问题 U2-2：页面内无空状态引导设计（P2）

所有空状态直接用 `van-empty` 默认样式，没有品牌化的空状态：
- 大厅无订单时、我的订单无数据时、个人中心未登录时
- 登录页是唯一有完整 Hero 设计的页面

### 1.3 组件复用性

#### ❌ 问题 U3-1：没有使用小程序自定义组件（P1 · 中优先级）

项目把所有可复用结构都写成了 CSS class，而不是小程序自定义组件：

| 应该抽成组件的结构 | 当前做法 | 页面分布 |
|------------------|---------|---------|
| 订单卡片（order-card） | 纯 CSS | pending、my-orders（两处） |
| 卡片容器 + 标题 | 纯 CSS `.card` + `.card-title` | 7 个页面都在用 |
| 信息行（label + value） | 纯 CSS `.input-row` / `.info-row` | publish、detail、legal |
| Sticky 底部操作栏 | 各页自写 | publish、detail |
| Hero 区块 | 各页独立 | publish、login、profile（结构相似但不共用） |

**影响**：
- 改一个视觉规则需要在多个 CSS 文件里同步
- WXML 模板重复（如 `<view class="card-title"><image class="icon" src="..." /><text>...</text></view>` 出现了 10+ 次）
- 无法封装组件内部逻辑（如卡片的折叠、动效）

#### ⚠️ 问题 U3-2：工具类选择器优先级不够（P2）

全局工具类 `.truncate`、`.text-center`、`.flex-1` 等直接挂在 app.wxss，某些页面的局部样式可能覆盖它们。没有使用 BEM 或更高优先级策略。

### 1.4 响应式适配

#### ✅ 做得好的地方

- 全站使用 `rpx` 单位，自动适配不同屏幕宽度
- Sticky bar、底部安全区都考虑了 `env(safe-area-inset-bottom)`
- Vant 组件本身自带响应式

#### ⚠️ 问题 U4-1：固定栅格在极端屏幕下的表现未知（P2）

ETA 时间选择器使用 `width: calc(33.333% - 8rpx)` 三列固定栅格，在 iPhone SE（375px）下可能过窄。

### 1.5 视觉体验专业度

#### ✅ 做得好的地方

- Hero 区块设计有层次感（三层装饰圆圈 + 模糊半透明）
- 订单进度追踪有脉冲动画、状态颜色区分清晰
- 价格数字使用负字间距、加大字重，视觉突出
- 学士帽 logo 用纯 CSS 实现，与品牌色高度融合

#### ⚠️ 问题 U5-1：Hero 装饰元素的 `.deco-3` 用空 view 实现（P2）

[publish.wxml:4](file:///Users/chuangyang/project/todo/client/pages/publish/publish.wxml#L4) 中 `<view class="deco-3"></view>` 是一个空节点，用于定位装饰圆形。虽然 CSS `::before`/`::after` 能解决 publish-hero 和 login-hero，但 `.deco-3` 必须在模板中才能渲染。可以用纯 CSS 方案优化。

---

## 二、功能设计分析

### 2.1 功能模块完整性

#### ✅ 做得好的地方

| 模块 | 覆盖功能 | 完整度 |
|------|---------|--------|
| **发单流程** | 驿站选择、多快递添加、类型定价、地址、ETA、备注、支付确认 | ★★★★☆ |
| **接单大厅** | 派单区、抢单区、派单接受/拒绝、抢单 | ★★★★☆ |
| **我的订单** | 状态 Tab 筛选、角色自动切换、订单列表 | ★★★☆☆ |
| **订单详情** | 5 步进度追踪、角色权限控制、ETA、送达凭证、联系 | ★★★★☆ |
| **个人中心** | 角色切换（跑/用户/管理员）、收入统计、定价表 | ★★★☆☆ |
| **登录** | 微信一键、手机号验证码、开发面板、协议同意 | ★★★★☆ |

#### ❌ 问题 F1-1：管理员角色无对应功能入口（P0 · 高优先级）

[app.js](file:///Users/chuangyang/project/todo/client/app.js) 和 [login.js](file:///Users/chuangyang/project/todo/client/pages/login/login.js) 都定义了 `admin` 角色，profile 页也能切换为管理员视角，但：
- 没有管理员入口页面（后台、数据管理、驿站管理、定价调整）
- profile 的角色切换里也没有 admin 选项（只有 runner/user）
- admin 账号登录后和普通用户表现一样

**问题 F1-2：发单页需要登录才能访问，但 TabBar 里第一个就是发单页（P1 · 中优先级）**

用户第一次打开小程序，点"发单"就弹 `requireLogin` 的 Modal，体验中断。应该：
- 允许未登录用户浏览发单页的表单，但点击"立即发布"时再触发登录
- 或者检测到未登录时默认跳到登录页

**问题 F1-3：真实定位能力缺失（P1 · 中优先级）**

- 驿站选择用 `<picker>` 纯列表，没有地图选点、GPS 定位最近驿站
- ETA 时间完全是人工挑选，没有预估（基于驿站距离 + 类型）

### 2.2 功能逻辑合理性

#### ⚠️ 问题 F2-1：联系电话只展示不拨打（P1 · 中优先级）

[detail.js:291-302](file:///Users/chuangyang/project/todo/client/pages/detail/detail.js#L291) 的 `callRunner` 方法用 `wx.showModal` 展示号码，用户需要记住号码、退出小程序、手动拨号。应该用 `wx.makePhoneCall` 直接唤起拨号面板。

```js
// 当前（差）：
wx.showModal({ title: '拨打 ' + targetName, content: '手机：' + targetPhone });

// 应该（好）：
wx.makePhoneCall({ phoneNumber: targetPhone });
```

**问题 F2-2：抢单失败无用户反馈（P1）**

[pending.js:75-78](file:///Users/chuangyang/project/todo/client/pages/pending/pending.js#L75) 抢单失败时只在 `e.code !== 401` 时提示。如果是并发抢单（别人刚好抢先了），后端返回的错误码可能不是 401，用户也不会看到任何提示，只看到 toast 闪过的"抢单失败"。

**问题 F2-3：登录状态与 TabBar 联动不够（P1）**

- pending / my-orders / profile 三个页面在未登录时显示 `van-empty` + 登录按钮，然后 `getTabBar().refresh()`
- 但 TabBar 自身没有登录/未登录的视觉区分（如未登录时灰色化"大厅"和"订单"）
- publish 页发单失败/支付失败后自动跳"我的订单"，但未登录时这个跳转没有考虑

### 2.3 业务流程顺畅度

#### ✅ 做得好的地方

订单状态机设计清晰：`pending → accepted → delivering → delivered → completed` + `cancelled`。detail 页根据当前用户角色（runner/publisher）精确决定能显示哪些操作按钮。

#### ⚠️ 问题 F3-1：扫码添加快递是"伪功能"但没有明示（P1 · 中优先级）

[publish.js:221-239](file:///Users/chuangyang/project/todo/client/pages/publish/publish.js#L221) 的 `chooseScan` 方法在点击扫码后：
1. 弹一个 Modal 说"模拟扫码识别"
2. 用户确认后，随机生成 SF 开头的取件码、默认尾号、"运动鞋鞋盒"

**问题**：用户如果不注意看 Modal 内容，会以为 OCR 已经可用了。应该更明显地标注"演示版本"或"即将上线"。

**问题 F3-2：没有订单超时和自动取消机制（P1）**

- pending 订单如果 30 分钟没人抢，会不会自动关闭？代码里没有体现
- accepted 订单如果跑腿员 1 小时没取件，发单人能否重新发单？没有入口
- cancelled 订单没有自动退款流程（只在详情页显示 "已冻结"）

**问题 F3-3：订单无法转单（P2）**

跑腿员接到单后如果无法完成（生病、有事），没有转单给其他跑腿员的路径。

### 2.4 功能边界清晰度

#### ✅ 做得好的地方

- 每个页面只关注一个职责（发单、大厅、订单、详情、个人中心）
- 取件码加密只在跑腿员可见（detail.wxml 第 58-76 行有角色判断）
- 派单 vs 抢单两种模式在大厅页明确分区显示

#### ⚠️ 问题 F4-1：角色切换是开发功能，在生产环境可见（P0 · 高优先级）

[profile.wxml:87-88](file:///Users/chuangyang/project/todo/client/pages/profile/profile.wxml#L87) 明确写着"开发：切换为跑腿员视角"，对所有用户可见。应该：
- 只在非 release 环境显示（类似登录页的"测试账号"入口做法）
- 或者彻底隐藏，做真正的角色注册/申请流程

**问题 F4-2：定价策略硬编码在 app.js（P2）**

```js
pricing: { small: 3, mid: 5, big: 10, urgent: 15 }
```

定价是平台统一定价，但：
- 不能动态调整（如节假日加价）
- 没有急件加价逻辑（标注 ¥15+ 但只是基础价）
- 没有驿站距离系数

### 2.5 用户需求匹配度

#### ❌ 问题 F5-1：缺少发单用户和跑腿员之间的即时通讯（P0 · 高优先级）

当前场景：
- 发单人想告诉跑腿员"我宿舍在 5 号楼东边、上楼要刷卡" — 没有聊天，只能靠备注
- 跑腿员想告诉发单人"驿站排队人多，稍晚" — 没有即时通知
- 发单人想取消订单但跑腿员已经去驿站了 — 没有实时反馈

建议最低方案：添加"发消息"按钮，调起微信模板消息或内置简单 IM。

**问题 F5-2：缺少订单评价系统（P1）**

发单人完成订单后无法评价跑腿员的服务质量（速度、态度、是否有损坏），跑腿员也没有用户评价驱动。

---

## 三、操作简洁性分析

### 3.1 用户操作路径长度

#### ✅ 做得好的地方

- 发单主路径短：选驿站 → 加快递 → 填地址 → 立即发布（3 步完成）
- ETA 选择器是纯视觉选择，不用手动输入日期时间
- 默认手机尾号自动填充，省去了常见的重复输入

#### ❌ 问题 O1-1：添加快递路径过深（P1 · 中优先级）

手动添加一个快递需要：
1. 点击"添加快递" → 弹出 Sheet
2. 选择快递公司 chip（默认第一个，可跳过）
3. 输入取件码
4. 输入手机尾号（有默认值，可跳过）
5. 可选输入备注名
6. 选择包裹类型（默认 small，可跳过）
7. 点击"确认添加"

虽然 2/4/6 有默认值，但取件码（3）是必填且无跳过。如果用户要发 3 个快递，要重复这套流程 3 次。

**优化建议**：
- 历史快递记忆：自动识别"最近发过的快递"作为快捷入口
- 批量添加：输入多个取件码用逗号分隔，批量生成快递卡片
- 复制已有卡片：在已添加的快递卡片上加"复制"按钮，复制后改取件码即可

**问题 O1-2：发单成功后跳"我的订单"而非详情页（P2）**

[publish.js:345](file:///Users/chuangyang/project/todo/client/pages/publish/publish.js#L345) 成功后：
```js
wx.switchTab({ url: '/pages/my-orders/my-orders' });
```
用户想看到自己刚发的单在列表里找，不如直接跳转到新单详情。

### 3.2 交互步骤繁琐程度

#### ⚠️ 问题 O2-1：协议同意状态下的按钮反馈不明确（P1 · 中优先级）

登录页：
- 微信登录按钮始终可点击（无 disabled 状态）
- 点击后才 toast "请先同意用户协议"
- 建议：未同意时按钮置灰 + 视觉暗示（当前用了 `is-disabled` 类但触发条件是 `agreed`，模板里没传这个类）

```xml
<!-- 当前：is-disabled 类存在但没有绑定 agreed 状态 -->
<view class="btn-login-primary {{agreed ? '' : 'is-disabled'}}" ...>
```
✅ 实际上模板里绑定了，让我再看看... 好的确实绑定了，那按钮置灰是有的。但手机号登录的 submit 按钮用的是 Vant button 的 `disabled="{{!canLogin || !agreed || loggingIn}}"`，处理得更好。所以微信登录按钮在未同意时视觉置灰了，但点击后仍会触发 `onWechatLogin` → 里面有 `if (!this.data.agreed)` 兜底。

**真正的问题**：微信登录按钮点击时的代码兜底和手机号登录的按钮 disabled 双保险，两种登录方式体验不一致。

**问题 O2-2：取消订单需要 3 次确认（P2）**

1. 点击底部"取消订单"按钮
2. Modal 确认"确定取消这个订单吗？"
3. 有已付款的话还有 "确认取消并退款 ¥XX"

3 次确认确实稳妥，但对于低风险操作（订单还未被接单时取消），可以简化为 1 次确认。

### 3.3 新手引导有效性

#### ❌ 问题 O3-1：没有任何新手引导（P0 · 高优先级）

整个应用没有：
- 首次打开的使用指南
- 发单页字段 placeholder 之外的说明性文字（如 "驿站选最近的、地址写宿舍号"）
- 抢单页空状态时的"如何成为跑腿员"指引
- 角色发现路径（新用户不知道自己默认是发单用户，也不知道能切跑腿员）

对比：美团/饿了么/闪送首次打开都会有引导浮层或视频。

**问题 O3-2：核心功能没有 tooltip/问号说明（P2）**

- "急件"为什么加价？区别是什么？没有问号图标
- ETA 时间怎么算出来的？"立即送达"实际上可能要 60 分钟
- "派单给我"和"可抢单"有什么区别？新手不知道

### 3.4 常见操作便捷性

#### ⚠️ 问题 O4-1：没有"一键重发"功能（P1 · 中优先级）

用户经常重复发类似订单（同一驿站、同一地址、不同快递），但当前每次都要重新全部填写。应该：
- 已完成订单卡片上加"再次发单"按钮
- 或在发单页顶部显示"最近发过的地址/驿站"快速选择

**问题 O4-2：没有收藏常用驿站和地址（P2）**

每次发单驿站从 picker 选，地址也每次手动填。校园场景下用户的驿站和地址相对固定，应该支持收藏。

**问题 O4-3：价格展示不一致（P2）**

| 位置 | 价格样式 |
|------|---------|
| 发单 Sticky 栏 | 大字号 primary 色 |
| 发单底部"已冻结" | 普通 gray |
| 订单详情头部 | 超大粗体（56rpx, font-weight:800） |
| 订单详情快递清单 | 小号（26rpx） |
| 大厅卡片 | 3xl 粗体 |

同一个订单的总价在不同页面的视觉权重不同，容易造成误解（尤其冻结 vs 实际收入）。

### 3.5 用户学习成本

#### ✅ 做得好的地方

- 设计语言直观：学士帽 logo 直接传达"校园跑腿"
- 定价透明：发单时就能自动算出总价
- 订单状态时间轴可视化，一目了然

#### ⚠️ 问题 O5-1：角色切换成本高（P1 · 中优先级）

一个人既是发单人又想当跑腿员，需要：
1. 进"我的"
2. 点"开发：切换为跑腿员视角"
3. 系统自动跳 Tab 到大厅
4. 之后切回来还要走一遍

两个角色的订单列表也不合并，跑腿员看不到自己发的单，发单人看不到自己接的单。应该支持一键切换 + 统一订单列表带角色标签。

---

## 四、优化建议优先级排序

### P0（立即修）

| 编号 | 问题 | 维度 | 改动量 |
|------|------|------|--------|
| U1-1 | 清理硬编码颜色，全部改用 CSS 变量 | UI | 大（50+ 处） |
| F1-1 | 管理员角色要么加功能入口要么移除 | 功能 | 中 |
| F4-1 | 隐藏生产环境的"开发：切换角色"入口 | 功能 | 小 |
| F5-1 | 添加用户↔跑腿员之间的通讯方式（最低：wx.makePhoneCall + 消息模板） | 功能 | 中 |
| O3-1 | 补充新手引导 / 首次打开浮层 | 操作 | 中 |

### P1（近期做）

| 编号 | 问题 | 维度 | 改动量 |
|------|------|------|--------|
| U1-2 | 移除页面重复定义的全局类，统一用 app.wxss | UI | 中 |
| U1-3 | 统一页面底部 padding 计算，使用全局 `.page` 类 | UI | 小 |
| U2-1 | 修复 TabBar 高度变量不一致 | UI | 小 |
| F1-2 | 发单页未登录时的处理优化 | 功能 | 小 |
| F1-3 | 驿站列表增加 GPS 定位排序 | 功能 | 中 |
| F2-1 | callRunner 改用 wx.makePhoneCall | 功能 | 小 |
| F3-1 | 扫码功能标注为演示/即将上线 | 功能 | 小 |
| F3-2 | 增加订单超时自动关闭 + 重新发单入口 | 功能 | 中 |
| O1-1 | 添加快递路径简化（历史快递记忆/批量添加） | 操作 | 中 |
| O4-1 | 已完成订单加"再次发单"按钮 | 操作 | 中 |
| O5-1 | 角色切换优化（一键切换 + 统一订单） | 操作 | 中 |

### P2（后续迭代）

| 编号 | 问题 | 维度 |
|------|------|------|
| U3-1 | 抽小程序自定义组件（order-card、hero、sticky-bar） | UI |
| U2-2 | 各页面空状态品牌化设计 | UI |
| F5-2 | 完成订单后添加评价系统 | 功能 |
| F3-3 | 跑腿员转单功能 | 功能 |
| F4-2 | 定价策略后端化（支持节假日加价） | 功能 |
| O3-2 | 给核心功能加 tooltip/问号说明 | 操作 |
| O4-2 | 收藏常用驿站和地址 | 操作 |
| O4-3 | 统一价格展示样式 | 操作 |

---

## 五、附录：好的实践与亮点

项目有几个设计值得保留并推广到整个产品：

1. **CSS 变量设计 Token 体系** — 已定义完整，只需严格执行
2. **图标 SVG 化 + 四色变体** — 比位图优雅太多
3. **订单时间轴 + 脉冲动画** — 进度可视化非常专业
4. **登录页 Hero 设计** — 三圆圈装饰 + 学士帽 logo + 特性胶囊，品牌感强
5. **角色感知的 UI 差异化** — runner / publisher 在详情页看到的按钮完全不同，逻辑严谨
6. **ETA 选择器** — "立即送达"卡片 + 预约时间栅格，比原生 picker 友好得多

