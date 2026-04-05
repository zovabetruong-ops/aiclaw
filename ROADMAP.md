# Lobster AI Agent Roadmap

## 1. 文档定位

本文档定义 `龙虾 AI 智能体` 项目的第一版实施路线图。

它基于以下已有文档：

- [LOBSTER_AI_AGENT_V1.md](/Users/qq/Documents/openclaw/LOBSTER_AI_AGENT_V1.md)
- [LOBSTER_FRONTEND_UI_V1.md](/Users/qq/Documents/openclaw/LOBSTER_FRONTEND_UI_V1.md)

本文档重点回答的问题是：

- 这套项目应该先做什么，后做什么
- 哪些内容适合先做壳层，哪些内容适合后做底层
- 每个阶段的目标、交付物、完成标准是什么
- 项目的关键风险与控制原则是什么

## 2. 项目总目标

将 OpenClaw 从一个偏工程化的 AI 控制台，逐步升级为一个以 `Nest Workspace` 为容器、以 `主龙虾角色` 为统一人格入口、以 `小龙虾团队` 为协作引擎的角色化多智能体系统。

## 3. 实施总原则

### 3.1 先壳层，后协作

第一阶段优先构建新的前端角色壳层，不急于重写底层多 Agent 协作架构。

### 3.2 先映射，后重构

优先将现有 OpenClaw 的能力与数据映射到新的壳层 UI，而不是一开始就新建整套独立系统。

### 3.3 先可见，后自治

用户应尽早看到主龙虾、小龙虾、Mission、Loadout、World 等核心概念的可视化结果，然后再逐步加强它们背后的真实智能体协作能力。

### 3.4 主人格必须稳定

不论多智能体系统如何扩展，主龙虾应始终是默认唯一对外人格和主要交互主体。

### 3.5 共享与个体并行建设

在实现 Nest Workspace 时，必须同时保证：

- 工作空间级共享知识与共享能力
- 个体龙虾的独立记忆与独立专精

## 4. 总体实施路线

```text
Phase 0  概念冻结与设计资产建立
Phase 1  Character Shell UI 壳层
Phase 2  真实数据映射与只读联通
Phase 3  可编辑 Crew / Loadout / Mind 配置
Phase 4  Mission 协作系统
Phase 5  Nest Workspace 与共享记忆系统
Phase 6  测试、灰度、发布与迭代
```

## 5. Phase 0：概念冻结与设计资产建立

### 5.1 目标

在正式进入实现前，冻结核心概念、视觉方向与产品语言，避免后续频繁返工。

### 5.2 主要任务

- 冻结产品词汇表
  - Nest Workspace
  - Main Lobster
  - Crew Roster
  - Mission
  - Mind Palace
  - Loadout Studio
  - World Dock
- 冻结角色组织原则
  - 主龙虾统一人格
  - 小龙虾前台可见但默认不直接发言
- 冻结职业模板
  - Captain
  - Planner
  - Archivist
  - Scout
  - Forge
  - Verifier
- 冻结 UI 信息架构
  - Character Shell
  - Mind Palace
  - Crew Roster
  - Mission Hall
  - Loadout Studio
  - World Dock / World Map
- 建立角色形象设定图与首版设计规范

### 5.3 交付物

- [LOBSTER_AI_AGENT_V1.md](/Users/qq/Documents/openclaw/LOBSTER_AI_AGENT_V1.md)
- [LOBSTER_FRONTEND_UI_V1.md](/Users/qq/Documents/openclaw/LOBSTER_FRONTEND_UI_V1.md)
- [lobster-character-sheet-v1.svg](/Users/qq/Documents/openclaw/assets/lobster-ai/lobster-character-sheet-v1.svg)

### 5.4 完成标准

- 名词体系稳定
- 角色结构稳定
- 首页结构稳定
- 职业模板稳定
- 视觉方向有明确基线

## 6. Phase 1：Character Shell UI 壳层

### 6.1 目标

建立一个新的前端角色壳层，让用户第一次真正看到：

- 主龙虾
- 小龙虾团队
- Mission Board
- Loadout
- World Dock

### 6.2 关键策略

这一阶段优先做新壳层，不改动现有 OpenClaw 旧页面的主要逻辑。

### 6.3 主要任务

- 新增角色壳层路由
  - `/character`
  - `/character/mind`
  - `/character/crew`
  - `/character/missions`
  - `/character/loadout`
  - `/character/worlds`
- 建立首页布局
  - 左侧 Mission Board
  - 中间 Character Stage
  - 右侧 Loadout + Crew Strip
  - 底部 World Dock
- 实现主龙虾组件
- 实现小龙虾团队组件
- 实现顶部状态条
- 建立基础视觉主题和动效

### 6.4 技术实现建议

- 在 `ui/` 中新增角色壳层 views 和 components
- 尽量不直接改写旧 tab 的内部结构
- 先做一个可单独访问的新页面体系
- 样式上新增一套壳层主题样式，避免直接污染旧样式

### 6.5 建议文件结构

```text
ui/src/ui/views/character-shell.ts
ui/src/ui/views/character-mind.ts
ui/src/ui/views/character-crew.ts
ui/src/ui/views/character-missions.ts
ui/src/ui/views/character-loadout.ts
ui/src/ui/views/character-worlds.ts

ui/src/ui/components/lobster-main.ts
ui/src/ui/components/lobster-crew.ts
ui/src/ui/components/lobster-stage.ts
ui/src/ui/components/mission-board.ts
ui/src/ui/components/world-dock.ts

ui/src/styles/lobster-shell.css
ui/src/styles/lobster-components.css
```

### 6.6 交付物

- 可访问的角色首页
- 主龙虾与小龙虾基础视觉
- 首页基本布局和核心组件

### 6.7 完成标准

- 新首页可打开
- 角色舞台可见
- 团队结构可见
- 不影响旧 Control UI 现有功能

## 7. Phase 2：真实数据映射与只读联通

### 7.1 目标

让新的角色壳层不再依赖纯静态数据，而是读取真实 OpenClaw 状态。

### 7.2 核心思路

优先做“旧系统到新壳层”的映射层，而不是急于改造底层数据结构。

### 7.3 主要映射关系

- `Agents` -> Main Lobster / Character Core
- `Dreams` -> Mind Palace / Dreams Layer
- `Skills + Tools` -> Loadout
- `Sessions + Cron` -> Mission Board
- `Channels + Nodes + Instances` -> World Dock
- `Workspace files` -> Mind Palace 的 Identity / Soul / Orders / Bond / Memory

### 7.4 主要任务

- 为新壳层建立 ViewModel 层
- 建立 presenter / adapter
- 把现有接口返回值转为新页面所需格式
- 确保主龙虾、小龙虾、Mission、World 等页面可读到真实状态

### 7.5 建议数据对象

- `CharacterShellVm`
- `CrewMemberVm`
- `MissionVm`
- `LoadoutVm`
- `WorldVm`
- `MindVm`

### 7.6 交付物

- 新 UI 可读取真实数据
- 首页关键状态来自真实 OpenClaw 运行状态

### 7.7 完成标准

- 角色页不再只是设计稿
- 至少 70% 的关键信息来自真实系统
- 用户可通过角色壳层理解现有 OpenClaw 能力

## 8. Phase 3：可编辑 Crew / Loadout / Mind 配置

### 8.1 目标

让角色壳层进入“可配置”阶段，使用户可以真正定义主龙虾和小龙虾。

### 8.2 主要任务

- 主龙虾设定编辑
  - 名字
  - 角色说明
  - 外观配置
- 小龙虾成员配置
  - 名字
  - 职业模板
  - 启用 / 禁用
  - 配色 / 标识
  - 记忆权限
- Loadout 配置
  - 共享能力
  - 角色能力
  - Seals 展示与说明
- Mind Palace 部分内容编辑
  - Identity
  - Soul
  - Orders
  - Bond

### 8.3 存储建议

第一版建议使用一层新的产品配置文件，而不是马上侵入式改造所有底层状态存储。

建议路径：

```text
workspace/lobster/nest.json
workspace/lobster/crew/<member>.json
```

### 8.4 交付物

- 主龙虾可编辑
- 小龙虾可创建和修改
- 角色壳层进入“养成感”阶段

### 8.5 完成标准

- 用户可定义每个龙虾
- 角色团队的存在不再只是只读展示
- 配置可保存并重新加载

## 9. Phase 4：Mission 协作系统

### 9.1 目标

将用户请求从“单条聊天消息”升级为“可拆解、可追踪、可协作”的 Mission。

### 9.2 这一阶段的关键意义

这是从“角色化 UI”真正进入“多智能体协作产品”的转折点。

### 9.3 主要任务

- 定义 Mission 数据模型
- 定义 Subtask 数据模型
- 定义 handoff 数据模型
- 定义协作模式
  - Solo
  - Assist
  - Crew
- 在 Mission Hall 中展示：
  - 任务目标
  - owner
  - participants
  - subtasks
  - handoffs
  - 最终结果
  - 记忆晋升结果

### 9.4 建议数据结构

Mission:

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

Handoff:

```text
summary
artifact
confidence
blocking_issues
recommended_next_step
```

### 9.5 实现建议

- 第一版 Mission 协作不必一步到位做成真正复杂自治系统
- 可以先做结构化任务容器和展示逻辑
- Planner / Archivist / Forge 可以优先形成第一批可见协作

### 9.6 交付物

- Mission Hall 基础版
- 可见的任务拆解
- 可见的 handoff 流程

### 9.7 完成标准

- 用户可以理解一个任务如何被拆解和协作
- 小龙虾的存在开始真正具有业务意义
- 系统开始从“消息驱动”向“Mission 驱动”过渡

## 10. Phase 5：Nest Workspace 与共享记忆系统

### 10.1 目标

将当前 OpenClaw 偏隔离的多 Agent 结构，升级为同一巢穴下的共享与个体并存系统。

### 10.2 核心建设内容

- Nest Workspace 数据结构
- Shared Memory
- Personal Memory
- Mission Memory
- Shared Armory
- Role Kit / Unique Kit

### 10.3 主要任务

- 定义 Nest 数据模型
- 定义记忆分层模型
- 实现共享记忆展示
- 实现个体记忆展示
- 实现记忆晋升行为
- 定义共享能力与个体能力边界

### 10.4 建议实现步骤

第一步：

- 先做 UI 表达
- 先做只读共享 / 个体记忆展示
- 先做人工晋升

第二步：

- 再做自动晋升规则
- 再做更复杂的共享 / 个体写入策略

### 10.5 交付物

- Shared Memory 可见
- Personal Memory 可见
- Promote to Nest 机制可见

### 10.6 完成标准

- 用户能区分哪些知识属于巢穴，哪些属于个体
- Nest 不再只是一个概念标签，而是一个真实数据与协作容器

## 11. Phase 6：测试、灰度、发布与迭代

### 11.1 目标

确保新壳层和新协作系统可稳定演示、可逐步灰度使用、可持续迭代。

### 11.2 测试范围

#### 11.2.1 视觉测试

- 主龙虾与小龙虾布局
- 响应式适配
- 动效和状态视觉一致性

#### 11.2.2 交互测试

- 页面跳转
- 抽屉和弹层
- hover 和 click 逻辑
- 配置编辑与回显

#### 11.2.3 数据映射测试

- 现有 OpenClaw 状态能否正确映射到新壳层
- 空态和异常态处理

#### 11.2.4 Mission 测试

- 任务拆解
- 任务显示
- handoff 展示
- owner 与 participants 展示

#### 11.2.5 记忆边界测试

- Shared / Personal / Mission 记忆边界是否清晰
- 是否存在错误共享

### 11.3 发布策略

- 使用 feature flag
- 先新路由，不替换旧页面
- 先只读，再放编辑
- 先内部或个人使用，再决定默认入口

### 11.4 交付物

- 稳定可访问的新壳层页面
- 可运行的 MVP 协作展示
- 基础测试保障

## 12. 推荐开发顺序

为了降低风险、提升可见成果速度，建议按以下顺序推进：

1. Character Shell 静态页
2. Character Shell 接真实数据
3. Crew Roster 与主龙虾配置
4. Loadout Studio 映射
5. Mission Hall 基础版
6. Mission 数据模型与 handoff
7. Nest Workspace 与共享记忆

## 13. 项目分工建议

### 13.1 产品 / 信息架构

负责：

- PRD
- 名词体系
- 交互流程
- 职业定义
- Mission 规则

### 13.2 视觉 / 交互设计

负责：

- 主龙虾与小龙虾视觉系统
- 页面结构设计
- 组件语言
- 动效语义

### 13.3 前端实现

负责：

- Lit 页面与组件
- 样式系统
- 数据映射层
- 响应式适配

### 13.4 系统能力

负责：

- Mission 模型
- Crew 配置
- Nest 数据结构
- Shared / Personal Memory
- handoff 机制

## 14. 关键里程碑

### M1：角色首页可见

完成标准：

- 有新的 `/character` 页面
- 有主龙虾和小龙虾基础视觉
- 有首页基本结构

### M2：角色首页接真实数据

完成标准：

- 角色壳层不再依赖纯静态数据
- 可以读取真实 OpenClaw 状态

### M3：小龙虾可配置

完成标准：

- 用户可以定义和编辑小龙虾
- 用户可以配置主龙虾与 crew 结构

### M4：Mission 协作可见

完成标准：

- 用户可看到任务拆解与小龙虾协作流
- 系统从纯角色展示进入真实协作展示

### M5：Nest 共享记忆成立

完成标准：

- Shared Memory / Personal Memory 分层成立
- 巢穴共享知识机制开始工作

## 15. 关键风险

### 15.1 过早重构底层

风险：

- 长时间看不到可见成果
- 返工成本高

控制：

- 先做 UI 壳层
- 先做映射

### 15.2 多人格混乱

风险：

- 小龙虾过度前台发言
- 用户不知道到底谁在说话

控制：

- 主龙虾始终是默认唯一对外人格
- 小龙虾主要通过 Mission 和 Crew 展示存在感

### 15.3 UI 过度花哨

风险：

- 丢失 OpenClaw 的工具效率感
- 影响可用性

控制：

- 视觉强化角色感
- 信息结构仍保持专业和高效

### 15.4 记忆边界不清

风险：

- 个体信息错误共享
- 多智能体协作混乱

控制：

- 先明确分层
- 先只读和人工晋升
- 自动化共享后置

## 16. 第一阶段结论

第一阶段最重要的目标不是把所有“龙虾智能体系统”一次性做完，而是：

- 建立新的角色化入口
- 让主龙虾和小龙虾团队真实可见
- 让 Mission、Loadout、Memory、World 形成统一前台壳层
- 为后续真正的多 Agent 协作和 Nest 共享系统建立可持续的结构

可用一句话总结本路线图：

> 先把 OpenClaw 做成一个有主龙虾、小龙虾团队、Mission Board 和 Loadout 的角色化控制壳；
> 再逐步将 Mission 协作、Nest Workspace、共享记忆和职业分工做成真实能力。
