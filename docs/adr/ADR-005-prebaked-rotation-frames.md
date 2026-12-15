# ADR-005 — Pre-baked rotation frames instead of runtime canvas rotation
Status: Accepted · Satisfies: NFR-05
**Context.** Runtime `ctx.rotate` on tiny sprites produces shimmering, unevenly sized pixels.
**Decision.** Bake N rotated frames per sprite at boot using nearest-neighbour; quantize sim angle to a frame at draw time.
**Consequences.** ~1 ms boot cost; memory trivial; rotation looks stable and "hand-pixeled".
