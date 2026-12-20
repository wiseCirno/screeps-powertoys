# Screeps PowerToys

[Download for Windows x64](https://github.com/wiseCirno/screeps-powertoys/releases/latest) · [简体中文](README.zh-CN.md) · [User guide](docs/guide.md) · [Build and release](docs/development.md)

A Windows companion for Screeps World. Explore the world map, inspect live rooms and structures, edit script modules, run game console commands, edit Memory with forms or JSON, transfer resources, trade on the market, compare PvP damage by player or room, message players and search the official API.

![Overview with sample account data](docs/overview.png)

## Get started

1. Install the English or Chinese MSI, or run the portable EXE. Both require WebView2 and are unsigned. Upgrading from Screeps Atlas? Download this release manually once.
2. For sample data, open **Settings → General → Debug mode** on the sign-in screen. For your account, use a [restricted Screeps token](https://screeps.com/a/#!/account/auth-tokens). [Permissions by feature](docs/guide.md#endpoint-access)
3. Click your avatar for settings. Remembered tokens use Windows Credential Manager. Local market and ledger archives survive sign-out. Sending messages, confirming [transfers and trades](docs/guide.md#transfers-and-trading), committing scripts, running commands and applying Memory edits can change your game.

**MCP server** · Query snapshots and rankings over stdio. Optional desktop tools cover market research, finances and messages. Review each transfer, order or message before sending. [Connect Codex, DeepSeek Harness or another MCP client](docs/guide.md#mcp-server).

## Start a coding agent

> Read [AGENTS.md](AGENTS.md) and the relevant guide. Check the working tree, reproduce the issue with sample data, implement the requested change and run the affected tests. Report what you verified and any remaining limitations. Task — [describe the change].

## Copyright notice

Screeps PowerToys is an independent, unofficial community tool and is not affiliated with Screeps. Third-party components retain their [respective licenses](THIRD_PARTY_NOTICES.txt).

All copyrights and final authority over the interpretation of Screeps World, the [official logo](https://screeps.com/a/logotype.svg), game assets, the [official API documentation](https://docs.screeps.com/api/) and other official Screeps content belong to Screeps.
