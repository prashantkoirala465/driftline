# ADR-002 — Pure simulation with an event queue
Status: Accepted · Satisfies: NFR-03, NFR-04, NFR-08 · Source: design §1, §3.11
**Context.** Deterministic, testable game logic; many presentation side effects (audio, particles, shake).
**Decision.** `game/` is DOM-free and seeded; each step returns `GameEvent[]`; scenes translate events to FX/audio.
**Alternatives.** Callbacks/observer on entities (hidden coupling); ECS library (dependency, heavy for scope).
**Consequences.** Replay tests possible. Slight indirection for effects.
