# 01 — Tree of Thoughts: Game & Stack Selection

> Technique: **Tree of Thoughts (ToT)**. Branch into candidates, score each against
> explicit criteria, prune, and only then commit. Every pruned branch records *why*,
> so the decision can be audited (and re-opened if a criterion changes).

## Problem statement

Build a lightweight, visually polished browser game for an Agentic Development
course. It must read as *handcrafted by a game developer* — sprites, juice, clean UI —
not as a generated demo. The process (requirements → design → agent rules → tasks →
verification) is part of the deliverable.

## Level 1 — Which game?

Criteria and weights (sum = 100):

| # | Criterion | Weight | Why it matters |
|---|-----------|-------:|----------------|
| C1 | Room for *visual craft* (sprites, particles, lighting, animation) | 25 | The brief's main complaint is "AI slop" visuals |
| C2 | Depth of mechanics without bloat | 20 | Must hold interest for >2 minutes |
| C3 | Testable simulation core (deterministic logic) | 15 | Agentic workflow needs verifiable steps |
| C4 | Feasible to finish to a *polished* standard in one build | 20 | Polish > feature count |
| C5 | Originality of result (avoid straight clone of a trademarked game) | 10 | Handcrafted feel; IP hygiene |
| C6 | Lightweight (no assets download, small bundle) | 10 | Brief: "lightweight" |

Scores are 1–5 per criterion, weighted total out of 500 → normalised to /100.

| Candidate | C1 | C2 | C3 | C4 | C5 | C6 | Total | Verdict |
|-----------|---:|---:|---:|---:|---:|---:|------:|---------|
| Snake | 2 | 2 | 5 | 5 | 2 | 5 | 62 | Pruned — little room for craft; everyone's first project |
| Tic-tac-toe | 1 | 1 | 5 | 5 | 1 | 5 | 51 | Pruned — solved game, nothing to polish |
| Rock-paper-scissors | 2 | 1 | 5 | 5 | 1 | 5 | 53 | Pruned — no skill expression |
| Pong | 2 | 2 | 4 | 5 | 2 | 5 | 59 | Pruned — too thin |
| Tetris | 3 | 4 | 5 | 4 | 1 | 5 | 71 | Pruned — heavily trademarked, visually flat by nature |
| Flappy-style | 3 | 2 | 4 | 5 | 1 | 4 | 58 | Pruned — brief cites its *feel*, not a clone of it |
| **Asteroids-style arena shooter** | **5** | **4** | **4** | **4** | **4** | **5** | **87** | **Selected** |
| Roguelite platformer | 5 | 5 | 2 | 1 | 4 | 3 | 62 | Pruned — art + level pipeline too big for one polished build |

**Decision:** an Asteroids-lineage arena shooter, made original through setting,
art direction and two twists (see `requirements.md` §Differentiators). Working title:
**Driftline**.

## Level 2 — Which rendering approach?

| Branch | Pros | Cons | Verdict |
|--------|------|------|---------|
| DOM/SVG elements | Easy styling | Slow with 100s of moving objects; jank | Pruned |
| WebGL / PixiJS | GPU sprites, shaders | 150 KB+ dependency; overkill at this scale | Pruned |
| Phaser | Batteries included | ~1 MB, hides the engine decisions the course wants shown | Pruned |
| **Canvas 2D at low internal resolution, integer-scaled** | Crisp pixel art for free (`imageSmoothingEnabled=false`), no deps, trivial to test sim separately | CPU-bound (fine for ≤500 sprites) | **Selected** |

Key insight: rendering to a **fixed 480×270 internal buffer** and scaling by integer
factor gives a genuine pixel-art look and makes every sprite, particle and glyph
share one pixel grid. Mixed pixel sizes are the #1 tell of amateur "pixel" games.

## Level 3 — Language & tooling

| Branch | Verdict |
|--------|---------|
| Plain JS, no build | Pruned — no type safety; weak signal for agent-written code |
| **TypeScript (strict) + Vite** | **Selected** — instant HMR, tiny output, static deploy |
| React/Svelte shell | Pruned — a game loop is not a component tree |
| **Vitest** for unit tests | **Selected** — shares Vite config, zero extra setup |

## Level 4 — Where do sprites come from?

| Branch | Verdict |
|--------|---------|
| Download a free asset pack | Pruned — licensing, inconsistent style, not "handcrafted" |
| AI-generated PNGs | Pruned — inconsistent palette/grid, can't be diffed or tested |
| **Palette-indexed pixel maps authored in source + seeded procedural rocks** | **Selected** — diffable, deterministic, one shared palette, zero downloads |

Same logic for audio: **WebAudio-synthesised SFX** (no files) and for text: a
**custom 5×7 bitmap font** so UI text lives on the same pixel grid.

## Level 5 — Pre-mortem (what could make this look "vibe-coded"?)

| Failure mode | Mitigation (see design.md) |
|--------------|----------------------------|
| Default system font, anti-aliased text | Custom bitmap font on the pixel grid |
| Flat, silent hits | Hit-stop, screen shake, particles, flash frames, layered SFX |
| Random magic numbers | All tuning in `src/game/tuning.ts`, named and documented |
| Floaty/unfair controls | Fixed-timestep sim, forgiving hitboxes, spawn-safe zones, invulnerability blink |
| One giant file | Layered modules: `core` / `game` (pure) / `render` / `scenes` |
| "It works on my machine" | Typecheck + tests + build gate (`npm run check`) |
