# Screeps PowerToys

**[Download for Windows x64](https://github.com/wiseCirno/screeps-powertoys/releases/latest)** · [简体中文](README.zh-CN.md) · [User guide](docs/guide.md) · [Build from source](docs/development.md)

Screeps PowerToys is an unofficial Windows app for Screeps World. Compare room activity, explore a shard, check the cost of a trade or work on your bot. [Try the demo without a token](#get-started).

## Available features

Select a name to jump to that section or open a screenshot for a closer look. Screenshots use the built-in demo account.

| [Overview](#overview) | [World map](#explore-a-shard) | [Market and transfers](#review-trades-and-transfers) |
| :---: | :---: | :---: |
| ![Sample account, energy trends and room preview](docs/screenshots/v0.8.2/en/overview.png) | ![Mineral type and density](docs/screenshots/v0.8.2/en/minerals.png) | ![Candlesticks, MACD and order depth](docs/screenshots/v0.8.2/en/market.png) |

| [Rooms and replays](#inspect-a-room-or-replay-a-fight) | [Rankings](#compare-players-and-rooms) | [Developer tools](#debug-a-bot) |
| :---: | :---: | :---: |
| ![Terminal inventory and rampart](docs/screenshots/v0.8.2/en/room.png) | ![PvP damage and replay links](docs/screenshots/v0.8.2/en/pvp.png) | ![Branch and module editor](docs/screenshots/v0.8.2/en/script.png) |

| [Messages and settings](#use-the-desktop-tools) | [Local simulation](#local-invasion-simulator) | [MCP server](#mcp-server) |
| :---: | :---: | :---: |
| ![Sample inbox and conversation](docs/screenshots/v0.8.2/en/messages.png) | ![Two squads attacking a demo room, with squad health in the side panel](docs/screenshots/v0.8.5/en/fight.png) | ![MCP catalog and client setup](docs/screenshots/v0.8.2/en/mcp.png) |

## Get started

1. Choose the portable EXE or an English or Chinese MSI. The Windows x64 builds require WebView2 and are unsigned. If you still use Screeps Atlas, download the upgrade manually once.
2. **Try the demo without a token.** On the sign-in screen, open **Settings → General → Show demo account**, then return and select the sample account.
3. To connect your account, create a [restricted Screeps token](https://screeps.com/a/#!/account/auth-tokens) with the [permissions you need](docs/guide.md#endpoint-access). Remembered tokens use Windows Credential Manager. Local market and ledger archives survive sign-out.

## Overview

See account balances, GCL, GPL and Power alongside room activity. Compare energy harvested with energy spent on spawning, building and repairs. Select a row to preview a room or click its name to open the live view.

## Explore a shard

Pin rooms, give them local names and return to the same map position and zoom. Switch layers without losing the selected area. Hover for the owner, reservation, controller sign, mineral density or terminal node status.

| Room control and pins | Terminal connections | Map cache settings |
| :---: | :---: | :---: |
| ![Room control and a pinned home](docs/screenshots/v0.8.2/en/pinned.png) | ![Terminal nodes and connections](docs/screenshots/v0.8.2/en/network.png) | ![Cache lifetimes by map layer](docs/screenshots/v0.8.2/en/cache.png) |

## Review trades and transfers

Compare candlesticks, moving averages and MACD with the order book. Place an order or review energy costs before accepting a deal. The app checks terminal connectivity automatically. Send resources to rooms or players and filter the ledger by resource to review cash flow. Estimated margins depend on the available history.

| Cash flow and ledger | Trade and terminal checks | Transfers |
| :---: | :---: | :---: |
| ![Daily cash flow and resource ledger](docs/screenshots/v0.8.2/en/finance.png) | ![Deal and terminal checks](docs/screenshots/v0.8.2/en/trade.png) | ![Room or player transfer](docs/screenshots/v0.8.2/en/transfer.png) |

## Inspect a room or replay a fight

Open a room from Overview, a map tile or a ranking. Click a tile to inspect a building and its rampart. Scrub the last 60 received frames or open an archived PvP tick when available. Live rooms support some player decorations and two-color flags. Click or drag to plan roads, ramparts and other sites, then submit the selection together. Demolishing a completed structure takes two clicks on the confirmation button.

| Replay timeline | Flag colors | Construction sites |
| :---: | :---: | :---: |
| ![Replay controls and controller details](docs/screenshots/v0.8.2/en/replay.png) | ![Flag name and colors](docs/screenshots/v0.8.2/en/flag.png) | ![A road planned across eight tiles](docs/screenshots/v0.8.5/en/roads.png) |

## Compare players and rooms

Follow a player's damage across rooms, then jump to a reported tick. Check room ownership, reservations and activity separately. Damage totals alone cannot identify the winner of a fight.

![Room rankings and territory](docs/screenshots/v0.8.2/en/rankings.png)

## Debug a bot

Open a branch, edit a module and review the changes. Check logs on the selected shard, run console commands and inspect Memory as a form or JSON. Search the API reference by object, property or method and copy examples.

| Console and logs | Memory editor | API reference |
| :---: | :---: | :---: |
| ![Shard console and logs](docs/screenshots/v0.8.2/en/console.png) | ![Memory tree and form editor](docs/screenshots/v0.8.2/en/memory.png) | ![API reference for attackController](docs/screenshots/v0.8.2/en/api.png) |

## Use the desktop tools

Search conversations, preview Markdown and choose which private messages trigger notifications. Set the app to minimize to the tray, adjust text size and pick a map rendering preset. You can enable diagnostic logs and choose how long to keep them.

| Appearance and rendering | Diagnostic logs |
| :---: | :---: |
| ![Theme and rendering settings](docs/screenshots/v0.8.2/en/appearance.png) | ![Local diagnostic log settings](docs/screenshots/v0.8.5/en/diagnostics.png) |

## Local invasion simulator

Choose a room in **World → Invasion simulator**. Set squad routes, bodies and boosts, then pause or step through the response. Your own rooms can use a local copy of your active script and shard Memory. The demo uses basic defense. Each run covers one room for up to 1,500 ticks and sends no commands to the game.

[Simulation settings and limits](docs/guide.md#local-invasion-simulator) · [Attacker tactics](docs/assault.md)

| Squad routes | Squad status |
| :---: | :---: |
| ![Two independent routes](docs/screenshots/v0.8.5/en/routes.png) | ![Two squads in a local simulation](docs/screenshots/v0.8.5/en/fight.png) |

<details>
<summary>View creep loadouts and attack range</summary>

| Body parts and boosts | Attack range |
| :---: | :---: |
| ![Body parts and boosts](docs/screenshots/v0.8.5/en/body.png) | ![Attack range of a selected creep](docs/screenshots/v0.8.5/en/range.png) |

</details>

## MCP server

Connect a local stdio client such as Codex to the 35-tool catalog. Start with a shared shard snapshot. Optional **Desktop tools** add live prices, messages and local simulations.

> How much utrium do I have across all rooms? Show storage and terminal stock separately for each room and include the snapshot time.

[Setup, tool list and example requests](docs/guide.md#mcp-server) · [Game permissions](docs/guide.md#endpoint-access)

**Account access.** Desktop tools can expose balances, room data and private messages to the connected client. Enable them only for a client you trust. MCP transfers, deals, orders and messages each require approval in PowerToys. Live room edits, script commits, console commands and Memory changes in the app can affect your game.

## Start a coding agent

> Read [AGENTS.md](AGENTS.md) and the relevant guide. Check the working tree, reproduce the issue with sample data, implement the requested change and run the affected tests. Report what you verified and any remaining limitations. Task — [describe the change].

## Copyright notice

Screeps PowerToys is an independent, unofficial community tool and is not affiliated with Screeps. Third-party components retain their [respective licenses](THIRD_PARTY_NOTICES.txt).

All copyrights and final authority over the interpretation of Screeps World, the [official logo](https://screeps.com/a/logotype.svg), game assets, the [official API documentation](https://docs.screeps.com/api/) and other official Screeps content belong to Screeps.
