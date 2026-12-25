# Screeps PowerToys user guide

[Home](../README.md) · [简体中文](guide.zh-CN.md)

| View | What you can do |
| --- | --- |
| Overview | Check credits, CPU Unlocks, Pixels, Access Keys and monthly Expansion and Power ranks. Inspect GCL, GPL, room maps and 24-hour trends across owned and reserved rooms. |
| World | Explore the World map, PvP rankings and Room rankings, inspect rooms and replays, or test room defenses in the local Invasion simulator. |
| Market | Open Quotes to browse market data and trade. Open Personal data for cash flow, trade history and estimated margins. |
| Transfer | Send a resource once to a room or a player on the selected shard. |
| Messages | Search for a player, preview Markdown and exchange private messages across shards. |
| API reference | Search the official API by object, property or method and copy examples. |
| Developer tools | Edit script modules, run console commands, watch shard logs and inspect or edit Memory. |
| MCP server | Search tools, inspect sharing status, try requests and copy stdio client settings. |

<details>
<summary>Market preview</summary>

![Quotes, daily candles, MACD and market depth in the demo account](screenshots/v0.8.2/en/market.png)

</details>

PowerToys starts in English. Choose English, 简体中文, 繁體中文, Français, 한국어, Español, Русский or 日本語 under **Settings**.

## Connect

Open **Settings** on the sign-in screen to adjust appearance, language and startup. To try sample data, turn on **General → Show demo account** and return. The demo is disabled by default and independent of diagnostics. Turning it off exits the demo.

1. Start the portable executable or run an MSI from the release page. The builds are unsigned.
2. Use **Get token** to sign in on [the official site](https://screeps.com/a/#!/account/auth-tokens). Create a dedicated restricted token following [Screeps' token documentation](https://docs.screeps.com/auth-tokens.html). Enter only that token in PowerToys.
3. **Remember me** is on by default. On Windows, a successful sign-in saves the token to the current user's local Windows Credential Manager. The app remembers the account ID and name with the credential and verifies the account before the first online read. Older saved credentials need one online check to upgrade. Uncheck the box on shared computers.
4. PowerToys starts on the first shard with an owned room. Choose a different shard under Settings → General → Workspace, or return to Automatic. PowerToys finds reserved rooms from the shard map automatically. Turning off **Remember me** deletes the credential and keeps this session active. **Sign out** clears both the session and the credential. Closing the window keeps a remembered login. If the server is unavailable, retry or forget the saved login.

The Rust gateway sends the full token only to Screeps via HTTPS or its secure WebSocket. The embedded confirmation page receives only the eight-character token prefix. Session-only tokens stay in memory until disconnect or exit. The dashboards use read access, including a POST for map statistics. Creating or removing flags and construction sites, demolishing structures, sending messages, confirming Terminal actions, running console commands and applying Memory edits can change your game. Committing a script updates the selected branch on the server and can change the running bot. Settings are local. The automatic dashboard cache includes the displayed transactions. Separate archives for transactions and quotes are optional. Both are stored locally without additional encryption. Disable them and save before sharing a machine. Signing out does not revoke a token or delete saved preferences. Revoke tokens on Screeps.

## Live rooms and console

- Overview and World use the [Screeps renderer](https://github.com/screeps/renderer). A loading placeholder remains until terrain, room data and WebGL are ready. Hover over Replay for connection status and tick. In **World**, use the wheel, pinch or +/− to scale the entire room from 40% to 500%. Hover to highlight a tile. Drag with the left or middle mouse button to pan. Right-click menus are disabled on the maps. Click an outside edge to open the neighboring room.
- Click a tile to inspect its objects. Buildings open first and you can expand the rampart underneath. Creep body dots follow the actual part order. Dark areas show damage and outlined parts have boosts. Hover or focus a dot to see the part, hits and boost.
- The lower-left tools in a live room are **View / Pan**, **Create flag** and **Construct**. For a flag, click a tile and choose a name and two colors. While the room loads you can see the tools, with editing disabled until both terrain and a live frame arrive. For roads, ramparts and other repeatable structures, click individual tiles or drag to draw. Pan with the middle mouse button. Click a selected tile again to remove it, or undo the last tile. Review the highlighted plan, shard and room, then use **Place construction site** to confirm the batch. You can keep drawing after submission. Spawns and single-instance structures have individual dialogs.
- Sites are sent in order. Esc cancels the draft or stops any remaining requests. It cannot undo a request already sent. A failure stops the batch. Check the game if the outcome is unknown. The preview uses local counts, and the game can reject sites if you reached the global limit in other rooms. The demo simulates placements until sign-out. Replay is read-only.
- Select a tile and use the object's own **Delete flag**, **Cancel construction** or **Demolish structure** button. Expand a secondary object first if the tile is shared. Check the room, coordinates and object. To demolish a completed structure, click the confirmation button twice within four seconds. Moving focus away from the button cancels the first click. Wait for the room to update. Check the game before repeating any request with an uncertain outcome.
- Room controls, the room background and the world map menu use the dark colors of your chosen theme. Live rooms and previews can load player decorations using `game/room-decorations`. The app fetches supported PNG and SVG textures from the Screeps decorations bucket without sending the game token. Missing layers are skipped. Historical archives omit current decorations.
- **Replay** becomes available after two frames. It plays up to 60 recently received frames from memory. Pause, step or scrub, then select **Live** to catch up. Changing rooms starts a new recording.
- **World → World map** starts at 63% on the first home and remembers the center and zoom on this device per account and shard. Drag to pan, pinch or scroll to zoom, and click a room to enter. Select **World map** to return. Each +/− step changes the scale by nine points. Use the crosshair to recenter on your first home. Hover over a room to see the owner or reservation, level, Power status and any available controller sign.
- Hover over a room in the sidebar to edit its nickname or pin it above the other rooms. Search by nickname or room code. Clear the nickname field and apply to remove it. Pins and nicknames are local to this account and shard.
- The upper-right picker offers **None**, **Room control** (default), **Minerals** and **Terminal network** without moving the view. Circular mineral badges use color and a letter to identify the mineral. Size indicates density. Hover to see the mineral name and density (Low, Moderate, High or Ultra). White nodes are active, amber nodes are damaged but active and red nodes are regrowing. Blue lines join adjacent active nodes. Hover to see hits. Node data refreshes about every 30–45 seconds while the layer is open. Check connectivity again at trade time.
- In **Settings → Map cache**, adjust each lifetime separately. The defaults are 3 months (90 days) for terrain, forever for mineral type, density and fixed mineral and energy sources, 1 hour for player structures and 1 day for NPC strongholds. The world map, rooms and previews share local terrain by shard across restarts.
- At 45% zoom and above, visible rooms receive live layouts. The map can show known fixed structures from cache first. The map feed groups a player's creeps and buildings together, so unclassified points stay live only. Player creeps update each tick and their positions are never saved to disk.
- **Force refresh map** in the lower right invalidates the current shard's map cache, refreshes ownership, signs, terrain, minerals and terminal nodes, and reconnects the visible layout stream. Nearby sectors load first. Distant tiles refresh when you pan to them. Your position, zoom and selected layer stay the same.
- At 45% and above the map overlays roads, structures and other room objects. **None** hides badges to show these pixels clearly. Up to 640 visible rooms closest to the center share a WebSocket connection. Leaving the map stops layout subscriptions.
- Click a building, unit or resource to show its details in the upper right. The selection ring and details follow the current frame. Click × to clear the selection. Creeps appear after spawning.
- **Developer tools** opens on Console. Use the sidebar to switch tools without losing the current drafts or log history. **Back to app** returns to your previous dashboard.
- **Script** loads existing branches and modules. Select a text module and edit the JavaScript. Ctrl+S opens review. **Commit to branch** explicitly sends changes. The [Screeps code API](https://docs.screeps.com/commit.html) writes the whole branch, so PowerToys reads the latest modules again, stops on a conflicting edit to this module and keeps other modules, including binary files, intact. Avoid concurrent deployments during the final read and write. Changes to the active branch affect the running bot.
- Console listens for logs, errors and results on your selected shard. Use Ctrl+Enter or Run to send a command to the game. Try `Game.time`. Up and Down recall recent commands. PowerToys keeps up to 500 output lines and 50 commands in the current view. The demo only simulates a few examples.
- Open **Developer tools → Memory** to fetch a snapshot. Select a key to edit its fields in Form or switch to highlighted JSON for structural changes. The views share a draft. Review the old and new values before applying. Changes to a single existing field target only that field. The app checks the current value before submission. If it has changed, refresh and review again.
- Ordinary keys use the Memory endpoint. Names containing a literal dot, such as `Worker.1`, require POST `user/console` for a fixed assignment that checks the original value again in the game tick. The app never replaces the root. A queued change can still be rejected or overwritten by the game. Refresh after the next tick to verify.
- The live connection is foreground-only. The app does not send scripts, logs, console commands or Memory to MCP or save them in dashboard archives.
- On an API limit, use the prompt above your avatar. For one-click confirmation, enable **Settings → General → One-click API limit approval** (off by default). This opens the [Screeps approval page](https://docs.screeps.com/auth-tokens.html) once per cooldown. Click Proceed on that page to request two hours without limits. Complete any required verification yourself. A failed write is never replayed.

### Local invasion simulator

| Assign a route to each squad | Select a creep to check its range |
| --- | --- |
| ![Planning separate routes for two squads](screenshots/v0.8.5/en/routes.png) | ![A ranged attacker's reach, body and boosts](screenshots/v0.8.5/en/range.png) |

1. Open **World → Invasion simulator** from a room or choose a room in the sidebar. To use another room, type its code and press Enter. The desktop app defaults to **Active script** for your own rooms. Starting or stepping for the first time reads the active World branch and a copy of the shard's Memory. Simulation actions never send game commands. If the read or script fails, you can explicitly select **Basic defense**. Demo and other players' rooms use basic defense.
2. Pick a highlighted edge tile or choose a side and coordinates. Leave rampart HP blank for the room's original values, enter zero to remove all ramparts or enter a common HP value. Constructed walls retain their own HP.
3. Click **+** next to the squads in the right panel. Deploy up to six squads of up to 36 creeps each. Use the A–F tabs to choose a mission, entry and preset for each squad. For example, send 36 attackers from the north while a claimer, a ranged guard and two healers approach the controller from the east. A full squad aims for a 6×6 square on open terrain and spreads out at bottlenecks. Each attacker needs MOVE and must fit both limits, 50 parts and 12,900 spawn energy. The energy cap assumes a fully built RCL 8 origin room (3 spawns and 60 extensions), independent of the target. Boosts do not change the [cost per part](https://docs.screeps.com/api/#Constants). A controller squad needs CLAIM. A base squad needs an attack or dismantling part.
   - Draw up to 24 ordered waypoints per squad on interior tiles free of natural walls. Finish with Esc or the completion button. Undo, click an individual coordinate to remove it, or clear the current route.
   - Colored lines connect the waypoints. The planner finds the paths between them. A claimer or an offensive lead must get within one tile to advance. Squads with no remaining waypoints pursue their mission directly.
4. Start, pause, advance one tick or change speed from 1 to 20 ticks per second in the right panel. The sidebar shows each attacker's HP. The dashed ring marks the current objective. Select a creep to see ranged reach in blue (3 tiles), melee reach in red (1 tile) or dismantling reach in yellow (1 tile without melee). Broken parts do not count. Toggle the panel at the top right. Zoom with the wheel or a pinch, pan by dragging, or click an object to inspect it before or during combat. Reset reuses the same room, initial script and Memory for comparisons. Refresh reads a new snapshot. Leaving the simulator discards the copies.

If all squads target the controller, the first successful `attackController` wins. When any squad targets the base, blocking upgrades supports the attack. Victory requires destroying all towers and spawns within 1,500 ticks. If neither exists, other core structures become targets. Switch tabs during combat to inspect route progress, structure damage and individual HP. See [attack tactics](assault.md).

Your script runs in a separate local V8 process. Each tick the open-source Screeps room processor resolves spawning, movement, hauling, combat, repairs, building and safe mode. The simulation uses one room and a local pathfinder. Other rooms, external reinforcements, live market data, remote segments and inter-shard data are unavailable. Room and script reads may also differ in time. Use this to compare setups. Actual battles may play out differently.

## Desktop

In **Settings → General**, **Launch at Windows sign-in** applies to the current Windows user. **Start minimized** applies to manual launches too. Both start off. Disable automatic launch before moving a portable EXE or uninstalling.

Click your avatar in the lower left for **Personalization**, **Settings** or **Sign out**. Search Settings by category or by an option such as “font”. General contains the language, workspace, market colors and tray behavior. Messages & notifications controls alerts and the send key. Local history controls snapshot and archive retention.

Messages and API reference each use the sidebar for their own search and navigation. Use **Back to app** to return to the previous dashboard. Opening Settings with Ctrl+, from a conversation or API entry preserves your draft or reading position when you return.

Choose system, light or dark mode under **Settings → Appearance**. All presets use the system UI font by default. On Windows, open the font picker to scroll through installed font families, search by localized or English name and press Enter to apply. The catalog stays on the device. DM Sans is also bundled. Adjust colors and fonts per mode, scale the interface or turn off animations. Choosing another preset clears per-mode customizations. Ctrl+, opens Settings.

Click the sidebar icon at the far left of the title bar to hide the entire sidebar or pin it open. This also works on secondary pages. Pause briefly over the icon to slide the hidden sidebar over the current view. Move away to dismiss it. When maximized, you can also pause at the left edge of the screen.

Use the arrows next to the sidebar icon, your mouse’s back and forward buttons, or Alt + ← / → to revisit pages and rooms. Hold the middle mouse button to pan the world or room map. Releasing it won’t open a room or select an object.

Ctrl+1 through Ctrl+9 open Overview, Quotes, Transfer, Personal data, PvP rankings, Room rankings, Messages, API reference and MCP server respectively.

With a touchscreen, drag the title bar to move a window. Drag an edge or corner to resize it. Use the window controls to minimize, maximize or restore.

Windows remembers the last normal window size, position and maximized state when you close PowerToys. **Start minimized** still takes priority. Restore from the taskbar to return to the saved view.

In **Settings → Appearance → Map rendering**, choose **Performance** for integrated graphics, **Standard** for the original settings (default) or **Quality** for sharper details. Performance reduces the resolution of the world map and room views, and caps animations at 15 FPS in Overview and 20 FPS in rooms. Live updates and replay timing stay the same.

**Close to system tray** is off by default. Turn it on in Settings → General to hide the window on close. Click the tray icon to restore the window or right-click and choose **Quit** to end the session.

**New message notifications** are on by default. The native process checks every 30 seconds while signed in, including in the tray. The first check sets a baseline. In **Settings → Messages & notifications**, choose whether new unread messages show the sender, a short text preview, both or neither. Both details are hidden by default. Windows may retain previews in the notification center or show them on the lock screen. **Test notification** uses a local sample. Use the MSI installer for Windows notifications.

### Diagnostics

Open **Settings → Diagnostics → Log level**. New installations start with logging off. An existing installation with logging enabled keeps **Standard** after upgrading. The demo account is a separate setting.

- **Standard** records network route categories, HTTP status, time to response headers, remaining quota and live connection changes. While the window is visible, it summarizes map drawing, long tasks, errors and MCP activity about every 15 seconds.
- **Debug mode** includes Standard and adds the current view, desktop MCP tool timings and simulator process events. Every 5 seconds, even in the tray, it samples CPU, working set, private committed memory, handle counts and available GPU memory counters for the app and its WebView2 processes. CPU percentages use the full machine as 100% and need two samples. A missing counter means the value was unavailable.

In Debug mode, if the same WebView2 renderer leads CPU usage among renderers at 10% or more of total CPU for two consecutive samples, the log records CPU by thread group once a second for up to 20 seconds. Look for `burst` in the resource records. Sampling returns to the normal interval when the renderer exits or drops below 5% for three consecutive readings. There is a five-minute cooldown. Only group totals are saved, without thread names or call stacks. View records include counts and pixel totals for tracked room textures and world map tiles. These help check cleanup after navigation and do not measure total memory usage.

To investigate a spike, note the local time and what you were doing, then switch back to **Standard** or **Off**. Open the log folder to find local JSONL files by UTC date. Standard files (`powertoys-*.jsonl`) are capped at 4 MiB a day and debug files (`perf-powertoys-*.jsonl`) at 48 MiB a day. Retention is 1, 3, 7 (default), 14 or 30 days. Shortening it prunes expired files immediately. Turning logging off stops new entries and keeps the expiry policy. Confirm **Clear logs** to erase the logs. Neither level records tokens, arguments, response bodies, scripts or messages.

### Search the API

Open **API reference** with Ctrl+8. Press Ctrl+K, type a name such as `Creep.moveTo`, then press Enter. The left pane lists objects and matching members. Follow cross-references in the reading pane, read highlighted examples, copy the original code, go back or open the exact section on [Screeps Docs](https://docs.screeps.com/api/). The reference keeps the original English content. It downloads from the official site on first use, including in demo mode, without a token. PowerToys caches it locally and refreshes on opening after 24 hours or when requested. Offline reads use the last successful copy. The reader excludes scripts, embedded media and off-site links. Select an object to expand or collapse it. Properties and methods are listed separately. Colors mark each level of a name such as `Game.market.getOrderById()`.

A strikethrough marks deprecated members. CPU dots follow the official reference. Gray means negligible cost, green low, amber medium and red high. Purple marks actions that cost an extra 0.2 CPU when they return OK. Entries without a rating have no dot.

The first sync displays skeletons for each dashboard. Background refreshes keep the previous snapshot visible with a thin progress animation on the cards. Turn off interface animations in Appearance or use reduced motion in your OS.

The desktop shell adapts the [tauri-ui](https://github.com/agmmnn/tauri-ui) external link guard and uses the shadcn/ui registry components, Radix primitives and tw-animate-css. See [third-party notices](../THIRD_PARTY_NOTICES.txt).

### Messages and updates

**Messages** uses one inbox across shards. Open a thread, search by partial name or enter a full player name. The page refreshes every 30 seconds while visible. Use Ctrl+Enter to send (change to Enter in Settings → Messages & notifications) and Shift+Enter for a new line. Preview Markdown before sending. Room and replay links open in your browser. Other URLs are shown as text. Remote images and embedded HTML are disabled. Long messages over 16,000 characters display as plain text.

Threads, drafts and local read indicators live only in the current session. PowerToys does not send read receipts or automatically retry failed sends. If delivery is uncertain, refresh before trying again. The demo never sends real messages.

**Settings → About** links to GitHub Releases. While the app runs it checks for a stable release every 24 hours by default. Choose 1, 6 or 12 hours, 1 or 7 days, or manual checks only. Click the version beside the logo to download an update. The check sends no Screeps token and installs nothing.

### Endpoint access

| Page | Screeps endpoints |
| --- | --- |
| Connection | `auth/me`, `game/shards/info` |
| Removal in live rooms | POST `game/remove-flag` for your flag. Construction sites and structures use GET `game/room-objects` to verify the target and POST `game/add-object-intent` to request removal. |
| Live room tools | POST `game/create-flag` or `game/create-construction` after confirmation. Flags and spawns also use POST `game/gen-unique-flag-name` and `game/check-unique-flag-name` or their `-object-name` equivalents. |
| World map | POST `game/rooms` for terrain, POST `game/map-stats` for layers and WebSocket `roomMap2` for layouts. |
| Live room / console | WebSocket events for rooms and console. POST user/console only for running commands. |
| Script | GET user/branches and GET user/code to read. POST user/code only to commit. |
| Memory | GET user/memory to inspect, POST user/memory to apply changes or POST user/console for literal dots. |
| Monthly ranks (optional) | GET `leaderboard/find` for World and Power |
| Overview | `game/world-size`, `game/map-stats`, `user/overview`, `game/room-objects`, `game/room-overview`, `game/room-terrain`, `game/time` |
| PvP rankings and room rankings | `game/world-size`, `game/map-stats`, optionally `experimental/pvp` for replay ticks and public `room-history` blocks on playback |
| Market | `game/market/orders-index`, `game/market/orders`, `game/market/stats`, `game/world-size` |
| Financial statistics | `user/money-history`, `game/world-size`, `game/market/stats` |
| Transfers and trading (optional) | GET `auth/me`, `user/rooms`, `game/room-objects`, `game/time`, `user/find` for player lookup and `game/market/orders` for direct deals. Confirming uses POST `user/console`. GET `user/memory` reads the receipt. Player suggestions reuse the shard rankings. |
| Messages (optional) | GET `user/messages/index`, `user/messages/list`, `user/find`. Allow POST `user/messages/send` only for sending. |

With Remember me enabled, the app keeps the latest dashboard snapshots in local WebView storage per account and shard. This includes room data, market books and financial rows. PowerToys does not encrypt these snapshots. Changing the lifetime in Settings takes effect immediately. Visible pages refresh on expiry (one hour by default) or on demand. Failed reads leave the last snapshot available. A missing page or modified data scope requires a first fetch. The market queue can continue to fill gaps while you use other pages. Server limits still apply.

Choose Session only for snapshots, turn off Remember me or disconnect to clear the account's dashboard snapshots. Ledger and market archives have independent retention settings and both default to 30 days.

### Refresh behavior

On the first overview sync, home rooms appear in batches while the shard scan locates reservations. Totals are provisional until the scan finishes. Terrain loads when you view a room. Within one login, transfers and trading reuse room inventory for up to two minutes and the order book for up to 30 seconds. Refresh to request fresh data. Order preview and submission always use live checks. A failed read may retry once after a short delay. Sends and orders are never retried automatically.

## Transfers and trading

**Transfer** uses a single source terminal and a positive integer. Pick an item from the inventory or resource menu. Type a room name directly, or type part of a player name and select a match from this shard’s rankings to see their terminals. You can also submit a full name. Check the owner and destination in the preview. No friend list or recurring schedule is involved. Inventory excludes storage.

**Market → Trade** opens a separate view for the selected resource. Enter a quantity, drag the slider or pick a percentage. Purchases use available capacity. Sales and transfers use stock. Direct deals also account for freight and order size. **Buy** and **Sell** each target one selected order at its quoted price. **Limit buy** and **Limit sell** create listings at your chosen price (up to three decimals). Only terminal resources are supported. Account items such as pixels are excluded. [Listing fees](https://docs.screeps.com/api/#Game.market.createOrder) are 5% of the order value. Check available stock, credits and competing bot actions first. Background market reads pause while the trading desk is open. The two sides share a single order book. If the server limits requests, a recent book may remain visible with its timestamp and a warning.

Direct buy and sell orders automatically check routes with a read-only console query for up to 88 distinct rooms. Changing your terminal, refreshing the order book or selecting an unchecked destination starts a new check. A failed check can be retried by refreshing the book. **Connected** filters the book at the shown tick. Unmarked rooms were not checked. Orders and freight estimates alone cannot establish [terminal connectivity](https://docs.screeps.com/api/#Game.map.hasTerminalConnection). Direct deals and transfers check again in the execution tick. If disconnected, the draft stays open and the receipt can suggest other reachable terminals. Check stock and cooldown before submitting again.

**Review details** reads live data without writing. One confirmation is valid for 45 seconds. The native gateway checks the account, terminals and terms again, then sends a fixed, short-lived game command. The token's console permission allows arbitrary game commands outside this app. Grant it only if you use these features and protect the token. MCP transfers and trades require desktop tools and a separate confirmation in the app for each action. MCP clients cannot run arbitrary console commands.

A short receipt replaces the previous PowerToys receipt at `Memory._sptV1`. A second fixed command can look for a matching transaction or listing. An accepted command does not prove execution. Terminal connectivity, competing intents or a partial fill can change the outcome. If verification fails, check the game before trying again. PowerToys never resubmits automatically. Refresh cached dashboards after trading. Demo mode uses synthetic data and skips all writes.

## MCP server

Sign in with **Remember me**, select a shard and open **MCP server** (Ctrl+9). Enable sharing. The client launches the executable with `--mcp-stdio` on demand. No port, API key or Windows service is required.

When upgrading, quit the old desktop app from the tray, open the new build and reconnect your MCP client. Update the client command if the portable EXE moved. Wait for the first snapshot to finish syncing. A `partial` finance result indicates unfinished ledger backfill. If the connection drops after approving a write, check the result in game before trying again.

**Snapshot tools** remain available after closing the app. Refresh the MCP page for the latest overview, ranking scan and documentation. Check timestamps and partial results. Switch sharing off and back on to share a different shard, then reconnect clients. Signing out or disabling sharing removes the local MCP copies.

**Desktop tools** are optional and disabled by default. While connected to the shared shard, local clients can read private messages, balances, transactions and room data. They may pass results to a model provider. Enable this only for trusted clients. The stdio process forwards validated requests to the running app over a local named pipe. It receives neither the game token nor general console access.

| Task | Tools |
| --- | --- |
| Account and room trends | `account_summary`, `list_rooms`, `get_room`, `resource_stock`, `room_history` |
| API and CPU costs | `search_api`, `get_api`, `api_cpu`, `list_api` |
| Rankings and replays | `room_rankings`, `player_rooms`, `pvp_rankings`, `player_battles` |
| Sync, activity metrics and terminals | `refresh_data`, `account_ranks`, `room_activity`, `room_map`, `search_players`, `terminals`, `transport_cost` |
| Local invasion tests | `invasion_setup`, `simulate_invasion` |
| Market and finance | `market_quotes`, `order_book`, `market_chart`, `sale_picks`, `recipe`, `ledger`, `finance_summary` |
| Private messages | `inbox`, `conversation` |
| Requires approval | `transfer`, `trade`, `place_order`, `send_message` |

**Compare defenses with MCP**

Pass `groups` to `simulate_invasion` to coordinate several squads. Set `side`, `offset`, `mission`, `route` and either `preset` or `squad` inside each group only. Choose exits and interior waypoints (coordinates 1–48) to match your terrain. This example pairs four controller attackers with a 36-creep base assault.

```json
{"room":"W1N1","groups":[
  {"mission":"controller","preset":"claim","side":"E","route":[[41,22],[35,16]]},
  {"mission":"base","preset":"mass","side":"N","route":[[23,8]]}
]}
```

1. Enable **Desktop tools**. Run `invasion_setup` with an owned room, for example `{"room":"W1N1"}`. The response includes towers, rampart HP, open offsets by side, boosts, editable squad templates and a `snapshotId`. The latest snapshot stays in memory for ten minutes or until the desktop connection closes. Omitting the ID requests a new snapshot and replaces the previous one. An invalid ID returns an error.
2. Call `simulate_invasion` with the room and ID. The default is a four-creep ranged squad against your active World script. The first run with `defense: "active"` reads a local copy of the script and Memory. Subsequent runs using that snapshot start from the same copies in a fresh worker. To compare basic defense, repeat with `"defense":"basic"`. No script source, Memory contents or credentials are returned. No game commands are sent.
3. Choose a preset or pass a `squad` array in entry order. Each string lists body parts in damage order. Repeated groups may have different boosts. Use one line per creep in the built-in tool form. For example, replace the ID in this request and select an open side.

```json
{"room":"W1N1","snapshotId":"REPLACE_ME","side":"N","ticks":1500,
 "squad":["16*tough:XGHO2 24*work:XZH2O 10*move:XZHO2","16*tough:XGHO2 24*heal:XLHO2 10*move:XZHO2"]}
```

Use `offset` for the x coordinate on N/S or y on E/W. The default is the middle open tile on the first available side in N, E, S, W order. Optional `rampartHits` overrides rampart HP locally. Compare `firstTick`, `timeline`, `totals` and `hotspots`. Damage accumulates before repairs. Spawn completions include work already in progress. A timeout or a shorter tick limit leaves the result undecided. Each run simulates one room with the flags available in its snapshot. The separate `room_map` tool also returns nickname, pinned status and exits.

Use `pvp_rankings` for player totals and `player_battles` for individual room contributions. Replay links target the room’s most recent clash. `list_api` filters by CPU tier or deprecation. The `action` class denotes the additional cost on success. Market studies use daily averages or locally sampled midpoints. Desktop tools reuse application caches and rate limits.

For an immediate deal, use `order_book` to find a single order ID and its quoted price. Use `trade` with that ID, or `place_order` for a limit order. Each write displays a separate approval in the app for up to 45 seconds. Review the recipient, room, price, quantity, costs or message. A timeout or rejection before approval sends nothing. After approval, check the game if the outcome is unknown. Never retry an uncertain write automatically.

**Clients**

- Codex — Copy the generated TOML into `%USERPROFILE%\.codex\config.toml` and restart the client.
- DeepSeek Harness — Choose Plugins → Connectors → Add MCP server, select the local command and enter the path and each argument separately. The app also provides Cordis YAML.
- Other clients — Merge the generated JSON under `mcpServers`. Allow enough time for interactive approvals.

## Reading the views

The balance at the top of Overview and Financial statistics is an account snapshot in Cr across all shards. Changing the reporting period does not change it. Ranks refer to the current UTC month. A dash indicates an unavailable ranking. Refresh either page to request a new balance.

- **Overview** uses the game's 24h view with eight three-hour buckets. The last bucket is partial, so the actual span is 21–24 hours. Time labels follow the device. Energy use covers building, repairs, spawning and upgrading. Counts are room totals, including the activity of other players where applicable. On shards with owned rooms, overview and both rankings share one map scan. The overview verifies each controller against your account. It shows global GPL progress, room-level Power processing, warehouse and terminal stock, and Power waiting in power spawns. Only currently owned and reserved rooms count. A warning appears when discovery fails. The totals exclude expired reservations and unreserved mining areas.
- **PvP rankings** groups damage by room or player, excluding known NPCs. Select **By player** for shard-wide totals across all rooms, including each player’s individual contribution in shared fights. Select a player to inspect their rooms. Replay times belong to the room. Contributor totals do not establish opposing sides or winners. Click a room for live play or its timestamp for the exact reported tick. PowerToys opens the available 100-tick archive block in the room viewer and pauses on the reported tick. If the server has no archive for that tick, you can retry or return to the live room.
- **Room rankings** count owned rooms with shared ranks for ties. Reservations are displayed separately. Select a player to see their territory. Energy harvested loads first. Select any of the seven 24-hour metrics to load it and sort by it, or choose **Load all metrics**. Select a column again to reverse the order. The totals include each player’s contributions in remote rooms. A dash means the full shard scan for that metric is still unavailable. The # column keeps the ownership rank. Your PvP card counts only your own damage, while the personal filter also includes battles in your rooms and reservations.
- **Market** loads the shard catalog, then fetches books and daily statistics in the background. The queue prioritizes missing entries, respects server budgets and can be paused. Visit Market once and leave PowerToys running. Changing pages is optional. On large shards, a complete pass can span multiple quota windows. Remembered snapshots let the next session resume from the last successful reads.
- **Charts** rotate automatically every eight seconds. Moving the pointer over the chart pauses rotation until you leave. The selected item stays centered as the ticker slides. A progress track surrounds the pause control. The table compares the latest 15 available daily average prices. Weekly candles group those averages by UTC week. Daily candles and the intraday line use locally sampled best bid/ask midpoints. These series have no trade volume. One sample produces a flat bar. Snapshot-only mode caches up to 180 days of daily data and 2,304 midpoint samples from the last 90 days per resource. An explicit archive follows its own lifetime. Use the paging buttons to review older chart history. Prices and indicators can be sparse until more samples arrive. Hover over either plot to read the price, click to pin a point or use the arrow keys. Escape clears the selection.
- **Sale suggestions** compare available bids against indexed material costs and estimated freight for up to 1,000 units from a home terminal. The book time shows when PowerToys read the bid. Check current orders and your reserves before selling. Estimates omit cooldowns and processing overhead. Suggestions never trigger orders automatically.
- **Settings** shows both red and green arrows for each price convention. Resource symbols are drawn locally. The sidebar and rankings render player badges from profile or map data when available.
- **Overview** shows a live preview. Use the arrows beside the room name to switch previews. Click the preview, its title or a room name in Room comparison to open that room in **World** with zoom, replay and object details. Select the rest of a row to preview that room. Moving units appear when the live stream connects.
- **Market → Personal data** filters statement entries to the selected shard. Account-wide entries without a shard are excluded. Up to four account-wide pages are read per sync. The 30-day view fills progressively with seven extra days for costing. A partial history can distort averages. The local ledger resumes across launches unless set to Snapshot only. The selected day reflects sales less purchases. The chart and financial figures follow the market color preference. The top three rank by net proceeds, gross sales or units sold. Select a resource to filter the full sortable statement.
- **Estimates** use seven-day purchase averages including inbound freight where available and otherwise market averages. Recipe expansion includes production energy. Standard terminal freight is estimated for the dealer only. Energy and other historical quotes may look back six days. Missing cost inputs exclude a resource from net ranking. Raw proceeds deduct freight only. Craft margins omit labor, internal transfers, power and terminal modifiers. Cash flow and craft margin overlap.

### Local history

In Settings, set ledger and market retention independently for the selected account and shard. Both default to 30 days. Choose Snapshot only, 30 days, 90 days, 365 days or Forever. The previous 37-day setting migrates to 30 days. Other saved choices remain unchanged. The ledger retains transactions and prices used in cost estimates. It keeps purchase costs for up to seven additional days to price sales at the start of the period. The market archive retains daily averages, local samples and the latest order book. Forever keeps available history without an age or sample-count cutoff. It cannot recover samples that were never collected or records no longer provided by the server.

Archives remain in local WebView storage after sign-out or snapshot removal. Changes apply immediately. Shortening a lifetime trims older entries. Choosing Snapshot only removes that archive. Device storage limits and local data loss still apply.
