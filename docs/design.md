# Design — Driftline

Implements `requirements.md` v1.0. IDs in brackets (e.g. `[FR-04]`) show traceability.

## 1. Architecture

The central rule: **the simulation knows nothing about pixels, sound or the DOM.**
It consumes an input snapshot, advances state by a fixed step, and emits *events*.
Presentation layers (particles, audio, shake) react to events. This is what makes the
game deterministic and unit-testable `[NFR-03, NFR-08]`.

```
                 ┌────────────────────────── main.ts ───────────────────────────┐
                 │  boot: canvas, scale, input, audio, storage, scene manager    │
                 └───────────────┬───────────────────────────────┬──────────────┘
                                 │ fixed-step loop (60 Hz)        │ render(alpha)
                                 ▼                                ▼
 ┌──────────── core/ ─────────┐  ┌────────── scenes/ ──────────┐  ┌──── render/ ─────┐
 │ loop  input  audio  rng    │  │ TitleScene  PlayScene       │  │ renderer sprites │
 │ math  storage              │  │ (owns World + FX + HUD)     │  │ font palette fx  │
 └────────────────────────────┘  └──────────────┬──────────────┘  └──────────────────┘
                                                │ step(input) → events[]
                                                ▼
                                   ┌──────────── game/ (PURE) ─────────────┐
                                   │ World  waves  collision  scoring      │
                                   │ tuning (all constants)  types         │
                                   └───────────────────────────────────────┘
```

### Dependency rule
`game/` imports only from `core/math`, `core/rng`. `render/` and `scenes/` may import
`game/`. `game/` never imports from `render/`, `scenes/` or any DOM API.

## 2. Rendering `[NFR-05]`

- Internal buffer **480 × 270** (16:9). Canvas CSS size = integer multiple that fits the
  window (`floor(min(w/480, h/270))`, min 1); remaining space is letterbox.
  `image-rendering: pixelated`, `imageSmoothingEnabled = false`.
- The canvas backing store stays 480×270; the browser's nearest-neighbour scaling does the
  upscale, so one logical pixel = one block of device pixels. (Rejected: re-rendering at
  DPR×scale — it would add a second pixel grid and break NFR-05.)
- **One palette** (`render/palette.ts`, "Dusk"), 20 colours. Nothing draws with a
  colour that isn't in the palette.
- **Sprites** are authored as palette-indexed string grids in `render/sprites.ts` and
  baked once to offscreen canvases at boot. Rotating pixel art at runtime shimmers, so
  rotating sprites (ship, raider) are **pre-baked into 32 rotation frames**
  using nearest-neighbour; the sim's float angle is quantised to the nearest frame.
- **Rocks** are generated procedurally from a seed: radial noise profile → filled disc →
  upper-left rim light, lower-right shade, 1–3 craters → outline pass. 3 variants × 3
  sizes × 16 rotation frames. Deterministic so screenshots are reproducible.
- **Text** uses a custom 5×7 bitmap font (`render/font.ts`) with integer scale and
  optional 1-px drop shadow.
- **Layers (back → front):** gradient sky → parallax starfield (3 depths) → nebula band
  → pickups → rocks → raider → bullets → ship → particles → HUD → overlay/vignette.

## 3. Simulation `[FR-01…FR-12]`

### 3.1 Fixed timestep `[NFR-04]`
`core/loop.ts` accumulates real time, steps the sim in `1/60 s` increments (max 5 steps
per frame to avoid the spiral of death), and renders once per animation frame.
Rendering uses the latest state (no interpolation: at 480×270 integer pixel positions,
interpolating would cause sub-pixel shimmer; sim runs at 60 Hz anyway).

### 3.2 Entities
Plain data objects in arrays (no classes with hidden state):
`Ship`, `Rock {size, variant, rot, spin}`, `Bullet {owner, life, pierce}`,
`Scrap`, `Raider`. All share `{x,y,vx,vy,r}`.

### 3.3 Movement & wrap `[FR-01, FR-02]`
Positions wrap on the 480×270 torus. Ship: `v += facing * thrust * dt`, then
`v *= drag^dt`, clamped to `maxSpeed`. **Brake-turn assist `[D2]`**: while rotating
and *not* thrusting, velocity component perpendicular to facing bleeds slightly,
making tight turns feel controlled without removing inertia.

### 3.4 Collision
Circle vs circle on a **torus** (minimum-image distance). Hit radii are intentionally a
few pixels smaller than the sprite — forgiving to the player, never visually "cheating".
O(n·m) is fine for ≤150 entities `[NFR-01]`; a spatial hash is documented as the
upgrade path (ADR-004).

### 3.5 Rocks `[FR-04]`
`Large (r 14) → 2×Medium (r 9) → 2×Small (r 5)`. Children inherit parent velocity plus a
perpendicular kick; speed scales slightly with wave.

### 3.6 Waves `[FR-07]`
`waveConfig(n)` (in `tuning.ts`) returns `{rocks, speed, raiderEvery}`. Rocks spawn on
screen edges, never within a safe radius of the ship. Interlude of 2.0 s with a "WAVE N"
banner.

### 3.7 Respawn `[FR-06]`
Ship respawn is deferred until a clear-zone check (radius 48 px around centre) passes;
then 2.5 s invulnerability with a 6 Hz blink. The check prevents unfair spawn deaths.

### 3.8 Raider `[FR-08]`
Crosses horizontally on a gentle sine path. Fires every 1.4–2.4 s, aimed with a
deliberately imperfect lead (angle error shrinks with wave, capped). One on screen at
a time.

### 3.9 Salvage & Surge `[FR-09, FR-10, D1]`
Rocks drop scrap (Large 25 %, Medium 40 %, Small 55 %). Scrap has a lifetime (8 s,
blinking in last 2 s) and accelerates toward the ship inside a 40 px magnet radius.
Each scrap adds 1/12 meter; at full, Surge becomes available. Surge fires 24 piercing
bullets in a ring; piercing bullets survive `pierce` rock hits.

### 3.10 Scoring & combo `[FR-20, FR-11]`
`ScoreState {score, combo, comboTimer, nextLifeAt}`. Combo ×1→×4 climbs every 3 kills
within 1.5 s windows; resets when timer expires. Extra life every 5 000 points.

### 3.11 Events (sim → presentation)
```ts
type GameEvent =
  | { t: 'shoot'; x; y }            | { t: 'rockHit'; x; y; size }
  | { t: 'rockDestroyed'; x; y; size; points }
  | { t: 'shipDestroyed'; x; y }    | { t: 'shipSpawned' }
  | { t: 'raiderDestroyed'; x; y }  | { t: 'raiderShoot'; x; y }
  | { t: 'scrapPickup'; x; y }      | { t: 'surge'; x; y }
  | { t: 'waveStart'; wave }        | { t: 'extraLife' } | { t: 'gameOver' }
```

## 4. Game feel `[FR-40…FR-43, NFR-07]`

| Effect | Trigger | Parameters (in `tuning.ts`/`fx.ts`) |
|--------|---------|-------------------------------------|
| Hit-stop | rock destroyed / ship destroyed | 2 / 6 frames of sim freeze |
| Screen shake | destroy events | trauma model: `shake = trauma²`, decays 1.6 /s |
| Debris | rock destroyed | 6–14 pixel particles, palette-matched to rock |
| Exhaust | thrust | particles spawned behind nozzle, colour ramp amber→magenta→indigo |
| Muzzle flash | shoot | 1 frame bright pixel at nose |
| HUD flash | life lost | red border pulse 0.4 s |
| Score count-up | score change | displayed value eases to real value |
| Vignette | always | pre-rendered once, composited each frame |

`prefers-reduced-motion` ⇒ shake and flash multipliers = 0.

## 5. Audio `[FR-41, FR-42]`

`core/audio.ts` owns one `AudioContext`, a master gain and a mute flag. SFX are built from
oscillators + a shared noise buffer with envelope helpers:

| SFX | Recipe |
|-----|--------|
| shoot | square 880→220 Hz sweep, 80 ms |
| rock explode | filtered noise burst, lowpass sweep; pitch lower for larger rocks |
| ship explode | noise + descending saw, 600 ms |
| pickup | two-note triangle arpeggio, rising with combo |
| surge | rising saw sweep + noise swell |
| thrust loop | looped noise through lowpass, gain follows thrust |
| raider | detuned square warble |

Context is created/resumed on first key press. All calls are no-ops when muted or
unavailable.

## 6. Scenes & input `[FR-30…FR-34]`

`Scene { enter(), update(dt, input), render(r) }`. Scenes: `Title`, `Play`
(with internal `phase: 'playing' | 'paused' | 'gameover'`). `input.ts` tracks held keys
and per-frame *pressed* edges; `preventDefault` on game keys; blur ⇒ clear keys.
`document.visibilitychange` ⇒ auto-pause.

## 7. Persistence `[FR-21]`
`core/storage.ts`: `getNumber/setNumber` wrapped in try/catch with in-memory fallback.
Keys: `driftline.best`, `driftline.muted`.

## 8. Testing strategy

| Layer | Approach |
|-------|----------|
| `core/math`, `rng` | Unit tests (wrap, min-image distance, determinism) |
| `game/collision` | Unit tests incl. wrap-around edge cases |
| `game/world` | Behavioural tests: split chain, respawn rules, wave advance, scoring, combo, lives |
| Determinism | Replay a scripted input log twice with same seed ⇒ identical state hash `[NFR-03]` |
| Rendering | Manual + automated screenshot review (see `verification.md`) |

## 9. Risks

| Risk | Likelihood | Mitigation |
|------|-----------|-----------|
| Pixel rotation looks jaggy | Med | Pre-baked frames, 32 for ship; design sprites symmetrically |
| Audio blocked by autoplay policy | High | Resume on first key; UI says "press Enter" |
| 144 Hz monitors run sim too fast | Med | Fixed timestep (tested) |
| Tuning feels off | High | All constants in one file; verification includes playtest notes |

## 10. Debug & QA switches
URL params, none exposed in the UI: `?debug` (smoothed FPS/frame-time readout, backs NFR-01),
`?seed=N` (reproducible rock layout), `?wave=N`, `?lives=N` (jump to late-game states for QA).

## 11. Deviations from the original design (kept for honesty)
- Hit-stop is implemented as skipped sim steps; particles also freeze during it (intended).
- Rock rotation uses 16 frames and shape-rotation-before-shading rather than rotating a lit sprite.
- Surge/Raider/Combo tuning numbers live in `game/tuning.ts`; `design.md` quotes initial values only.
