# ADR-004 — O(n·m) circle collision on a torus
Status: Accepted (revisit if NFR-01 fails) · Satisfies: NFR-01
**Decision.** Pairwise circle tests with minimum-image distance. Entity cap ~150 => <10k tests/step.
**Upgrade path.** Uniform-grid spatial hash keyed on cell with wrap; interface `collide(a,b)` unchanged.
