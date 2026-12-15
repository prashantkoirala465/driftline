# ADR-003 — Authored pixel maps, procedural rocks, synthesized audio, custom bitmap font
Status: Accepted · Satisfies: FR-42, NFR-02, NFR-05 · Source: reasoning/01 Level 4
**Decision.** No binary assets. Ship/raider/pickups are palette-indexed text grids; rocks are seeded-procedural; SFX are WebAudio synthesis; text is a 5x7 bitmap font.
**Alternatives.** Free asset packs (style/licence mismatch), AI PNGs (inconsistent grid/palette, undiffable).
**Consequences.** Zero requests after HTML/JS; art is reviewable in git diffs; art iteration cost is code edits.
