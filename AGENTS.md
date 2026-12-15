# AGENTS.md — Working agreement for AI agents on Driftline

This file is the contract between human maintainers and any AI coding agent
(Claude Code, Codex, Cursor, …). Read it fully before changing anything.
Context files: `docs/requirements.md` (what), `docs/design.md` (how), `MEMORY.md`
(decisions & lessons), `docs/tasks.md` (work plan & status).

## 1. Project at a glance

Pixel-art Asteroids-lineage arena shooter. TypeScript (strict) + Vite + Canvas 2D.
**Zero runtime dependencies.** Internal resolution 480×270, integer-scaled.

```
npm run dev        # dev server with HMR
npm run check      # typecheck + tests + production build  ← the quality gate
npm test           # vitest only
```

## 2. Workflow every agent must follow

This repo uses a **spec-driven, plan-before-code loop**:

1. **Orient** — read the files above. Do not rely on assumptions about the codebase.
2. **Reason (Chain of Thought)** — for any non-trivial change, write the reasoning
   *first* (in the task entry or PR description): problem → constraints → options →
   chosen approach → risks. Keep it short and falsifiable.
3. **Branch the decision (Tree of Thoughts)** — when ≥2 plausible designs exist,
   list them, score against requirements, record the pick as an ADR in `docs/adr/`.
4. **Trace** — name the requirement IDs (`FR-xx`, `NFR-xx`) the change satisfies.
5. **Test first where logic is involved** — write/extend a failing test in `tests/`,
   then implement. Rendering/audio changes are verified visually/by ear and noted in
   `docs/verification.md`.
6. **Act in small steps (ReAct)** — one logical change → run `npm run check` →
   observe → adjust. Never stack unverified edits.
7. **Self-review** — before declaring done, re-read the diff as a reviewer: dead code,
   magic numbers, layering violations, missing tests.
8. **Record** — update `MEMORY.md` (decisions, gotchas, tuning results) and tick
   `docs/tasks.md`.

## 3. Roles (single agent may play several, but keep the hats separate)

| Role | Responsibility | Output |
|------|----------------|--------|
| Planner | Turn requirements into ordered, verifiable tasks | `docs/tasks.md` |
| Architect | Layering, module boundaries, ADRs | `docs/design.md`, `docs/adr/*` |
| Implementer | Smallest change that satisfies the task + tests | code in `src/`, `tests/` |
| Verifier | Adversarially check against requirements; run gate; inspect visuals | `docs/verification.md` |

The Verifier must not be satisfied by "it compiles". Evidence = passing tests,
console clean, screenshots reviewed.

## 4. Architecture rules (enforced in review)

- **A1** `src/game/**` is pure: no `document`, `window`, `canvas`, `AudioContext`,
  `Math.random`, `Date.now`, `performance.now`. Use `core/rng` and the `dt` passed in.
- **A2** Dependency direction: `game → core(math,rng)`; `render, scenes → game, core`.
  Never the reverse.
- **A3** All gameplay constants live in `src/game/tuning.ts` with a unit/comment.
  No unexplained numeric literals in logic.
- **A4** All colours come from `render/palette.ts`. All text goes through `render/font.ts`.
- **A5** Sim → presentation communication is via the `GameEvent` queue only.
- **A6** Entities are plain data. No inheritance hierarchies.
- **A7** Fixed-timestep sim; never tie game logic to display refresh rate.

## 5. Code style

- TypeScript `strict`, `noUncheckedIndexedAccess` on; no `any`, no non-null `!`
  unless justified with a comment.
- Small modules (<~300 lines). Prefer pure functions. Names describe intent.
- Comments explain *why*, not *what*. Public functions get a one-line doc comment.
- No new dependencies without an ADR (bundle budget: NFR-02).

## 6. Definition of Done

- [ ] Requirement IDs referenced
- [ ] `npm run check` passes (typecheck, tests, build)
- [ ] New logic has tests; deterministic replay test still passes
- [ ] No console errors/warnings in a 2-minute manual session
- [ ] Visual change reviewed in a screenshot at 1× and ≥3× scale
- [ ] `MEMORY.md` and `docs/tasks.md` updated

## 7. Prompt protocol for sub-agents / delegated work

When delegating, give: **goal**, **files to read**, **constraints (§4)**, **what is
already ruled out**, **acceptance check**. Ask for *evidence*, not assertions. Do not
hand a sub-agent your conclusion and ask it to confirm.

## 8. Things agents commonly get wrong here (learned)

- Smoothing/anti-aliasing creeping in: always `imageSmoothingEnabled = false` after any
  canvas resize (resizing resets context state).
- Using fractional draw coordinates → shimmer. Round to integers at draw time.
- Using `Math.random` in sim → breaks replay test.
- Rotating sprites at runtime instead of using baked frames.
- Forgetting `preventDefault` on Space/arrow keys (page scrolls).
