# ADR-001 — Canvas 2D at fixed low internal resolution
Status: Accepted · Satisfies: NFR-02, NFR-05 · Source: reasoning/01 Level 2
**Context.** Need crisp pixel art, tiny bundle, high frame rate for ≤150 sprites.
**Decision.** Render to a 480×270 logical size; integer-scale with `image-rendering: pixelated`.
**Alternatives.** DOM/SVG (slow), PixiJS/WebGL (dependency, overkill), Phaser (1 MB, hides engine).
**Consequences.** Everything shares one pixel grid. CPU-bound but ample for target. No shaders (vignette/glow are baked or palette tricks).
