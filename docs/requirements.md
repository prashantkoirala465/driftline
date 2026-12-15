# Requirements — Driftline

| | |
|---|---|
| Status | Approved for build |
| Version | 1.0 |
| Format | EARS-style statements ("When…, the system shall…") with unique IDs for traceability |
| Traceability | Each requirement maps to design sections (`design.md`) and tests/verification (`docs/verification.md`) |

## 1. Purpose

Driftline is a single-player, browser-based, pixel-art arena shooter in the Asteroids
tradition. It exists to (a) be genuinely enjoyable for 2–10 minute sessions and
(b) demonstrate a disciplined agent-driven software process.

## 2. Stakeholders

| Stakeholder | Interest |
|-------------|----------|
| Player | Responsive, fair, good-looking game that runs instantly |
| Course instructor | Evidence of professional agentic workflow; working deliverable |
| Developer / maintainer | Readable, modular, testable code |

## 3. Scope

**In scope:** desktop browsers (latest Chrome, Firefox, Safari, Edge), keyboard play,
local high score, synthesised audio, static hosting.

**Out of scope (v1):** multiplayer, accounts/leaderboards, mobile touch controls,
gamepad, level editor, external asset files. *(Recorded so they are conscious
omissions, not oversights.)*

## 4. Differentiators (why this isn't "just Asteroids")

- **D1 Salvage loop:** destroyed rocks drop *scrap*. Collecting scrap charges a
  **Surge** meter; spending it fires a piercing burst. Risk (flying into debris)
  funds power.
- **D2 Drift physics:** the ship has tunable inertia plus a *brake-turn* assist, so
  skillful play is about managing momentum, not just rotating.
- **D3 Art direction:** a deep-space "dusk" palette (indigo → magenta → amber) with
  rim-lit rocks, not white-on-black wireframes.

## 5. Functional requirements

### 5.1 Core gameplay
| ID | Requirement |
|----|-------------|
| FR-01 | The system shall render the play field with wrap-around edges for ship, rocks, bullets and pickups. |
| FR-02 | When the player holds Left/Right (or A/D), the ship shall rotate; when holding Up/W, it shall thrust along its facing with inertia. |
| FR-03 | When the player presses Space (held), the ship shall fire bullets at a capped rate; bullets expire after a fixed range. |
| FR-04 | When a bullet hits a rock, the rock shall split: Large → 2 Medium → 2 Small → destroyed. |
| FR-05 | When a rock hits an un-shielded ship, the ship shall be destroyed and one life lost. |
| FR-06 | After respawn the ship shall be invulnerable for a short blink period and shall only spawn when the centre area is clear of rocks. |
| FR-07 | When all rocks in a wave are destroyed, the system shall start the next wave after a short interlude with more/faster rocks. |
| FR-08 | From wave 3, an enemy Raider ship shall periodically cross the field, firing aimed shots; it is destroyable for bonus score. |
| FR-09 | Destroyed rocks shall drop scrap with a probability; scrap shall drift toward the ship within a magnet radius and despawn if uncollected. |
| FR-10 | Collecting scrap shall fill the Surge meter; when full and the player presses Shift/E, the ship shall fire a piercing radial burst and the meter shall reset. |
| FR-11 | The player shall start with 3 lives and gain an extra life at each score milestone. |
| FR-12 | When lives reach 0, the game shall show a Game Over screen with final score, wave reached and whether it is a new best. |

### 5.2 Scoring & persistence
| ID | Requirement |
|----|-------------|
| FR-20 | Score values: Large 20, Medium 50, Small 100, Raider 250; a short combo multiplier (×1–×4) shall build on rapid consecutive kills and decay if idle. |
| FR-21 | The best score shall persist across sessions via `localStorage`; storage failure (private mode) shall degrade silently to in-memory. |

### 5.3 Screens & flow
| ID | Requirement |
|----|-------------|
| FR-30 | On load the game shall show a Title screen with animated background, best score and "Press Enter to launch". |
| FR-31 | Esc/P shall pause and resume; pausing shall dim the scene and show a menu overlay. |
| FR-32 | A first-time controls hint shall appear in-game briefly and be reachable from the Title screen. |
| FR-33 | M shall toggle mute; mute state shall persist. |
| FR-34 | The game shall pause automatically when the tab loses visibility. |

### 5.4 Feedback ("game feel")
| ID | Requirement |
|----|-------------|
| FR-40 | Destroying a rock shall produce debris particles, a short hit-stop and proportional screen shake. |
| FR-41 | Thrusting shall emit an animated exhaust trail and a looped engine sound proportional to thrust. |
| FR-42 | All sound effects shall be synthesised at runtime; no audio files are loaded. |
| FR-43 | Score changes shall be animated (count-up) and the HUD shall flash on life loss. |

## 6. Non-functional requirements

| ID | Category | Requirement | How measured |
|----|----------|-------------|--------------|
| NFR-01 | Performance | Maintain 60 FPS with ≥150 live entities on a 2020-era laptop | Perf trace / frame-time counter (debug overlay) |
| NFR-02 | Size | Production bundle ≤ 60 KB gzipped, zero runtime dependencies | `vite build` output |
| NFR-03 | Determinism | Simulation shall be deterministic given a seed and input log | Unit test replays |
| NFR-04 | Fixed timestep | Simulation shall step at 60 Hz independent of display refresh rate (e.g. 144 Hz monitors) | Unit test + manual check |
| NFR-05 | Visual consistency | All on-screen pixels (sprites, text, particles) share one pixel grid and one palette | Visual review checklist |
| NFR-06 | Resilience | No uncaught exceptions on resize, tab switch, rapid key mashing or blocked audio | Console check in verification |
| NFR-07 | Accessibility | Reduced-motion preference disables shake/flash; all info conveyed by shape *and* colour | Manual check |
| NFR-08 | Maintainability | Simulation code has no DOM access; tunable constants centralised | Code review / lint rule in `AGENTS.md` |
| NFR-09 | Quality gate | `npm run check` (typecheck + tests + build) shall pass before any change is considered done | CI command |

## 7. Constraints & assumptions

- No network access required at runtime.
- Keyboard-only input.
- Audio is gated behind first user gesture (browser autoplay policy).
- Single `<canvas>` element; no UI framework.

## 8. Acceptance criteria (summary)

1. All FR/NFR items above are verified in `docs/verification.md` with evidence.
2. A first-time player can start and understand controls within 10 seconds.
3. A 5-minute session produces no console errors and no perceptible frame drops.
