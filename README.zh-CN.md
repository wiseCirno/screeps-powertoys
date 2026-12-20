# Screeps PowerToys

[下载 Windows x64 版](https://github.com/wiseCirno/screeps-powertoys/releases/latest) · [English](README.md) · [使用指南](docs/guide.zh-CN.md) · [开发与构建](docs/development.md)

在一个窗口里浏览 Screeps 世界地图、查看实时房间和建筑、编辑脚本模块、运行控制台指令、用表单或 JSON 编辑 Memory、按玩家或房间转账、查看行情、下单和核对交易收益、按玩家或房间查看 PvP 伤害、收发私信、查阅官方 API。

![示例账号的概览](docs/overview.png)

## 快速开始

1. 下载中文或英文 MSI 安装包，或直接运行便携 EXE。均需 WebView2，当前未签名。首次从 Screeps Atlas 升级请手动下载。
2. 在登录页打开「设置 → 常规 → 调试模式」，返回后即可查看示例数据。连接账号时请使用[官网生成的受限令牌](https://screeps.com/a/#!/account/auth-tokens)，[按需配置权限](docs/guide.md#endpoint-access)。
3. 点击头像进入设置。记住登录时，令牌保存在 Windows 凭据管理器中。退出登录会保留独立的本地账单和行情归档。提交脚本、执行指令、修改 Memory、发私信或确认[转账与交易](docs/guide.zh-CN.md#转账与交易)时会写入游戏账号。

**MCP 服务器** · 通过 stdio 查询分片快照、排行榜和 API 文档。可选桌面工具支持行情分析、财务统计和私信，转账、下单和发送私信需逐笔确认。[接入 Codex、DeepSeek Harness 或其他 MCP 客户端](docs/guide.zh-CN.md#mcp-服务器)。

## 智能体接手提示词

> 先阅读 [AGENTS.md](AGENTS.md) 和相关使用指南，检查工作区，用示例数据复现问题，再完成修改并运行相关测试。交付时说明验证结果和未验证的部分。本次任务为「填写具体需求」。

## 版权声明

Screeps PowerToys 是社区开发的非官方工具，与 Screeps 官方没有隶属关系。第三方组件遵循[各自的许可证](THIRD_PARTY_NOTICES.txt)。

Screeps World、[官方标志](https://screeps.com/a/logotype.svg)、游戏素材及[官方 API 文档](https://docs.screeps.com/api/)等官方内容的所有版权及最终解释权均归 Screeps 官方所有。
