# Driftline

A pixel-art asteroid-salvage arcade game that runs in the browser. **14 KB gzipped, zero runtime
dependencies, no asset files**: every sprite, sound and letter is generated in code.

**Live demo:** [https://driftline-peach-zeta.vercel.app/](https://driftline-peach-zeta.vercel.app/)

![Driftline title screen](docs/screenshots/title.png)
![Driftline gameplay](docs/screenshots/soak-3.png)

## Play

```bash
npm install
npm run dev        # http://localhost:5173
```

| Key | Action |
|-----|--------|
| ← → / A D | Rotate |
| ↑ / W | Thrust (you keep drifting: inertia is real) |
| Space | Fire |
| Shift / E | **Surge**: piercing ring burst when the meter is full |
| Esc / P | Pause |
| M | Mute |
| H | How to play (title screen) |

**Loop:** shoot rocks → they drop *scrap* → scrap charges **Surge** → chain kills for a ×4
multiplier. From wave 3 a Raider crosses the field and shoots back.

## Stack

TypeScript (strict) · Vite · Canvas 2D at a fixed 480×270 logical resolution, integer-scaled ·
WebAudio synthesis · Vitest. Rationale: `docs/reasoning/01-tree-of-thoughts.md`, `docs/adr/`.

## Project documentation (the agentic-development trail)

| File | Purpose |
|------|---------|
| [`docs/reasoning/01-tree-of-thoughts.md`](docs/reasoning/01-tree-of-thoughts.md) | Scored game/stack selection, pre-mortem |
| [`docs/requirements.md`](docs/requirements.md) | EARS-style FR/NFR with IDs and acceptance criteria |
| [`docs/design.md`](docs/design.md) | Architecture, layering rules, rendering/sim/audio design |
| [`AGENTS.md`](AGENTS.md) | Working agreement for AI agents: workflow, roles, architecture rules, Definition of Done |
| [`docs/adr/`](docs/adr) | Architecture decision records |
| [`docs/tasks.md`](docs/tasks.md) | Ordered work plan with requirement traceability |
| [`docs/verification.md`](docs/verification.md) | Evidence that requirements are met |
| [`MEMORY.md`](MEMORY.md) | Decisions, gotchas, tuning log: the project's long-term memory |

## Architecture in one picture

```
core/    math · seeded RNG · fixed-step loop · input · audio · storage
game/    PURE simulation (no DOM, no Math.random): World, tuning, types  ──emits──▶ GameEvent[]
render/  palette · bitmap font · sprites · dithered backdrop · particles · HUD
scenes/  Title · Play  (turn events into particles, shake, hit-stop, sound)
```

## Scripts

`npm run dev` · `npm test` · `npm run typecheck` · `npm run build` · **`npm run check`** (all gates)

Debug URL params: `?debug` (FPS), `?seed=N`, `?wave=N`, `?lives=N`.

## About this project

This project was built as part of the **Agentic Development** class project
taught by [Rojan Rajbhandari](https://github.com/rrojan).
