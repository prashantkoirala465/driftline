# Tasks — Driftline

Chain-of-thought for ordering: *pure sim first (testable, riskiest logic) → core infra →
rendering/art → scenes/feel → audio → verification.* Each task lists the requirements it
satisfies; status is updated as work completes.

| ID | Task | Satisfies | Status |
|----|------|-----------|--------|
| T0 | Reasoning (ToT), requirements, design, AGENTS.md, ADRs | — | [x] |
| T1 | Scaffold: Vite + strict TS + Vitest, quality gate script | NFR-09 | [x] |
| T2 | `core`: math (wrap, min-image), seeded RNG, fixed-step loop, input, storage | NFR-03/04, FR-21 | [x] |
| T3 | `game`: tuning, types, collision, scoring, waves | FR-04..12, FR-20 | [x] |
| T4 | `game/world`: ship, rocks, bullets, scrap/surge, raider, events | FR-01..11 | [x] |
| T5 | Tests: collision, split chain, respawn safety, scoring, determinism replay | NFR-03 | [x] |
| T6 | `render`: palette, bitmap font, sprites (baked), starfield, particles, HUD | NFR-05, FR-40..43 | [x] |
| T7 | `scenes`: Title, Play (pause/gameover), feel (shake, hit-stop) | FR-30..34 | [x] |
| T8 | `core/audio`: synthesized SFX + engine loop, mute | FR-41/42, FR-33 | [x] |
| T9 | Verify: gate, console clean, screenshots, perf, playtest tuning | all | [x] |
| T10 | Final docs pass: MEMORY.md, verification.md, README | — | [x] |
