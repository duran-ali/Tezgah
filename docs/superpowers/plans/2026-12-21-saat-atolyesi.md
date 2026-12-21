# Saat Atölyesi Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans.

**Goal:** Browser workshop in which a 6497-1 is assembled part by part and really runs.
**Architecture:** Pure, tested simulation (`src/sim`) → geometry helpers (`src/geo`) → part models and stage (`src/render`) → DOM UI (`src/ui`). Rendering only reads angles from the simulation.
**Tech Stack:** Vite, TypeScript, Three.js, polygon-clipping, Vitest.
**Spec:** `docs/superpowers/specs/2026-12-21-saat-atolyesi-design.md`

## Global Constraints
- Units mm. Movement frame: +z = bridge side, +y = crown (3 o'clock), +x = 12 o'clock. Positive rotation about z = clockwise seen from the dial.
- UI copy in Turkish. Tooth counts and values exactly as in the spec.

## Review Focus
- Tab hidden for minutes, then shown → no time jump/explosion (dt clamp test).
- Spring runs out while running → stops cleanly and can be rewound (test).
- Winding past full → clamps at 46 h (test).
- Pallet placed with a wound spring → refused with reason (test).
- Corrupt or old saved progress → starts fresh instead of crashing (test).

### Task 1: Simulation core
Files: `src/sim/{constants,gears,escapement,mainspring,movement,assembly}.ts`, `tests/*.test.ts`
- [ ] Tests: train ratio 18 000 vph; reserve 46 h; hour/minute 12:1; every mesh pair tooth-in-gap; escape wheel 12° per beat; mainspring turn count matches winding; run modes; Review Focus items
- [ ] Implement until green; commit
### Task 2: Geometry kit
Files: `src/geo/{poly,solid,gear}.ts`
- [ ] Chamfered extrusion with cap/bevel/wall groups, gear and wheel shapes; tests for closed, finite meshes; commit
### Task 3: Materials, light, stage
Files: `src/render/{textures,materials,environment,stage,workshop}.ts`
- [ ] Studio environment, Geneva stripes, perlage, bench; screenshot check; commit
### Task 4: Part models
Files: `src/render/parts/*.ts`, `src/render/watch.ts`
- [ ] All parts built in place; screenshots both sides, compared with the reference; commit
### Task 5: Workshop interaction and UI
Files: `src/ui/*`, `src/main.ts`, `src/audio.ts`, `index.html`
- [ ] Drag/snap/refuse, screws, flip, instructions, wind/run/set/speed, menu; end-to-end Playwright run of the whole assembly; commit
### Task 6: Visual polish, README, full verification
- [ ] Close-up screenshots, performance check, build, push
