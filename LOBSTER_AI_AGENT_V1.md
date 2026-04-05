# 龙虾 AI 智能体 v1

## 1. 文档定位

这是一份针对 OpenClaw 游戏化、角色化、多智能体化方向的第一版产品定义文档。

目标不是给 OpenClaw 叠一层“好看的人物皮肤”，而是建立一条完整、可执行的逻辑链条：

- 让 OpenClaw 从“工具集合”升级为“角色化 Agent 系统”
- 让用户从“配置 AI”升级为“培养一个数字角色与其团队”
- 让多 Agent 协作从后台隐式能力升级为前台可见、可定义、可成长的系统

本文档用于定义第一阶段的核心概念、系统边界、信息架构、协作机制和 MVP 方向。

## 2. 产品一句话定义

OpenClaw 的新形态是一个以 `Nest Workspace` 为容器、以 `主龙虾角色` 为前台统一人格入口、以 `小龙虾团队` 为后台协作引擎的角色化 AI 智能体系统。

## 3. 核心产品目标

### 3.1 要解决的问题

现有 AI 产品普遍存在以下问题：

- 能力边界不透明，用户不知道 AI 为什么会或不会做某件事
- 记忆是黑盒，用户不知道 AI 记住了什么、忘了什么
- 多工具、多插件、多 MCP 的配置方式过于工程化
- 多 Agent 协作虽然强大，但对普通用户来说难以理解和管理
- AI 缺乏情感锚点，难以建立长期关系

### 3.2 本方案的目标

本方案通过“龙虾角色系统”重构 OpenClaw 的体验：

- 用角色语义重述 Agent 能力系统
- 用脑内空间重述记忆系统
- 用装配系统重述 tools / skills / plugins / MCP
- 用任务大厅重述 sessions / tasks / flow / cron / heartbeat
- 用巢穴工作空间重述多 Agent 的组织关系
- 用主龙虾 + 小龙虾团队重述多 Agent 协作

## 4. 核心设计原则

### 4.1 角色化不是装饰层，而是理解层

游戏化和角色化不是为了“可爱”，而是为了降低复杂系统的理解门槛。

### 4.2 前台统一人格，后台分工协作

用户默认只面对一个主龙虾角色。
多个小龙虾可以前台可见，但不应造成表达主体混乱。

### 4.3 能力必须映射到真实系统

每一个视觉模块、角色部位、装备槽位、任务状态，都必须可以映射到 OpenClaw 的真实能力或真实状态，而不是纯装饰。

### 4.4 共享与独立必须同时成立

多智能体系统必须兼顾：

- 工作空间层面的共享知识、共享能力、共享目标
- 个体龙虾层面的独立记忆、独立性格、独立专精

### 4.5 所有复杂协作都围绕 Mission 进行

多 Agent 协作的核心对象不是聊天消息，而是 `Mission`。

## 5. 总体系统模型

### 5.1 顶层结构

```text
Nest Workspace
  ├─ Main Lobster Character
  ├─ Crew Roster
  ├─ Shared Memory Vault
  ├─ Shared Armory
  ├─ Mission Hall
  └─ World Dock
```

### 5.2 逻辑链条

```text
用户
  -> 主龙虾角色
  -> Mission 识别
  -> 协作模式选择
  -> 小龙虾团队分工执行
  -> handoff 汇总
  -> 主龙虾统一表达
  -> 记忆晋升
  -> 巢穴成长
```

## 6. 概念体系

### 6.1 Nest Workspace

`Nest Workspace` 是整个系统的最高层容器，不再只是“一个文件夹”。

它代表：

- 一个长期目标域
- 一个共享知识域
- 一个共享能力域
- 一个多智能体协作团队

Nest 可以被理解为：

- 巢穴
- 公会
- 基地
- 舰船

### 6.2 主龙虾角色

主龙虾是用户看到的唯一主角色。

它承载：

- 统一名字
- 统一外观
- 统一价值观
- 统一说话风格
- 统一对外表达

它不是唯一的智能体，而是整个系统的“人格壳”。

### 6.3 小龙虾团队

小龙虾是围绕主龙虾存在的专业协作成员。

它们具有以下特征：

- 身体更小，用于区分主次
- 有明确职业分工
- 可以被用户定义
- 有自己的记忆边界
- 有自己的能力构筑
- 默认不直接抢夺对外发言权

### 6.4 Mission

Mission 是协作系统中的核心对象。

Mission 不等于一条聊天消息，而是一次完整任务。

任何复杂请求都应被转化为 Mission，然后再进入协作系统。

## 7. 人格与记忆系统

### 7.1 主龙虾的人格组成

主龙虾的人格应当由以下层共同构成：

- `Identity`
  - 名字
  - 形象
  - 图标
  - 外观设定
- `Soul`
  - 性格
  - 语气
  - 边界
  - 审美倾向
- `Orders`
  - 长期规则
  - 行为准则
  - 常驻任务原则
- `Bond`
  - 对用户的理解
  - 关系画像
  - 长期互动偏好

### 7.2 记忆层级

建议将记忆系统拆为五层：

#### 7.2.1 Character Core Memory

主龙虾的稳定人格设定。
所有小龙虾都读取这一层，以保证系统整体人格统一。

#### 7.2.2 Workspace Shared Memory

整个 Nest 共享的记忆。

例如：

- 项目共识
- 公共规则
- 长期知识
- 团队决策
- 公共术语

#### 7.2.3 Agent Personal Memory

每只小龙虾自己的记忆。

例如：

- 它负责过的任务
- 它擅长的处理模式
- 它形成的经验
- 它的局部风格偏好

#### 7.2.4 Mission Memory

一次任务临时产生的上下文。

参与当前 Mission 的成员共享可见。
任务结束后由 Archivist 判断哪些内容需要沉淀。

#### 7.2.5 Session Memory

当前会话内的即时上下文。

生命周期最短，不应默认长期保留。

### 7.3 记忆晋升机制

建议记忆晋升遵循如下规则：

- Session Memory -> Mission Memory
- Mission Memory -> Personal Memory
- 经过验证或高频复用的 Personal / Mission Memory -> Workspace Shared Memory

该动作可以被设计为：

`Contribute to Nest`

即：将个体经验贡献回巢穴。

## 8. 能力系统

### 8.1 能力分层

建议能力分为四层：

#### 8.1.1 Base Kit

所有龙虾默认拥有的基础能力。

例如：

- 基础对话
- 基础记忆读写
- 基础任务接收
- 基础检索
- 基础工具调用

#### 8.1.2 Shared Armory

Nest 内共享的能力库。

例如：

- 公共工具
- 公共 MCP
- 公共插件
- 公共 skills
- 公共 workflow

#### 8.1.3 Role Kit

某一职业龙虾默认拥有的能力包。

例如：

- Scout 偏搜索和调研
- Forge 偏执行与构建
- Archivist 偏记忆读写与整理

#### 8.1.4 Unique Kit

某只龙虾的独特专精能力。

例如：

- 独有插件
- 独有工具组合
- 独有高阶 workflow
- 独有“套装效果”

### 8.2 能力表现方式

能力不应只表现为工程配置，而应表现为：

- `Core`
  - 模型、推理模式、反应方式
- `Modules`
  - tools / plugins / MCP / nodes
- `Skillbooks`
  - 用于教导智能体如何使用工具与能力
- `Seals`
  - 被限制、被审批、被沙箱封印的能力

## 9. 多龙虾职业分工

第一版建议先定义 6 个角色：

### 9.1 Captain Lobster

职责：

- 接收用户请求
- 识别任务模式
- 最终汇总团队成果
- 用统一人格对外回复

规则：

- 默认唯一对外发言者
- 代表主龙虾人格壳

### 9.2 Planner Lobster

职责：

- 拆解 Mission
- 分配 owner
- 确定优先级
- 管理任务流

### 9.3 Archivist Lobster

职责：

- 读取相关记忆
- 维护共享记忆
- 管理个体记忆与晋升
- 做知识归档

### 9.4 Scout Lobster

职责：

- 搜索
- 调研
- 外部信息采集
- 资料归纳

### 9.5 Forge Lobster

职责：

- 写作
- 代码实现
- 文件修改
- 内容产出
- 执行型工作

### 9.6 Verifier Lobster

职责：

- 复核结果
- 风险判断
- 一致性检查
- 输出质量校验

### 9.7 可扩展角色

后续可增加：

- `Quartermaster Lobster`
  - 工具、渠道、定时任务、节点调度
- `Signal Lobster`
  - 消息分发、渠道联动、通知投递
- `Oracle Lobster`
  - 高层策略、长期决策建议、抽象总结

## 10. 协作模式

### 10.1 Solo Mode

适用于简单问题。

特点：

- 主龙虾直接处理
- 不调用完整团队
- 速度快

### 10.2 Assist Mode

适用于中等复杂度问题。

特点：

- 主龙虾主导
- 调用 1-2 只专业小龙虾辅助
- 最终仍由主龙虾整合输出

### 10.3 Crew Mode

适用于复杂任务、长任务、高风险任务。

特点：

- Planner 正式拆解 Mission
- 多只小龙虾分工并行
- 形成标准 handoff
- Captain 最终整合

## 11. Mission 机制

### 11.1 Mission 的必要性

多智能体协作必须围绕结构化任务进行，不能靠自然语言随意广播。

因此，Mission 是系统中的一等对象。

### 11.2 Mission 建议字段

```text
mission_id
goal
mode
front_character
owner
participants
subtasks
shared_context
artifacts
status
risk_level
final_response
memory_promotions
```

### 11.3 子任务字段

每个子任务至少应包含：

- `subtask_id`
- `goal`
- `input`
- `owner`
- `expected_output`
- `status`
- `risk_level`
- `depends_on`

### 11.4 标准 handoff

每个小龙虾完成子任务后，必须输出 handoff。

建议 handoff 至少包含：

- `summary`
- `artifact`
- `confidence`
- `blocking_issues`
- `recommended_next_step`

## 12. 前台化策略

### 12.1 主龙虾 + 小龙虾同时前台可见

本方案不再将所有子 Agent 完全隐藏。

用户可以前台看见：

- 主龙虾
- 围绕主龙虾的小龙虾团队

### 12.2 为什么要前台化

前台化的价值在于：

- 让用户理解系统的分工协作
- 让用户可以定义每只小龙虾
- 让“养成感”和“团队感”成为产品体验的一部分

### 12.3 为什么仍需保持主次分明

必须避免以下风险：

- 所有小龙虾都抢着讲话
- 多个角色同时表达，导致人格分裂
- UI 噪音过高，主龙虾失去焦点

因此需要遵循：

- 主龙虾最大、最中心、最亮
- 小龙虾更小、更像辅位成员
- 默认只有主龙虾直接对用户回答
- 小龙虾主要在 Crew 面板和任务流程中表达存在

## 13. 用户可定义的内容

### 13.1 用户可定义主龙虾

用户可定义：

- 名字
- 外形
- 色彩
- 语气
- 价值观
- 世界观基调

### 13.2 用户可定义每只小龙虾

建议支持以下配置：

- 名字
- 职业模板
- 颜色 / 壳纹 / 饰品
- 性格倾向
- 记忆权限
- 默认能力包
- 出场条件
- 升级规则

### 13.3 用户可定义 Nest

建议支持以下配置：

- 巢穴名称
- 共享目标
- 共享规则
- 共享记忆范围
- 共享能力库
- 团队规模

## 14. 信息架构

### 14.1 首页：Character Shell

这是整个产品的总控壳。

建议结构：

- 左侧：Mission Board
- 中间：主龙虾 + 小龙虾环绕布局
- 右侧：Loadout / Crew Setup
- 底部：World Dock

### 14.2 Mind Palace

点击主龙虾头部进入脑内空间。

建议包含：

- Identity Chamber
- Soul Chamber
- Order Chamber
- Bond Chamber
- Memory Vault
- Dreams Layer

### 14.3 Crew Roster

展示所有小龙虾成员。

每只成员显示：

- 名字
- 职业
- 状态
- 记忆边界
- 专属能力
- 最近贡献

### 14.4 Mission Hall

统一展示：

- Now
- Active
- Flows
- Scheduled
- Patrol

### 14.5 Loadout Studio

统一展示：

- Core
- Modules
- Skillbooks
- Seals

### 14.6 World Dock / World Map

统一展示：

- Channels
- Sessions
- Nodes
- Presence
- 当前活跃世界

## 15. 首页视觉语义

### 15.1 主龙虾

- 体型最大
- 承载主要视觉细节
- 代表系统统一人格

### 15.2 小龙虾

- 体型更小
- 环绕主龙虾
- 代表专业分工与协作成员

### 15.3 状态表达

- `Thinking`
- `Acting`
- `Patrolling`
- `Dreaming`
- `Reviewing`
- `Blocked`
- `Sealed`

### 15.4 身体部位与系统入口

- `头部` -> Mind Palace
- `核心` -> Core Self
- `背包` -> Loadout Studio
- `周围小龙虾` -> Crew Roster
- `脚下光圈` -> World Map

## 16. 与 OpenClaw 现有能力的映射

本方案不是凭空创造新系统，而是基于 OpenClaw 已有能力的重组。

### 16.1 人格与工作空间

- Agent Workspace
- Bootstrap files
- Identity / Soul / User / Memory

### 16.2 记忆

- MEMORY.md
- daily memory
- dreaming
- memory search / get

### 16.3 能力

- tools
- skills
- plugins
- MCP
- nodes

### 16.4 任务

- sessions
- tasks
- task flow
- cron
- heartbeat

### 16.5 世界

- channels
- instances
- sessions
- presence
- nodes

### 16.6 权限边界

- sandbox
- tool policy
- approvals
- elevated

## 17. 第一阶段 MVP

### 17.1 MVP 目标

第一阶段不是做完整自治多智能体社会，而是验证以下核心假设：

- 用户是否能理解“主龙虾 + 小龙虾团队”的结构
- 用户是否愿意配置小龙虾成员
- 用户是否会通过角色化方式理解任务、记忆与能力

### 17.2 MVP 范围

#### 17.2.1 必做

- Character Shell 首页
- 主龙虾 + 小龙虾可视化
- Mind Palace 基础版
- Crew Roster 基础版
- Loadout 基础版
- Mission Hall 基础版

#### 17.2.2 协作范围

第一版建议只启用：

- Captain
- Planner
- Archivist
- Forge

Scout 和 Verifier 可延后。

#### 17.2.3 记忆范围

第一版先实现：

- Shared Memory
- Personal Memory
- Mission Memory

Session 级细化和自动晋升策略可后续扩展。

## 18. 版本演进建议

### 18.1 v1

- 完成角色化壳层
- 完成小龙虾团队前台化
- 完成基本 Mission 协作
- 完成共享 / 个体记忆分层

### 18.2 v2

- 增加职业模板与用户自定义深度
- 增强 Scout / Verifier / Quartermaster
- 引入更完整的 handoff 与流程态
- 增加公共能力库成长系统

### 18.3 v3

- 增加职业树与专精树
- 增加共享技术树 / 巢穴设施
- 增加更强的多世界联动
- 增加团队间协同动画和更强可解释性

## 19. 本方案的最终总结

本方案最终要建立的不是“一个会聊天的龙虾皮肤”，而是一个完整的系统：

- 有主人格
- 有团队成员
- 有记忆结构
- 有能力结构
- 有任务机制
- 有共享与个体边界
- 有成长路径

可以将其总结为：

> 用户拥有的不是一个单独 AI，而是一个有统一人格外壳的主龙虾角色；
> 这个角色背后有一支小龙虾团队，它们共享巢穴的知识与基础能力，
> 同时保留各自的独立记忆与专精，并通过 Mission 机制分工协作。

---

第一版文档结论：

`龙虾 AI 智能体 = 主龙虾角色 + 小龙虾团队 + 巢穴工作空间 + Mission 协作系统`
