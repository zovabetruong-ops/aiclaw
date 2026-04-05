# 龙虾 AI 智能体前端 UI 与角色形象设计 v1

## 1. 文档定位

本文件基于 [LOBSTER_AI_AGENT_V1.md](/Users/qq/Documents/openclaw/LOBSTER_AI_AGENT_V1.md)，进一步定义：

- 前端整体 UI 交互结构
- 首页与核心页面的信息架构
- 主龙虾与小龙虾团队的前台表达方式
- 角色身体部位与交互入口的映射
- 龙虾角色的形象设计语言
- 可用于后续实现的视觉、动效、组件和状态规则

本文件目标不是直接替代现有 OpenClaw Control UI，而是提供一套可渐进落地的“角色壳层设计规范”。

## 2. 设计目标

### 2.1 体验目标

新的 UI 应该让用户感受到：

- 自己不是在操作一堆系统 tab，而是在进入一个“龙虾巢穴”
- 自己面对的是一个有统一人格的主龙虾
- 主龙虾背后有一个可见的小龙虾团队在工作
- 每一项能力、任务、记忆、渠道都是可解释的
- 多智能体协作是可见的、可管理的、可培养的

### 2.2 产品目标

新的 UI 必须同时满足：

- 保留 OpenClaw 原有控制台的信息完整性
- 用更具角色感的交互壳层重组现有功能
- 清晰区分“主龙虾人格”和“小龙虾分工”
- 让 Mission 成为系统核心对象
- 为后续真正的多 Agent 协作 UI 奠定结构基础

## 3. 整体视觉方向

### 3.1 关键词

- Abyss Deck
- Warm Metal
- Living Console
- Tactical Creature
- Research Nest

### 3.2 视觉基调

不是传统 RPG，也不是传统企业后台。

建议的整体质感：

- 像一座深海控制室
- 像一艘生物化舰船的指挥台
- 像一个有生命感的工作台

设计应该呈现：

- 深色背景中的层次感
- 龙虾甲壳般的高光和边缘反射
- 工具、任务、记忆像模块插槽一样嵌在界面中
- 生命体与操作系统结合的感觉

### 3.3 色彩系统

建议在保留 OpenClaw 红色品牌识别的基础上，升级为四层色彩语义：

- `Shell Red`
  - 主品牌色
  - 用于主龙虾、强调状态、主要操作
- `Amber Brass`
  - 用于装备、构筑、资源、技术感高亮
- `Deep Abyss`
  - 用于背景、舞台、容器层级
- `Signal Cyan`
  - 用于数据、连接、世界状态、系统感

推荐色板：

```text
Shell Red      #E64A3B
Shell Dark     #8C231C
Amber Brass    #D7A24A
Abyss 900      #081018
Abyss 800      #0D1622
Abyss 700      #132233
Signal Cyan    #52D3D8
Memory Lilac   #A99BF8
Success Green  #54C67A
Warn Orange    #F29B38
Danger Coral   #FF6B6B
```

### 3.4 字体建议

如果后续做新壳层主题，建议：

- 标题 / 状态：`Sora` 或 `Space Grotesk`
- 正文 / 界面：`IBM Plex Sans` 或保留现有 `Inter`
- 数据 / 技术字段：`JetBrains Mono`

如果需要尽量少改现有系统，第一阶段可保留现有字体，仅通过布局、色彩和组件语言体现新风格。

## 4. 顶层信息架构

### 4.1 顶层页面

新的壳层建议包含 6 个核心页面：

- `Character Shell`
- `Mind Palace`
- `Crew Roster`
- `Mission Hall`
- `Loadout Studio`
- `World Dock / World Map`

### 4.2 页面职责

#### 4.2.1 Character Shell

这是用户进入系统后的主页面，也是前台主视觉。

负责展示：

- 主龙虾
- 小龙虾团队
- 当前 Mission
- 当前装配
- 当前世界连接
- 当前系统状态

#### 4.2.2 Mind Palace

展示主龙虾的脑内空间。

负责展示：

- Identity
- Soul
- Orders
- Bond
- Memory
- Dreams

#### 4.2.3 Crew Roster

展示小龙虾团队。

负责展示：

- 每只小龙虾的职业
- 当前状态
- 记忆边界
- 能力构筑
- 最近贡献
- 用户可编辑的个体配置

#### 4.2.4 Mission Hall

展示任务系统。

负责展示：

- 当前任务
- 后台任务
- 任务流
- 定时任务
- 巡检任务
- handoff 流转

#### 4.2.5 Loadout Studio

展示能力系统。

负责展示：

- Core
- Modules
- Skillbooks
- Seals

#### 4.2.6 World Dock / World Map

展示世界连接状态。

负责展示：

- 渠道
- 会话
- Presence
- 节点
- 在线设备
- 活跃世界

## 5. 首页 Character Shell 设计

### 5.1 首页布局

建议采用如下结构：

```text
┌──────────────────────────────────────────────────────────────────────────┐
│ Top Statebar                                                            │
│ Nest Name | Main Lobster | State | Model | Mood | Alerts | Global Cmd   │
├───────────────────┬──────────────────────────────────┬───────────────────┤
│ Mission Board     │ Character Stage                  │ Loadout + Crew    │
│                   │                                  │                   │
│ Now               │        [ 主龙虾 ]                │ Active Core       │
│ Active            │   [小龙虾] [小龙虾] [小龙虾]      │ Crew Strip        │
│ Flows             │        [小龙虾] [小龙虾]          │ Quick Equip       │
│ Scheduled         │                                  │ Seals             │
│ Patrol            │                                  │                   │
├───────────────────┴──────────────────────────────────┴───────────────────┤
│ World Dock                                                               │
│ Channels | Sessions | Nodes | Presence | Active Worlds                   │
└──────────────────────────────────────────────────────────────────────────┘
```

### 5.2 首页三层焦点

首页的视觉焦点必须分层：

- 第一焦点：主龙虾
- 第二焦点：当前活跃的小龙虾
- 第三焦点：当前 Mission 和世界连接

### 5.3 Top Statebar

负责展示全局运行状态。

建议包含：

- Nest 名称
- 主龙虾名称
- 当前状态
- 当前模型
- 当前模式
- 风险提醒
- 快速命令入口

建议状态枚举：

- `Idle`
- `Thinking`
- `Acting`
- `Coordinating`
- `Reviewing`
- `Dreaming`
- `Patrolling`
- `Sealed`
- `Disconnected`

### 5.4 Mission Board

位于左侧，强调“当前在做什么”。

建议栏目：

- `Now`
- `Active`
- `Flows`
- `Scheduled`
- `Patrol`

每张任务卡应至少包含：

- 标题
- 状态
- owner
- 参与成员
- 进度摘要
- 风险级别
- 最后更新时间

### 5.5 Character Stage

这是首页核心舞台。

应展示：

- 主龙虾居中
- 小龙虾围绕主龙虾
- 当前活跃成员更亮、更近
- 空闲成员更淡、更靠外
- 当前 Mission 相关互动以主龙虾周围的能量轨迹或状态环表现

### 5.6 Loadout + Crew Panel

首页右侧应兼具两种能力：

- 快速查看当前构筑
- 快速查看当前参与小龙虾

推荐结构：

- `Active Core`
- `Crew Strip`
- `Quick Equip`
- `Seals`

### 5.7 World Dock

底部作为世界停靠栏。

展示：

- 当前连接的渠道
- 当前活跃 session
- 当前在线 nodes
- presence 指标
- 哪些世界最近被主龙虾访问

## 6. 身体部位与交互映射

主龙虾不应只是装饰图，而应作为交互地图。

### 6.1 头部

入口：`Mind Palace`

负责展示：

- Identity
- Soul
- Orders
- Bond
- Memory
- Dreams

交互规则：

- Hover 时头部发光
- 点击后进入脑内空间
- 思考中时触须与眼部区域有轻微动态

### 6.2 胸口核心

入口：`Core Self`

负责展示：

- 当前模型
- 推理等级
- 响应模式
- 行为策略
- 主人格状态

交互规则：

- 当前模型切换时，胸口核心颜色轻微变化
- 风险状态下核心出现裂纹式红环或警示脉冲

### 6.3 左右钳子

入口：`Action Surface`

负责展示：

- 当前正在调用的能力
- 当前执行中的工具
- 快速动作

交互规则：

- 工具执行时对应钳子局部发亮
- 高风险动作时钳子周围出现 seal 警示线

### 6.4 背包 / 甲壳挂载位

入口：`Loadout Studio`

负责展示：

- 当前构筑
- 共享装备
- 个体装备
- 可替换模块

交互规则：

- 模块 hover 时显示来源：Base / Shared / Role / Unique
- 被封印模块显示锁定纹样

### 6.5 脚下光圈

入口：`World Map`

负责展示：

- 当前连接的世界
- 当前活跃的渠道与设备

交互规则：

- 不同渠道对应不同颜色脉冲
- 当前活跃世界会让光圈偏向该渠道配色

## 7. 小龙虾团队前台化设计

### 7.1 可见但不抢主叙事

小龙虾前台可见，但必须遵守：

- 默认不直接代替主龙虾回复用户
- 默认不成为主视觉第一焦点
- 默认通过状态、位置、卡片、动画来表达参与感

### 7.2 小龙虾布局方式

建议以“环绕队形”展示：

- 主龙虾居中
- 小龙虾在 5 个预设轨位分布
- 当前参与 Mission 的成员靠近主龙虾
- 不参与者退到外圈

### 7.3 小龙虾 hover 行为

hover 任一小龙虾时显示浮层：

- 名字
- 职业
- 当前状态
- 当前子任务
- 最近贡献

### 7.4 小龙虾 click 行为

点击某只小龙虾后打开右侧抽屉或弹层：

- 个体信息
- 个体记忆边界
- 个体能力
- 个体专精
- 最近 handoff
- 可编辑设定

### 7.5 用户定义小龙虾

建议支持以下编辑项：

- 名字
- 职业
- 外观小配件
- 性格标签
- 默认能力包
- 记忆权限
- 触发规则
- 协作偏好

## 8. 核心页面交互设计

### 8.1 Mind Palace

建议做成“脑内宫殿”形式，而不是传统 tabs。

推荐分 6 个房间：

- `Identity Chamber`
- `Soul Chamber`
- `Order Chamber`
- `Bond Chamber`
- `Memory Vault`
- `Dreams Basin`

交互建议：

- 房间切换时有镜头平移或光流过渡
- 当前房间在主龙虾头部热点上有对应高亮反馈

### 8.2 Crew Roster

建议做成“成员名册 + 详情抽屉”。

名册卡片显示：

- 小龙虾头像
- 名字
- 职业
- 当前状态
- 最近任务
- 最近 handoff 质量

详情抽屉显示：

- 职业设定
- 访问权限
- 个体记忆概况
- 当前装备
- 最近协作记录

### 8.3 Mission Hall

Mission Hall 必须是全系统最强的信息页面之一。

建议至少有三层：

- `Mission List`
- `Mission Timeline`
- `Handoff Detail`

任务卡点击进入任务详情，显示：

- 任务目标
- 当前模式：Solo / Assist / Crew
- owner
- participants
- subtasks
- handoffs
- promoted memory
- final output

### 8.4 Loadout Studio

建议采用“插槽 + 清单”的混合形式。

显示：

- `Core`
- `Modules`
- `Skillbooks`
- `Seals`

可交互能力：

- 查看来源
- 查看可用范围
- 查看绑定角色
- 查看是否共享
- 查看是否受限

### 8.5 World Map

建议把渠道和节点做成“多世界入口”。

显示：

- 渠道连接状态
- session 热度
- 在线 nodes
- 当前世界流量
- 最近活跃世界

## 9. 微交互与动效系统

### 9.1 主龙虾基础状态动效

- `Idle`
  - 缓慢呼吸
  - 轻微上下浮动
- `Thinking`
  - 头部与触须有较轻脉冲
  - 眼部高光增强
- `Acting`
  - 钳子或甲壳边缘产生线性亮纹
- `Dreaming`
  - 主龙虾姿态下沉
  - 周围有漂浮记忆泡
- `Patrolling`
  - 脚下世界光环缓慢旋转

### 9.2 小龙虾动效

- `Idle`
  - 缓慢摇摆
- `Assigned`
  - 向主龙虾方向靠近
- `Researching`
  - 头部蓝青色微闪
- `Building`
  - 钳子位置有橙红色执行感高亮
- `Reviewing`
  - 外轮廓更锐利，偏琥珀色
- `Blocked`
  - 暗红锁纹与轻微抖动

### 9.3 页面过渡

过渡原则：

- 避免传统仪表盘的生硬切页
- 更像在巢穴里移动视角

推荐：

- 页面切换使用层叠淡入 + 定向平移
- 抽屉采用壳层展开式过渡
- 高风险状态用断裂式强调动画，而不是强烈闪烁

## 10. 组件设计建议

### 10.1 状态胶囊

用于角色状态、任务状态、渠道状态。

风格建议：

- 圆角胶囊
- 左侧有能量点
- 胶囊颜色与语义一致

### 10.2 Memory Shard

用于表示记忆片段。

视觉建议：

- 不做文件列表语义
- 更像发光碎片或卡片
- 可显示来源：Shared / Personal / Mission

### 10.3 Handoff Card

用于展示小龙虾产出的中间结果。

字段：

- summary
- artifact
- confidence
- blocker
- next step

### 10.4 Seal Badge

用于表示：

- sandbox 限制
- approval required
- policy denied
- elevated only

视觉建议：

- 锁定纹
- 断裂边框
- 红橙警示色

### 10.5 Crew Badge

用于小龙虾身份识别。

字段：

- 名字缩写
- 职业色
- 状态点
- 当前参与度

## 11. 龙虾角色形象设计

### 11.1 总体原则

龙虾形象需要满足四件事：

- 一眼看出是 OpenClaw 的生物核心
- 有足够清晰的身体部位可承载交互
- 主龙虾与小龙虾视觉层级明确
- 足够模块化，便于后续职业变体扩展

### 11.2 主龙虾形象

主龙虾应具备以下特征：

- 体型更大
- 甲壳更厚实
- 胸口有发光核心
- 触须更长，代表感知与思考
- 眼部更清晰，便于表达情绪
- 钳子更有力量感，代表执行权

建议气质：

- 稳定
- 可信
- 温暖中带技术感
- 不是宠物，而是搭档

### 11.3 小龙虾形象

小龙虾应具备以下特征：

- 身体更小
- 保留同一物种轮廓
- 通过配件和颜色区分职业
- 更偏“副官”或“工种成员”

### 11.4 职业视觉区分

建议用配件系统，而不是完全换物种：

- `Planner`
  - 头部有轨迹环或指挥冠
- `Archivist`
  - 背上有卷轴仓 / 记忆容器
- `Scout`
  - 眼部有侦察镜片
- `Forge`
  - 钳子更硬朗，边缘像工具钳
- `Verifier`
  - 外壳更整齐，胸口有校验纹样
- `Quartermaster`
  - 背部有装备挂架

### 11.5 姿态规则

不同状态下角色姿态变化：

- `Idle`
  - 站姿稳定
- `Thinking`
  - 触须上扬
- `Acting`
  - 钳子前探
- `Dreaming`
  - 身体下沉
- `Blocked`
  - 钳子内收，核心变暗

## 12. 响应式与设备适配

### 12.1 桌面端

桌面端优先完整展示：

- 主龙虾舞台
- 小龙虾环绕
- 左任务右装配
- 底部世界栏

### 12.2 平板端

建议改为：

- 主龙虾舞台居中
- Mission 与 Loadout 可切换面板
- Crew Roster 独立抽屉

### 12.3 手机端

手机端应保留角色感，但避免过于拥挤。

建议：

- 首页优先展示主龙虾与活跃小龙虾
- Mission / Loadout / World 切为底部分页
- 小龙虾团队用横向 roster

## 13. 与现有 OpenClaw 页面映射

为了渐进落地，建议做“壳层映射”，而不是一次性推翻。

- `Agents` -> Character Shell / Core Self
- `Skills` -> Loadout Studio
- `Dreams` -> Mind Palace 的 Dreams Layer
- `Sessions` -> Mission Hall
- `Cron` -> Mission Hall 的 Scheduled
- `Channels / Nodes / Instances` -> World Dock / World Map

## 14. 第一阶段实现建议

### 14.1 最小可实现 UI 范围

第一阶段建议先做：

- Character Shell 首屏结构
- 主龙虾与 5 只小龙虾的角色卡与舞台布局
- Mission Board 简版
- Crew Strip 简版
- Loadout Quick Panel 简版
- World Dock 简版

### 14.2 第一阶段角色形象范围

第一阶段建议先完成：

- 1 个主龙虾标准形象
- 5 个职业小龙虾的差异化设定
- 3 个主状态：Idle / Thinking / Acting

## 15. 本文档结论

这一版前端 UI 与角色形象设计的核心结论是：

- 首页应成为 `Character Shell`
- 主龙虾是统一人格壳
- 小龙虾团队前台可见，但不能破坏主体表达
- 身体部位必须承载真实交互入口
- UI 必须同时表达“生命感”和“系统感”

可以将其总结为：

> OpenClaw 的新前端不是一个普通控制台，而是一座活着的巢穴指挥台。
> 用户站在主龙虾面前，看到它和它的小龙虾团队如何围绕 Mission、Memory、Loadout 与 World 进行协作。

## 16. 配套资源

本设计文档配套一张角色设定图：

- [lobster-character-sheet-v1.svg](/Users/qq/Documents/openclaw/assets/lobster-ai/lobster-character-sheet-v1.svg)
