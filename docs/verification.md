# Verification — Driftline

Role: **Verifier** (AGENTS.md §3). Evidence over assertion. Date: 2026-12-15.

## 1. Automated gate (`npm run check`)
| Check | Result |
|-------|--------|
| `tsc --noEmit` (strict, `noUncheckedIndexedAccess`) | pass |
| `vitest run` | **33 tests / 3 files pass** |
| `vite build` | pass — **36.3 KB raw, 13.7 KB gzip**, 22 modules, no runtime deps |

Test coverage by area: math & RNG (wrap, torus distance, seeded determinism) · world rules
(wave flow, split chain, scoring/combo, extra life, respawn safety, invulnerability, game over,
inertia, scrap/surge) · determinism replay (identical hash for same seed+inputs, diverges for
different seed) · sprite pipeline (uniform rows, legend validity, ship symmetry, rotation keeps
ink, rock determinism).

## 2. Requirement traceability
| Req | Evidence |
|-----|----------|
| FR-01 wrap | `tests/world.test.ts` "wraps bullets…", `geometry` tests; seamless wrapped blits (`draw.ts`) |
| FR-02/03 flight & fire | inertia + bullet-cap tests; observed in screenshots play-01/02 |
| FR-04 split | test "splits large → 2 medium → 2 small" |
| FR-05/06 death & respawn | tests: dies on contact, invulnerable on respawn, blocked respawn waits |
| FR-07 waves | tests: wave 1 spawns configured rocks, next wave after clear |
| FR-08 Raider | observed on wave 4 (`docs/screenshots/raider-11.png`); firing/aim by code review |
| FR-09/10 scrap & surge | test "collects scrap and fires a piercing ring"; amber scrap visible in soak-3 |
| FR-11/12 lives, game over | tests: extra life at 5000, game over after last life; `gameover.png` |
| FR-20 scoring/combo | tests: multiplier builds and decays; `×2` HUD in soak-3 |
| FR-21 persistence | code review of `storage.ts` fallback; best persists across title→play (manual) |
| FR-30…34 screens | `title.png`, `title-help.png`, `paused.png`, `gameover.png`; visibility auto-pause by code |
| FR-40…43 feel | particles/shake/hit-stop/floaters visible in play captures; audio **not machine-verifiable** (see §4) |
| NFR-01 60 FPS | `?debug` readout: **60 FPS / 16.7 ms** during a ~60 s bot soak with surges |
| NFR-02 size | 13.7 KB gzip vs 60 KB budget |
| NFR-03 determinism | replay tests |
| NFR-05 one grid/palette | all text via bitmap font; all colours from `palette.ts`; integer scaling |
| NFR-06 resilience | **0 console errors/warnings** across title, help, play, pause, soak (60 s), wave-4 and game-over runs |
| NFR-08 pure sim | `src/game` imports only `core/math`, `core/rng`; no DOM/Math.random there |

## 3. Defects found by verification and fixed
| # | Found by | Defect | Fix |
|---|----------|--------|-----|
| V-1 | screenshot | Rotated ship fragmented (nearest-neighbour dropped outline pixels) | 3×3 supersampled majority-vote rotation + test that ink is preserved at all 32 angles |
| V-2 | screenshot | Help screen dimmed the logo into checker noise | Logo hidden on help screen; own heading |
| V-3 | screenshot | Background moon used the rock palette → looked shootable | Recoloured dim violet; rule recorded in MEMORY.md |
| V-4 | screenshot | Crater shading read as "eyes"; exhaust sparse | Softer crater colours/size; 2 puffs/step |
| V-5 | review | Design promised a debug FPS overlay that wasn't built | Added `?debug` |
| V-6 | test authoring | 4 tests failed from test-setup bugs (continuous fire, invulnerability, non-overlapping blocker) | Fixed tests; added `shootOnce` helper; logged in MEMORY.md |

## 4. Not verified / known limits (stated plainly)
- **Audio** was not auditioned by the verifier (no audio device in the automated browser). Sound
  design values come from the spec; a human listen-through is required.
- **Game feel** (turn rate, thrust, difficulty curve in `waveConfig`) is untested by a human
  player; numbers are reasoned, not playtested. Tuning lives in `src/game/tuning.ts`.
- Only Chromium (Playwright) exercised; Firefox/Safari untested.
- `prefers-reduced-motion` handled in code, not exercised in a browser.
- Touch/gamepad: out of scope (requirements §3).
