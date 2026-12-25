# Screeps PowerToys

**[下载 Windows x64 版](https://github.com/wiseCirno/screeps-powertoys/releases/latest)** · [English](README.md) · [使用指南](docs/guide.zh-CN.md) · [开发与构建](docs/development.md)

Screeps PowerToys 是为 Screeps World 玩家开发的非官方 Windows 桌面工具。你可以比较房间收支、浏览分片地图、估算交易成本，也可以调试自己的脚本。[无需令牌即可体验演示账号](#快速开始)。

## 已实现的功能

点击功能名称跳到对应章节，点击图片查看大图。截图均使用内置演示账号。

| [概览](#概览) | [世界地图](#浏览分片) | [市场与转账](#查看行情与核对交易) |
| :---: | :---: | :---: |
| ![演示账号的能量趋势与房间预览](docs/screenshots/v0.8.2/zh-CN/overview.png) | ![矿物类型与丰度](docs/screenshots/v0.8.2/zh-CN/minerals.png) | ![K 线、MACD 与盘口深度](docs/screenshots/v0.8.2/zh-CN/market.png) |

| [房间与回放](#查看房间与回放) | [排行榜](#对比玩家与房间) | [开发工具](#调试脚本) |
| :---: | :---: | :---: |
| ![终端库存与同格壁垒](docs/screenshots/v0.8.2/zh-CN/room.png) | ![PvP 伤害与回放入口](docs/screenshots/v0.8.2/zh-CN/pvp.png) | ![分支与模块编辑器](docs/screenshots/v0.8.2/zh-CN/script.png) |

| [私信与设置](#使用桌面功能) | [本地入侵模拟](#本地入侵模拟) | [MCP 服务器](#mcp-服务器) |
| :---: | :---: | :---: |
| ![演示收件箱与会话](docs/screenshots/v0.8.2/zh-CN/messages.png) | ![演示房间中两支分队同时进攻，右栏显示成员血量](docs/screenshots/v0.8.5/zh-CN/fight.png) | ![MCP 工具目录与客户端配置](docs/screenshots/v0.8.2/zh-CN/mcp.png) |

## 快速开始

1. 下载中文或英文 MSI 安装包，或直接运行便携 EXE。Windows x64 版本需要 WebView2，目前未签名。首次从 Screeps Atlas 升级请手动下载。
2. **无需令牌即可体验。** 在登录页打开「设置 → 常规 → 显示演示账号」，返回登录页后选择演示账号。
3. 连接自己的账号时，在[官网生成受限令牌](https://screeps.com/a/#!/account/auth-tokens)，[按需配置权限](docs/guide.md#endpoint-access)。勾选记住登录后，令牌保存在 Windows 凭据管理器中。退出登录会保留本地行情和账单归档。

## 概览

查看账号余额、GCL、GPL 和 Power，对比各房间的能量采集、孵化、建造和维修开销。点击表格行可以预览房间，点击房间名进入实时视图。

## 浏览分片

给常用房间起昵称并置顶。切换图层时保留视野，再次打开地图时恢复位置和缩放。悬停可查看归属、预订者、控制器签名、矿物丰度或终端节点状态。

| 房间归属与置顶 | 终端网络 | 地图缓存设置 |
| :---: | :---: | :---: |
| ![房间归属与置顶主房](docs/screenshots/v0.8.2/zh-CN/pinned.png) | ![终端节点与连通关系](docs/screenshots/v0.8.2/zh-CN/network.png) | ![各类地图数据的缓存期限](docs/screenshots/v0.8.2/zh-CN/cache.png) |

## 查看行情与核对交易

对照订单簿查看 K 线、均线与 MACD。可以自行挂单，也可以在成交前查看库存和运费，应用会自动检查终端连通性。可以在房间之间转运资源，也可以向其他玩家转账。账单可以按资源筛选，历史记录缺失时，利润估算可能有偏差。

| 每日收支与账单 | 订单与终端检查 | 资源转运与转账 |
| :---: | :---: | :---: |
| ![每日收支与资源账单](docs/screenshots/v0.8.2/zh-CN/finance.png) | ![交易与终端检查](docs/screenshots/v0.8.2/zh-CN/trade.png) | ![向房间或玩家转账](docs/screenshots/v0.8.2/zh-CN/transfer.png) |

## 查看房间与回放

从概览、地图或排行榜进入房间。点选地块即可查看建筑及同格壁垒。可以回看最近收到的 60 帧，也能从 PvP 记录打开服务器仍保留的战斗回合。实时房间支持部分玩家装饰、双色旗帜和工地管理。点选或拖画道路、壁垒等工地，预览后一次提交。拆除建筑时，在确认框中连点两次拆除按钮即可。

| 回放时间轴 | 旗帜配色 | 建造与工地 |
| :---: | :---: | :---: |
| ![回放时间轴与控制器详情](docs/screenshots/v0.8.2/zh-CN/replay.png) | ![旗帜命名与配色](docs/screenshots/v0.8.2/zh-CN/flag.png) | ![连续选中八格道路的建造预览](docs/screenshots/v0.8.5/zh-CN/roads.png) |

## 对比玩家与房间

查看玩家在各房间造成的伤害，点击时间跳到对应战斗回合。房间排名单独列出占领、预订和活动数据。仅凭累计伤害无法判断战斗胜负。

![房间排行与领地分布](docs/screenshots/v0.8.2/zh-CN/rankings.png)

## 调试脚本

打开分支，编辑模块并审阅改动。查看指定分片的日志，运行控制台指令，在表单与 JSON 之间切换以检查或修改 Memory。API 文档可按对象、属性或方法搜索并复制示例。

| 控制台与日志 | Memory 编辑器 | API 文档 |
| :---: | :---: | :---: |
| ![分片控制台与日志](docs/screenshots/v0.8.2/zh-CN/console.png) | ![Memory 树与表单](docs/screenshots/v0.8.2/zh-CN/memory.png) | ![attackController 的 API 文档](docs/screenshots/v0.8.2/zh-CN/api.png) |

## 使用桌面功能

搜索会话、收发私信、预览 Markdown，按需开启通知。可以将应用最小化到托盘，调整文字大小、主题和地图渲染质量。诊断日志可按需开启并设置保留期限。

| 主题与地图渲染 | 诊断日志与保留时间 |
| :---: | :---: |
| ![主题与渲染设置](docs/screenshots/v0.8.2/zh-CN/appearance.png) | ![本地诊断日志设置](docs/screenshots/v0.8.5/zh-CN/diagnostics.png) |

## 本地入侵模拟

在「世界 → 入侵模拟」选择房间，设置分队路线、部件和强化，暂停或单步查看防守反应。在自己的主房中，可以用当前脚本和分片 Memory 的副本进行防守，演示账号采用基础防守。每次只模拟一个房间，最多 1,500 回合，全程不会向游戏发送指令。

[模拟设置与限制](docs/guide.zh-CN.md#本地入侵模拟) · [进攻策略](docs/assault.md)

| 分队路线 | 分队状态 |
| :---: | :---: |
| ![两支分队各自的进攻路线](docs/screenshots/v0.8.5/zh-CN/routes.png) | ![两支分队的本地模拟](docs/screenshots/v0.8.5/zh-CN/fight.png) |

<details>
<summary>展开查看部件强化与攻击范围</summary>

| 身体部件与强化 | 攻击范围 |
| :---: | :---: |
| ![部件与强化配置](docs/screenshots/v0.8.5/zh-CN/body.png) | ![选中单位的攻击范围](docs/screenshots/v0.8.5/zh-CN/range.png) |

</details>

## MCP 服务器

通过 stdio 接入 Codex 等客户端，使用 35 个 MCP 工具。可以先共享一个分片的快照，按需启用「桌面工具」查询行情、读取私信或运行本地模拟。

> 我一共有多少 U 矿？请按房间分别列出仓库和终端的库存，并注明快照时间。

[接入方式、工具清单与请求示例](docs/guide.zh-CN.md#mcp-服务器) · [游戏权限说明](docs/guide.md#endpoint-access)

**账号权限。** 桌面工具允许客户端读取余额、房间数据和私信，请仅对可信客户端开启。通过 MCP 转账、成交、挂单或发送私信，均需在 PowerToys 内逐笔确认。应用内的实时房间操作、脚本提交、控制台指令和 Memory 修改可能影响游戏。

## 智能体接手提示词

> 先阅读 [AGENTS.md](AGENTS.md) 和相关使用指南，检查工作区，用示例数据复现问题，再完成修改并运行相关测试。交付时说明验证结果和未验证的部分。本次任务为「填写具体需求」。

## 版权声明

Screeps PowerToys 是社区开发的非官方工具，与 Screeps 官方没有隶属关系。第三方组件遵循[各自的许可证](THIRD_PARTY_NOTICES.txt)。

Screeps World、[官方标志](https://screeps.com/a/logotype.svg)、游戏素材及[官方 API 文档](https://docs.screeps.com/api/)等官方内容的所有版权及最终解释权均归 Screeps 官方所有。
