# SoundThread Web — monorepo

Browser-based rewrite of the Godot SoundThread app. Spec: [`../docs/web-rewrite-spec.md`](../docs/web-rewrite-spec.md).

> **Current focus:** the node-connection UI (`apps/web`). The engine, API and
> worker are coherent skeletons to be filled in after the editor is ready.

## Layout

```
web/
├─ apps/
│  ├─ web/      React + React Flow editor          ← PRIORITY (node connection UI)
│  ├─ api/      NestJS API (auth, projects, files, jobs)   — skeleton
│  └─ worker/   Job claimer → K8s ephemeral-Job dispatcher — skeleton
└─ packages/
   ├─ shared/   TS types shared everywhere (Thread, NodeRegistry, Job…)
   ├─ registry/ Generated 129-node registry + legacy .thd → Thread importer
   └─ engine/   Port of run_thread.gd (orchestration)       — skeleton
```

## Stack & decisions (from the spec)

| Concern | Choice |
|---|---|
| Frontend | React + **React Flow (xyflow)** + Zustand + Vite |
| API | **NestJS** |
| Job isolation | **Ephemeral container per job**, on **Kubernetes Jobs** |
| Engine/worker | Node + TypeScript |
| Auth/persistence | Authenticated users, server-saved projects (Postgres) |
| Output | Downloadable audio file |
| Quota | 10 processings/day (`DAILY_JOB_QUOTA` in `@soundthread/shared`) |

## Getting started

```bash
cd web
pnpm install          # requires pnpm 9 + Node 20
pnpm dev              # runs all `dev` tasks via turbo
# or just the editor:
pnpm --filter @soundthread/web dev      # http://localhost:5173
```

The **"Export thread →"** button in the editor serialises the current graph to
the spec's `Thread` JSON and logs it to the console — this is the payload that
will later be POSTed to `/api/jobs`.

## What's wired vs stubbed

- ✅ `apps/web` — working registry-driven node editor: searchable palette,
  add/connect nodes, typed audio/pvoc ports (incl. multi-inlet), per-parameter
  controls (slider/option/check/toggle/lineedit), bypass, input-file picker with
  Web Audio preview, and a toolbar: New / Open JSON / Save JSON / Import .thd /
  Save & Open Project (localStorage stand-in for the future API). Driven by the
  full 129-node registry.
- ✅ `packages/shared` — the full data contract (§5 of the spec).
- ✅ `packages/registry` — `process_help.json` → typed `NodeRegistry` converter
  (`pnpm --filter @soundthread/registry generate`) and `importLegacyThread()`
  (`.thd` → `Thread`), validated against every `examples/*.thd`.
- 🟡 `apps/api` — NestJS modules + routes present, all handlers are `todo` stubs.
- 🟡 `packages/engine` — decomposed module skeleton (`runThread`, `graph`,
  `buildCommand`, `wav`); functions `throw "not yet implemented"` with the
  source `run_thread.gd` line references to port from.
- 🟡 `apps/worker` — bootstrap stub describing the K8s-Job dispatch loop.

## Migration order (see spec §14)

1. Build out the editor (this milestone): node connection UI, palette from the
   real registry, project save/load.
2. ~~Convert `process_help.json` → typed `NodeRegistry`~~ — **done** (`packages/registry`).
3. Port the engine (`run_thread.gd`) into `packages/engine`, mono-first.
4. API + queue + K8s worker + container image based on the existing CDP Dockerfile.

## Imports

Canonical format is the new `Thread` JSON (param-id-keyed). Legacy Godot `.thd`
files (path-keyed) are read via `importLegacyThread()` in `@soundthread/registry`
— a one-way converter, validated against every `examples/*.thd`. See spec §16.
