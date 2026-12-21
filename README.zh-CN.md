# Screeps PowerToys

**[下载 Windows x64 版](https://github.com/wiseCirno/screeps-powertoys/releases/latest)** · [English](README.md) · [使用指南](docs/guide.zh-CN.md) · [开发与构建](docs/development.md)

Screeps PowerToys 是一款非官方的 Screeps World 桌面工具。你可以从分片地图进入房间回看战斗，在本地测试自己的防守脚本，也可以在交易前查看订单深度和运费。

![演示房间中两支分队同时进攻，右栏显示升级封锁和各成员血量](docs/screenshots/v0.8.2/zh-CN/raid.png)

*演示中的 36 名进攻单位从北侧逼近主基地。另一队由 1 名 Claimer、1 名远程护卫和 2 名治疗组成，从东侧进入并封锁控制器升级。*

## 快速开始

1. 下载中文或英文 MSI 安装包，或直接运行便携 EXE。Windows x64 版本需要 WebView2，目前未签名。首次从 Screeps Atlas 升级请手动下载。
2. **无需令牌即可体验。** 在登录页打开「设置 → 常规 → 调试模式」，返回登录页后选择演示账号。本文配图均使用演示数据。
3. 连接自己的账号时，在[官网生成受限令牌](https://screeps.com/a/#!/account/auth-tokens)，[按需配置权限](docs/guide.md#endpoint-access)。勾选记住登录后，令牌保存在 Windows 凭据管理器中。退出登录会保留本地行情和账单归档。

## 已实现的功能

| 模块 | 可以做什么 |
| --- | --- |
| [概览](#概览) | 对比各房间的活动、能量收支和控制器进度，查看 GCL、GPL、Power 与账号资产。 |
| [本地入侵模拟](#本地入侵模拟) | 用实服脚本副本防守，自定义进攻编队、入口和路线，对比多次测试结果。 |
| [世界地图](#浏览分片) | 查看房间归属、签名、矿物和终端网络，管理缓存、房间昵称和置顶。 |
| [房间与回放](#查看房间与回放) | 检查同格对象、强化和库存，回看战斗，放置旗帜、管理工地和拆除建筑。 |
| [排行榜](#对比玩家与房间) | 按玩家或房间查看 PvP 伤害，跳转战斗回合，对比领地和活动数据。 |
| [市场与转账](#查看行情与核对交易) | 分析行情和盘口，成交、挂单、转移资源，核对账单和估算利润。 |
| [开发工具](#调试脚本) | 编辑脚本模块与 Memory，运行控制台指令，查看日志，搜索 API 文档。 |
| [桌面功能](#使用桌面功能) | 收发私信，设置通知与托盘行为，调整渲染质量、主题和诊断日志。 |
| [MCP 服务器](#mcp-服务器) | 通过 35 个工具查询快照与实时数据、运行模拟，逐笔确认写入操作。 |

## 本地入侵模拟

打开「世界 → 入侵模拟」，选择一个房间。在自己的主房中，「实服脚本」会把当前启用的 World 分支和分片 Memory 复制到独立的本地 V8 进程。Screeps 开源房间处理器负责结算移动、孵化、防御塔开火、维修、治疗和安全模式。演示账号使用基础防守。

- **规划进攻。** 从 7 套预设开始，或逐只编辑部件和强化。可以统一调整壁垒耐久，分别指定每队的入口、任务和最多 24 个路点。最多 6 队同时进场，每队最多 36 只，地形允许时满编队会尝试组成 6×6 方阵。
- **观察防守。** 每秒运行 1 至 20 回合，随时暂停或单步。点击 Creep 查看攻击范围，切换分队查看路线进度、伤害、血量与控制器攻击记录。
- **对比结果。** 重置到相同初始状态，改变一项条件再跑一次。模拟不会向游戏发送指令。每次只模拟一个房间，最多 1,500 回合，不包含其他房间、外部增援、远程 Memory 段和实时市场数据。[模拟指南](docs/guide.zh-CN.md#本地入侵模拟) · [进攻策略](docs/assault.md)

| 两支分队各自的进攻路线 | 封锁升级与主基地进攻 |
| --- | --- |
| ![两支分队各自的进攻路线](docs/screenshots/v0.8.2/zh-CN/routes.png) | ![封锁升级与主基地进攻](docs/screenshots/v0.8.2/zh-CN/squads-fight.png) |

| 部件与强化配置 | 选中单位的攻击范围 |
| --- | --- |
| ![部件与强化配置](docs/screenshots/v0.8.2/zh-CN/body.png) | ![选中单位的攻击范围](docs/screenshots/v0.8.2/zh-CN/range.png) |

## 概览

先查看过去 24 小时的能量收支和房间对比。点击房间名进入实时房间，点击行内其他位置切换预览。

![演示账号的能量趋势与房间预览](docs/screenshots/v0.8.2/zh-CN/overview.png)

## 浏览分片

给常用房间起昵称并置顶。切换图层时保留视野，再次打开地图时恢复位置和缩放。悬停可查看归属、预订者、控制器签名、矿物丰度或终端节点状态。

| 房间归属与置顶主房 | 矿物类型与丰度 |
| --- | --- |
| ![房间归属与置顶主房](docs/screenshots/v0.8.2/zh-CN/pinned.png) | ![矿物类型与丰度](docs/screenshots/v0.8.2/zh-CN/minerals.png) |

| 终端节点与连通关系 | 各类地图数据的缓存期限 |
| --- | --- |
| ![终端节点与连通关系](docs/screenshots/v0.8.2/zh-CN/network.png) | ![各类地图数据的缓存期限](docs/screenshots/v0.8.2/zh-CN/cache.png) |

## 查看房间与回放

从概览、地图或排行榜进入房间。点选地块即可查看建筑及同格壁垒。可以回看最近收到的 60 帧，也能从 PvP 记录打开服务器仍保留的战斗回合。实时房间支持部分玩家装饰、双色旗帜和工地管理，拆除建筑需要输入房间名确认。

| 终端库存与同格壁垒 | 回放时间轴与控制器详情 |
| --- | --- |
| ![终端库存与同格壁垒](docs/screenshots/v0.8.2/zh-CN/room.png) | ![回放时间轴与控制器详情](docs/screenshots/v0.8.2/zh-CN/replay.png) |

| 旗帜命名与配色 | 建造选项与剩余名额 |
| --- | --- |
| ![旗帜命名与配色](docs/screenshots/v0.8.2/zh-CN/flag.png) | ![建造选项与剩余名额](docs/screenshots/v0.8.2/zh-CN/build.png) |

## 对比玩家与房间

查看玩家在各房间造成的伤害，点击时间跳到对应战斗回合。房间排名单独列出占领、预订和活动数据。仅凭累计伤害无法判断战斗胜负。

| PvP 伤害与回放入口 | 房间排行与领地分布 |
| --- | --- |
| ![PvP 伤害与回放入口](docs/screenshots/v0.8.2/zh-CN/pvp.png) | ![房间排行与领地分布](docs/screenshots/v0.8.2/zh-CN/rankings.png) |

## 查看行情与核对交易

将采样 K 线、均线和 MACD 与当前订单簿对照。交易前自动检查终端连通性，并显示库存和运费。按资源筛选账单，比较现金流和估算利润。历史数据尚未补齐时，估算可能有偏差。

| K 线、MACD 与盘口深度 | 每日收支与资源账单 |
| --- | --- |
| ![K 线、MACD 与盘口深度](docs/screenshots/v0.8.2/zh-CN/market.png) | ![每日收支与资源账单](docs/screenshots/v0.8.2/zh-CN/finance.png) |

| 交易与终端检查 | 向房间或玩家转账 |
| --- | --- |
| ![交易与终端检查](docs/screenshots/v0.8.2/zh-CN/trade.png) | ![向房间或玩家转账](docs/screenshots/v0.8.2/zh-CN/transfer.png) |

## 调试脚本

打开分支，编辑模块并审阅改动。查看指定分片的日志，运行控制台指令，在表单与 JSON 之间切换以检查或修改 Memory。API 文档可按对象、属性或方法搜索并复制示例。

| 分支与模块编辑器 | 分片控制台与日志 |
| --- | --- |
| ![分支与模块编辑器](docs/screenshots/v0.8.2/zh-CN/script.png) | ![分片控制台与日志](docs/screenshots/v0.8.2/zh-CN/console.png) |

| Memory 树与表单 | attackController 的 API 文档 |
| --- | --- |
| ![Memory 树与表单](docs/screenshots/v0.8.2/zh-CN/memory.png) | ![attackController 的 API 文档](docs/screenshots/v0.8.2/zh-CN/api.png) |

## 使用桌面功能

搜索玩家与会话，预览 Markdown，选择私信通知方式。按设备调整主题、文字大小和地图渲染质量。诊断日志可按需开启并设置保留期限。

| 演示收件箱与会话 | MCP 工具目录与客户端配置 |
| --- | --- |
| ![演示收件箱与会话](docs/screenshots/v0.8.2/zh-CN/messages.png) | ![MCP 工具目录与客户端配置](docs/screenshots/v0.8.2/zh-CN/mcp.png) |

| 主题与渲染设置 | 本地诊断日志设置 |
| --- | --- |
| ![主题与渲染设置](docs/screenshots/v0.8.2/zh-CN/appearance.png) | ![本地诊断日志设置](docs/screenshots/v0.8.2/zh-CN/diagnostics.png) |

## MCP 服务器

可以接入 Codex、DeepSeek Harness 或其他支持 stdio 的客户端。先共享选定分片的快照，按需开启「桌面工具」查询实时数据或运行本地模拟。例如，可以让 Agent 执行下面的测试。

> 用 `invasion_setup` 找出我的房间两个可用入口。对同一份快照运行两次 `simulate_invasion`，都使用实服脚本防守。第一次派出远程四人方阵，第二次保留方阵，同时从另一侧派出控制器压制队。比较防御塔首次开火时间、完成孵化数、建筑伤害和升级封锁剩余时间。

[接入方式、工具清单与请求示例](docs/guide.zh-CN.md#mcp-服务器) · [游戏权限说明](docs/guide.md#endpoint-access)

**账号权限。** 桌面工具允许客户端读取余额、房间数据和私信，请仅对可信客户端开启。通过 MCP 转账、成交、挂单或发送私信，均需在 PowerToys 内逐笔确认。应用内的实时房间操作、脚本提交、控制台指令和 Memory 修改可能影响游戏。

## 智能体接手提示词

> 先阅读 [AGENTS.md](AGENTS.md) 和相关使用指南，检查工作区，用示例数据复现问题，再完成修改并运行相关测试。交付时说明验证结果和未验证的部分。本次任务为「填写具体需求」。

## 版权声明

Screeps PowerToys 是社区开发的非官方工具，与 Screeps 官方没有隶属关系。第三方组件遵循[各自的许可证](THIRD_PARTY_NOTICES.txt)。

Screeps World、[官方标志](https://screeps.com/a/logotype.svg)、游戏素材及[官方 API 文档](https://docs.screeps.com/api/)等官方内容的所有版权及最终解释权均归 Screeps 官方所有。
