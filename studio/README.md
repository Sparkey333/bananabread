# BananaBread Premium Studio

Ship-ready studio for **three highest-tier premium games**, a linked HTML project manager (health + pulse), and a DMG desktop app that stores and runs their development.

## Titles

| Game | Kind | SKU | Price |
|------|------|-----|-------|
| **Pulse Arena** | Competitive FPS | `BB-PULSE-ARENA-PREMIUM` | $29.99 |
| **Rift Runner** | Corridor action | `BB-RIFT-RUNNER-PREMIUM` | $24.99 |
| **Siege Protocol** | Tactical objective | `BB-SIEGE-PROTOCOL-PREMIUM` | $34.99 |

All three reuse Sauerbraten / BananaBread weapon and character textures from `/assets`.

## Quick start (web)

```bash
node studio/scripts/serve.js
# open http://localhost:8787/studio/app/
```

- Project manager: `/studio/app/`
- Storefront: `/studio/app/store.html`
- Games: `/games/pulse-arena/`, `/games/rift-runner/`, `/games/siege-protocol/`

## Project manager

The HTML manager tracks:

- Studio **health**, live **pulse**, ship readiness, catalog value
- Per-title milestones and tasks
- Automation log + pipeline
- Linked playtest iframe (pulse events stream back via `postMessage` + `localStorage`)

## Automation

```bash
node studio/scripts/automate.js      # advance health/pulse, write reports
node studio/scripts/pulse-report.js  # snapshot vitals
```

Artifacts land in `studio/data/`:

- `projects.json` — source of truth for the three titles
- `runtime-state.json` — live studio snapshot
- `pulse/` — session + automation reports
- `dmg-manifest.json` — package manifest

## DMG / desktop app

Electron shell lives in `studio/`:

```bash
cd studio
npm install
npm start                 # run desktop project manager
npm run package:all       # portable DMG bundle → dist/studio-dmg/
npm run package:dmg       # native macOS .dmg (requires macOS)
```

`package:all` always produces a portable studio bundle (`BananaBreadPremiumStudio.dmg.zip`) that **stores development** for all three games. On macOS, `package:dmg` builds a real `.dmg` via electron-builder.

## Layout

```
assets/                 # shared Sauerbraten art
games/
  shared/engine.js      # shared premium canvas helpers
  pulse-arena/
  rift-runner/
  siege-protocol/
studio/
  app/                  # HTML project manager + storefront
  electron/             # DMG app main/preload
  data/                 # persisted development state
  scripts/              # serve, automate, package
  packaging/            # DMG icon + background
```
