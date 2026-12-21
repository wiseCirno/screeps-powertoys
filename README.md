# Screeps PowerToys

**[Download for Windows x64](https://github.com/wiseCirno/screeps-powertoys/releases/latest)** · [简体中文](README.zh-CN.md) · [User guide](docs/guide.md) · [Build from source](docs/development.md)

Screeps PowerToys is an unofficial desktop companion for Screeps World. Follow a fight from the shard map to a room replay, test your own defense script locally, or check what a trade will cost before you place it.

![Two squads attacking a demo room, with the controller block and squad health visible](docs/screenshots/v0.8.2/en/raid.png)

*In this demo, 36 creeps approach the base from the north. A claimer, a ranged guard and two healers enter from the east to block controller upgrades.*

## Get started

1. Choose the portable EXE or an English or Chinese MSI. The Windows x64 builds require WebView2 and are unsigned. If you still use Screeps Atlas, download the upgrade manually once.
2. **Try the demo without a token.** On the sign-in screen, open **Settings → General → Debug mode**, then return and select the sample account. All screenshots below use sample data.
3. To connect your account, create a [restricted Screeps token](https://screeps.com/a/#!/account/auth-tokens) with the [permissions you need](docs/guide.md#endpoint-access). Remembered tokens use Windows Credential Manager. Local market and ledger archives survive sign-out.

## Available features

| Area | What you can do |
| --- | --- |
| [Overview](#overview) | Compare room activity, energy use, controller progress, GCL, GPL, Power and account balances. |
| [Local invasion simulator](#local-invasion-simulator) | Test a copy of your active script against custom squads, choose routes and compare outcomes. |
| [World map](#explore-a-shard) | Inspect room control, signs, minerals, terminal links and cached terrain. Pin and rename rooms locally. |
| [Rooms and replays](#inspect-a-room-or-replay-a-fight) | Inspect stacked objects, boosts and inventories. View recent ticks, place flags, manage sites and demolish structures. |
| [Rankings](#compare-players-and-rooms) | Find PvP damage by player or room, open reported ticks and compare territories. |
| [Market and transfers](#review-trades-and-transfers) | Study quotes and order depth, trade, place orders, send resources and review the ledger. |
| [Developer tools](#debug-a-bot) | Edit modules and Memory, run commands, inspect logs and search the API reference. |
| [Desktop](#use-the-desktop-tools) | Exchange messages, configure notifications, use the tray and customize rendering, appearance and logging. |
| [MCP server](#mcp-server) | Connect a local client to 35 tools for snapshots, live queries, simulations and reviewed actions. |

## Local invasion simulator

Open **World → Invasion simulator** and select a room. For an owned room, **Active script** runs a local copy of your current World branch and shard Memory in a separate V8 process. The open-source Screeps room processor resolves movement, spawning, tower fire, repairs, healing and safe mode. The demo uses basic defense.

- **Plan the attack.** Pick from seven presets or edit individual bodies and boosts. Set rampart HP, an entry tile, a mission and up to 24 waypoints per squad. Six squads can enter together, with up to 36 creeps each. A full squad aims for a 6×6 formation where terrain permits.
- **Watch the response.** Run at 1–20 ticks per second, pause or step through a tick. Select a creep to see its attack range. Check each squad’s route progress, damage, HP and controller attacks.
- **Compare runs.** Reset to the same initial state, change one variable and run again. The simulator sends no game commands. It models one room for up to 1,500 ticks. Other rooms, external reinforcements, remote segments and live market data are outside its scope. [Simulation guide](docs/guide.md#local-invasion-simulator) · [Attacker tactics](docs/assault.md)

| Two independent routes | Controller pressure and base assault |
| --- | --- |
| ![Two independent routes](docs/screenshots/v0.8.2/en/routes.png) | ![Controller pressure and base assault](docs/screenshots/v0.8.2/en/squads-fight.png) |

| Body parts and boosts | Attack range of a selected creep |
| --- | --- |
| ![Body parts and boosts](docs/screenshots/v0.8.2/en/body.png) | ![Attack range of a selected creep](docs/screenshots/v0.8.2/en/range.png) |

## Overview

Compare energy flow and activity across rooms over the last 24 hours. Click a room name to enter it or the rest of its row to change the preview.

![Sample account, energy trends and room preview](docs/screenshots/v0.8.2/en/overview.png)

## Explore a shard

Pin rooms, give them local names and return to the same map position and zoom. Switch layers without losing the selected area. Hover for the owner, reservation, controller sign, mineral density or terminal node status.

| Room control and a pinned home | Mineral type and density |
| --- | --- |
| ![Room control and a pinned home](docs/screenshots/v0.8.2/en/pinned.png) | ![Mineral type and density](docs/screenshots/v0.8.2/en/minerals.png) |

| Terminal nodes and connections | Cache lifetimes by map layer |
| --- | --- |
| ![Terminal nodes and connections](docs/screenshots/v0.8.2/en/network.png) | ![Cache lifetimes by map layer](docs/screenshots/v0.8.2/en/cache.png) |

## Inspect a room or replay a fight

Open a room from Overview, a map tile or a ranking. Click a tile to inspect a building and its rampart. Scrub the last 60 received frames or open an archived PvP tick when available. Live rooms also support player decorations, flags and construction. Demolition requires typing the room name.

| Terminal inventory and rampart | Replay controls and controller details |
| --- | --- |
| ![Terminal inventory and rampart](docs/screenshots/v0.8.2/en/room.png) | ![Replay controls and controller details](docs/screenshots/v0.8.2/en/replay.png) |

| Flag name and colors | Construction options and remaining slots |
| --- | --- |
| ![Flag name and colors](docs/screenshots/v0.8.2/en/flag.png) | ![Construction options and remaining slots](docs/screenshots/v0.8.2/en/build.png) |

## Compare players and rooms

Follow a player's damage across rooms, then jump to a reported tick. Check room ownership, reservations and activity separately. Damage totals alone cannot identify the winner of a fight.

| PvP damage and replay links | Room rankings and territory |
| --- | --- |
| ![PvP damage and replay links](docs/screenshots/v0.8.2/en/pvp.png) | ![Room rankings and territory](docs/screenshots/v0.8.2/en/rankings.png) |

## Review trades and transfers

Compare sampled candles, moving averages and MACD with the current order book. Check terminal connectivity, stock and energy costs before a deal. Filter the ledger by resource to compare cash flow and estimated margins. Partial history can affect estimates.

| Candlesticks, MACD and order depth | Daily cash flow and resource ledger |
| --- | --- |
| ![Candlesticks, MACD and order depth](docs/screenshots/v0.8.2/en/market.png) | ![Daily cash flow and resource ledger](docs/screenshots/v0.8.2/en/finance.png) |

| Deal and terminal checks | Room or player transfer |
| --- | --- |
| ![Deal and terminal checks](docs/screenshots/v0.8.2/en/trade.png) | ![Room or player transfer](docs/screenshots/v0.8.2/en/transfer.png) |

## Debug a bot

Open a branch, edit a module and review the changes. Check logs on the selected shard, run console commands and inspect Memory as a form or JSON. Search the API reference by object, property or method and copy examples.

| Branch and module editor | Shard console and logs |
| --- | --- |
| ![Branch and module editor](docs/screenshots/v0.8.2/en/script.png) | ![Shard console and logs](docs/screenshots/v0.8.2/en/console.png) |

| Memory tree and form editor | API reference for attackController |
| --- | --- |
| ![Memory tree and form editor](docs/screenshots/v0.8.2/en/memory.png) | ![API reference for attackController](docs/screenshots/v0.8.2/en/api.png) |

## Use the desktop tools

Search conversations, preview Markdown and choose which messages trigger notifications. Adjust the theme, text size and map rendering quality. Diagnostic logging is optional and supports automatic expiry.

| Sample inbox and conversation | MCP catalog and client setup |
| --- | --- |
| ![Sample inbox and conversation](docs/screenshots/v0.8.2/en/messages.png) | ![MCP catalog and client setup](docs/screenshots/v0.8.2/en/mcp.png) |

| Theme and rendering settings | Local diagnostic log settings |
| --- | --- |
| ![Theme and rendering settings](docs/screenshots/v0.8.2/en/appearance.png) | ![Local diagnostic log settings](docs/screenshots/v0.8.2/en/diagnostics.png) |

## MCP server

Connect Codex, DeepSeek Harness or another stdio client. Start with the shared shard snapshot. Optional **Desktop tools** add live queries and local simulations. For example, ask your agent to run this comparison.

> Use `invasion_setup` to find two open entrances in my room. Reuse the same snapshot for two `simulate_invasion` runs with my active script. Send a quad first, then the same quad plus a controller squad on the other side. Compare the first tower shot, spawn completions, structure damage and remaining upgrade block.

[Setup, tool list and example requests](docs/guide.md#mcp-server) · [Game permissions](docs/guide.md#endpoint-access)

**Account access.** Desktop tools can expose balances, room data and private messages to the connected client. Enable them only for a client you trust. MCP transfers, deals, orders and messages each require approval in PowerToys. Live room edits, script commits, console commands and Memory changes in the app can affect your game.

## Start a coding agent

> Read [AGENTS.md](AGENTS.md) and the relevant guide. Check the working tree, reproduce the issue with sample data, implement the requested change and run the affected tests. Report what you verified and any remaining limitations. Task — [describe the change].

## Copyright notice

Screeps PowerToys is an independent, unofficial community tool and is not affiliated with Screeps. Third-party components retain their [respective licenses](THIRD_PARTY_NOTICES.txt).

All copyrights and final authority over the interpretation of Screeps World, the [official logo](https://screeps.com/a/logotype.svg), game assets, the [official API documentation](https://docs.screeps.com/api/) and other official Screeps content belong to Screeps.
