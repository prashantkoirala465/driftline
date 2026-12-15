# MEMORY.md — Project memory for Driftline

Durable record of **decisions, rationale, gotchas and tuning results**, so any agent (or
human) resuming work does not re-derive or re-litigate them. Append, don't rewrite
history; mark superseded entries instead of deleting them.

_Last updated: 2026-12-15_

## 1. Brief (from the course)
- Build a lightweight, visually polished browser game. Candidate list given: snake, tic-tac-toe,
  rock-paper-scissors, asteroids, tetris, pong, or own idea.
- Part of an **Agentic Development** course: the *process* is graded as much as the product —
  requirements.md → design.md → AGENTS.md → tasks → verification, with Chain-of-Thought and
  Tree-of-Thoughts reasoning visible.
- Quality bar set by the student: must **not** look vibe-coded or AI-sloppy. Should feel like
  a professionally made small game (Flappy-Bird-level polish, real sprites, clean UI).

## 2. Decisions (with pointers)
| # | Decision | Why | Where |
|---|----------|-----|-------|
| D-01 | Game = **Driftline**, an original Asteroids-lineage arena shooter | Scored 87/100 in the ToT matrix: most room for visual craft, deep mechanics, testable sim | reasoning/01 |
| D-02 | **TypeScript (strict) + Vite + Canvas 2D**, zero runtime deps, Vitest | Tiny bundle, instant dev loop, static deploy; frameworks add nothing to a game loop | ADR-001 |
| D-03 | Fixed **480×270** logical resolution, integer CSS scaling | Crisp pixel art; every sprite/glyph/particle shares one grid | ADR-001 |
| D-04 | `game/` is a **pure, seeded simulation**; presentation reacts to an event queue | Determinism, replay tests, clean layering | ADR-002 |
| D-05 | **No binary assets**: authored pixel maps, procedural rocks, synthesised WebAudio, custom 5×7 font | Style consistency, diffable art, zero requests | ADR-003 |
| D-06 | Collision: brute-force circles on a torus | n ≤ ~150; simplest correct thing | ADR-004 |
| D-07 | Ship frames pre-baked (32) with 3×3 supersampled rotation | Runtime canvas rotation shimmers on tiny sprites | ADR-005 |
| D-08 | Two twists over plain Asteroids: **Scrap→Surge** salvage loop and **drift-assist** turning | Gives the game an identity (D1/D2 in requirements) | requirements §4 |
| D-09 | "Dusk" 21-colour palette; ordered (Bayer) dithering for sky, planet, vignette, pause dim | Cohesive look; dither is the pixel-art idiom for gradients | render/palette.ts |

## 3. Gotchas learned (read before editing)
- **Shell:** a stray `cat > file ||` with no heredoc blocks on stdin and hangs the tool.
- Rotating pixel art by nearest-neighbour **drops thin outline pixels** → fragmented ship. Fixed
  with 3×3 sub-sampling + majority vote (`spritegen.rotate`).
- Checker-dimming (pause overlay) turns *large bright text* into noise; don't dim the logo, hide it.
- A background moon painted in the rock palette **read as a shootable asteroid** → recoloured to
  dim violet. Rule: background art must never share a palette ramp with gameplay objects.
- Hit-testing tests must account for **continuous fire** (holding Space kills children too);
  use a single-shot helper (`shootOnce`) in tests.
- Test worlds must set `ship.invuln` high, otherwise newly spawned wave rocks kill the ship mid-test.
- Respawn-blocking needs a *rock overlapping the clear radius* (50 px) but not the ship's own hitbox.

## 4. Tuning log
| Date | Change | Reason |
|------|--------|--------|
| 2026-12-15 | Ship hit radius 4.5 (sprite 15 px) | Forgiving hitbox; deaths should feel earned |
| 2026-12-15 | Rock craters: darker→`rock3`, radius ×0.8 | Craters read as "eyes" on medium rocks |
| 2026-12-15 | Exhaust: 2 puffs/step, size 2 when fast | Trail was a sparse dotted line |
| 2026-12-15 | Moon recoloured violet | Mistaken for a rock |

## 5. Debug / QA switches (URL params)
`?debug` FPS readout · `?seed=N` fixed rock layout · `?wave=N` start on wave N · `?lives=N`.
Defaults give a normal game; none are exposed in the UI.

## 6. Open items / ideas parked
- Touch controls + gamepad (explicitly out of scope for v1, see requirements §3).
- Spatial hash if entity counts ever exceed ~300 (ADR-004 upgrade path).
- Power-up variety (shield, spread) — would extend the scrap economy.
- Persisted settings menu (volume slider).

## 7. How to resume
1. Read `AGENTS.md`, then this file, then `docs/tasks.md`.
2. `npm install && npm run check` must be green before you touch anything.
3. `npm run dev` and play for two minutes — feel first, code second.
