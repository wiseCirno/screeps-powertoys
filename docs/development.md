# Building Screeps PowerToys

[Home](../README.md) · [Agent notes](../AGENTS.md)

## Development

Install [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/), stable Rust, and Node.js 22.14+ with npm. Vite bundles the React shell, local dashboard modules, fonts and Tailwind CSS. Use `npm run web` for browser-only sample data. Native sign-in requires the desktop build.

```sh
npm ci
npm test
cargo test --manifest-path src-tauri/Cargo.toml --locked
npm run dev
npm run build -- --bundles msi
```

Windows builds appear in `src-tauri/target/release` and `bundle/msi`. Only the optional `official_profile` test needs a dedicated `SCREEPS_TEST_TOKEN`. The optional `official_manual` and `public_release` checks use public endpoints. Run `tray_lifecycle` in an interactive Windows session. Run a single optional check with `cargo test --manifest-path src-tauri/Cargo.toml --locked official_manual -- --ignored`, replacing the test name as needed. Keep credentials and account data out of Git.

The ignored Windows test `sample_toast` requests one local notification with a synthetic sender. Windows controls its visibility.

### Checking a local MCP client

The Rust suite uses synthetic snapshots and a real Windows pipe. For a read-only smoke test on an authorized profile, start the same desktop build, keep the shared shard open and wait for the first sync. Copy the EXE path and data directory from the MCP settings. The following example uses a local release build.

```powershell
$exe = (Resolve-Path 'src-tauri/target/release/screeps-powertoys.exe').Path
$data = Join-Path $env:LOCALAPPDATA 'io.github.wisecirno.screepsatlas/mcp'
node scripts/check-mcp.mjs --exe $exe --data $data
```

This opens one stdio session and checks finance, quotes, order books, charts and ledger twice in succession. Add `--extended` to include room, ranking, activity, terminal, production and API reference checks. This mode refreshes the local API documentation and uses additional read quota. Both modes skip private messages and all four action tools. The script prints timing, status and incomplete-data flags, omitting returned account data. A `partial` ledger can be valid while older transactions are still loading. A chart with `stale: true` uses cached daily history, with `warning` and its original `historyAt`. Without usable history the tool propagates the upstream error.

## Publishing Windows builds

Run **Windows release** on `main` to test a build. It saves an Actions artifact for seven days. Manual runs default to build only.

For a public release, start on a clean, up-to-date `main` and run the following commands with repository write access.

```sh
npm version patch
git push --follow-tags origin main
```

Use `minor` or `major` instead of `patch` when appropriate. The npm version hook updates the Rust and Tauri versions in the same commit. Pushing the resulting `vX.Y.Z` tag triggers tests and a Windows x64 build. A separate job verifies the tag and checksums and publishes the portable EXE, both MSI languages and `SHA256SUMS.txt`. The workflow uses the repository token supplied by GitHub. It needs no game credentials.

If GitHub missed the tag event, run `gh workflow run release.yml --ref vX.Y.Z -f publish=true` with the actual tag. This cannot publish from a branch or overwrite an existing release.

This independent companion is not affiliated with Screeps. Game formulas and recipe data use the [Screeps engine](https://github.com/screeps/engine) and [game constants](https://github.com/screeps/common).
