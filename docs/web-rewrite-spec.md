# SoundThread Web — Project Specification

> **Status:** Draft v1 — specification for a from-scratch, browser-based rewrite of the
> existing Godot desktop application ("SoundThread").
> **Audience:** the team building the new system. Assumes no prior knowledge of the Godot code.
> Where behaviour must be replicated exactly, this doc cites the original GDScript by file:line so
> you can verify intent against the source of truth.

---

## 1. Goal

Turn the existing single-user **Godot desktop app** — a node-graph editor that orchestrates the
[CDP (Composers Desktop Project)](https://www.composersdesktop.com/) command-line audio tools — into
a **multi-user, browser-based web application** where:

- The **editor** (node graph, parameters, audio preview) runs entirely in the browser.
- The **audio processing** runs **server-side**, inside a Docker image that already has CDP installed
  and can run CDP commands against input files in a mounted workspace (already built by the project owner).
- Users **authenticate** and can **save / load / revisit their threads** (projects) server-side.

The first milestone is a **thin vertical slice** (see §12) that proves the full pipeline end-to-end
on mono audio with a core set of effect nodes, with the architecture designed so full parity (§11)
can be added incrementally.

---

## 2. Locked architecture decisions

| Decision | Choice | Rationale |
|---|---|---|
| **Job isolation** | **Ephemeral container per job** | Strongest isolation for spawning native processes on user input; clean horizontal scaling; reuses the existing CDP Docker image as the worker base. |
| **Node-graph UI library** | **React Flow (xyflow)** | Most mature ecosystem; custom node types map cleanly onto the existing JSON node registry. Implies a **React** frontend. |
| **Auth & persistence** | **Authenticated, server-saved projects** | User accounts from day one; threads (`.thd`) stored server-side with history. |
| **First milestone scope** | **Thin vertical slice** | Mono-only, core nodes, single in/out; defer stereo/pvoc/automation/sample-rate matching. |
| **Backend language** (recommended) | **Node.js + TypeScript** | The orchestration engine ports near 1:1 from GDScript (`child_process.spawn` ≈ `OS.execute_with_pipe`, `fs` ≈ `FileAccess`); shared types between client and server; one language. |

---

## 3. How the current app works (background)

Understanding three pieces of the Godot app is enough to rebuild it.

### 3.1 Nodes are data-driven
There are only ~16 Godot scenes; the **effect nodes are not hand-built**. A single JSON file,
[`scenes/main/process_help.json`](../scenes/main/process_help.json), is the **node registry**: one
entry per CDP process, describing its parameters, I/O types, and metadata. `graph_edit._make_node()`
([`scenes/main/scripts/graph_edit.gd:47`](../scenes/main/scripts/graph_edit.gd)) reads this registry and
dynamically builds a node UI, instantiating a generic `valueslider.tscn` per parameter.

### 3.2 Threads are saved as JSON
Save/load ([`scenes/main/scripts/save_load.gd`](../scenes/main/scripts/save_load.gd)) serialises the
graph to a `.thd` file: a list of nodes (command id, position, control values) plus a list of
connections keyed by **numeric node IDs**. See `examples/*.thd`.

### 3.3 Running a thread = a sequence of CDP subprocess calls
The engine ([`scenes/main/scripts/run_thread.gd`](../scenes/main/scripts/run_thread.gd)) does **not**
build a single piped shell command. It:
1. Reads connections, builds a graph, **topologically sorts** the nodes
   (`run_thread_with_branches`, lines 34–229).
2. For each node in order, resolves its input files by looking up upstream nodes' outputs in an
   `output_files` dictionary (lines 240, 256–291), then builds **one CDP command** via `make_process`
   (line 1135) and runs it with `OS.execute_with_pipe` (`run_command`, line 1495 → 1507).
3. Each node writes a real intermediate `.wav`/`.ana` file on disk; the next node reads it.
   Intermediates are tracked and deleted at the end (lines 61, 656–670).

> **Key takeaway for the rewrite:** the "graph → command" logic is split in two — *connections become
> input filenames* (main loop, via `output_files`), and *a node + its params becomes a program + args*
> (`make_process`). Port both.

---

## 4. Target architecture

```
┌────────────────────────── Browser (React SPA) ───────────────────────────┐
│  React Flow editor   │  Parameter controls  │  Web Audio preview/waveform │
│  Project browser     │  Run panel (progress + streaming console)          │
└───────────────┬───────────────────────────────────────────────┬──────────┘
                │ HTTPS (REST + auth)                             │ WebSocket / SSE
                ▼                                                 ▼ (progress + logs)
┌──────────────────────────── API server (Node/TS) ────────────────────────┐
│  Auth/sessions   Projects CRUD   File upload   Job submit/cancel/status   │
│  Validates graph · enqueues jobs · streams job events to clients          │
└───────────────┬───────────────────────────────┬──────────────────────────┘
                │ enqueue (Redis / BullMQ)        │ read/write
                ▼                                  ▼
┌──────────── Job queue ────────────┐   ┌──────── Postgres ────────┐  ┌──── Object store ────┐
│  pending · running · done · fail  │   │ users · projects · jobs  │  │ uploads · outputs    │
└───────────────┬───────────────────┘   └──────────────────────────┘  └──────────────────────┘
                │ claim job
                ▼
┌──────────────────────── Worker / orchestrator ───────────────────────────┐
│  For each job: spin up an EPHEMERAL container from the CDP image,         │
│  mount a per-job workspace, run the ORCHESTRATION ENGINE inside it        │
│  (topo sort → per-node CDP spawn → file handoff), stream logs/progress,   │
│  collect the final output, tear the container down.                       │
└───────────────────────────────────────────────────────────────────────────┘
```

### Components
- **Frontend SPA** — React + React Flow. Stateless re: processing; holds the working graph, submits it.
- **API server** — Node/TS (Fastify/Express/Nest). Auth, project CRUD, uploads, job lifecycle, event streaming.
- **Job queue** — Redis + BullMQ (recommended). Decouples request from long-running processing.
- **Worker/orchestrator** — claims jobs, manages ephemeral containers, runs the engine, reports events.
- **Engine** — the ported `run_thread.gd` logic. Runs **inside** the per-job container (alongside CDP).
- **Postgres** — users, projects (threads), job records.
- **Object store** (S3-compatible / MinIO) — uploaded inputs and rendered outputs.

---

## 5. Data models

### 5.1 Node registry (ported from `process_help.json`)
Static config shipped with the app; the contract between frontend (rendering) and engine (command building).
Key = CDP command id (e.g. `distort_average`, `pvoc_anal_1`).

```ts
interface NodeDefinition {
  command: string;            // registry key, e.g. "distort_average"
  title: string;
  category: string;
  subcategory: string;
  short_description: string;
  description: string;
  allowbypass: boolean;
  inputtype: string;          // "[0]" = audio (.wav), "[1]" = pvoc analysis (.ana)
  outputtype: string;         // same encoding; drives output file extension
  outputisstereo: boolean;
  stereo: boolean;            // node accepts/handles stereo natively (stereo_input)
  parameters: Record<string, ParamDefinition>; // "param1", "param2", ...
}

interface ParamDefinition {
  paramname: string;
  paramdescription: string;
  uitype: "hslider" | "optionbutton" | "checkbutton";
  flag: string;               // CLI flag prefix, e.g. "-c" or "" (positional)
  value: number;              // default
  minrange: number;
  maxrange: number;
  step: number;
  exponential: boolean;       // slider scaling
  automatable: boolean;       // can take a breakpoint file (full parity only)
  time: boolean;              // value is a % of input-file duration
  min: boolean;               // this slider is the "min" of a linked min/max pair
  max: boolean;               // this slider is the "max" of a linked min/max pair
  outputduration: boolean;    // slider sets the node's output duration
  fftwindowsize: boolean;     // value is a % of the FFT window size
  fftwindowcount: boolean;    // value is a % of the analysis window count
}
```
> Source of meaning: `_get_slider_values_ordered` and `make_process`
> ([`run_thread.gd:1087`](../scenes/main/scripts/run_thread.gd) and `:1135`).
> **Action item:** convert `process_help.json` to this typed schema (mechanical; one-time script).

### 5.2 Thread / project (ported from `.thd`)
Wire format for save/load **and** job submission. Mirrors `save_load.gd` (connections keyed by numeric id).

```ts
interface Thread {
  schemaVersion: number;
  fftSize: number;            // FFT window size index/value (see §10)
  fftOverlap: number;
  nodes: ThreadNode[];
  connections: ThreadConnection[];
}

interface ThreadNode {
  id: number;                 // unique within thread; connections reference these
  command: string;            // registry key
  position: { x: number; y: number };
  params: Record<string, ParamValue>;   // by param id; replaces Godot's path-keyed slider_values
  bypassed?: boolean;
  inletCount?: number;        // for add/remove-inlet nodes
  notes?: string;             // for "notes" utility node
  // input/output node specifics:
  inputFileRef?: string;      // object-store key of uploaded audio (input node)
  trim?: { start: number; end: number } | null;
}

interface ParamValue {
  value: number | string | boolean;
  breakpoints?: { x: number; y: number }[]; // automation (full parity only)
}

interface ThreadConnection {
  fromNodeId: number; fromPort: number;
  toNodeId: number;   toPort: number;
}
```
> **Migration note:** the Godot `.thd` keys slider values by Godot node paths
> (e.g. `"CycleCount/HSlider"`). The new format keys by **param id** from the registry. Provide a
> one-way importer for old `.thd` files if backward compatibility is desired (optional).

### 5.3 Persistence entities

```ts
interface User { id: string; email: string; createdAt: Date; /* auth fields per §9 */ }

interface Project {                 // a saved thread
  id: string; ownerId: string; name: string;
  thread: Thread;                   // JSONB
  createdAt: Date; updatedAt: Date;
}

interface Job {
  id: string; ownerId: string; projectId?: string;
  thread: Thread;                   // snapshot submitted
  status: "queued" | "running" | "succeeded" | "failed" | "cancelled";
  progress: number;                 // 0..100
  outputKey?: string;               // object-store key of final .wav
  error?: string;
  createdAt: Date; finishedAt?: Date;
}
```

---

## 6. The orchestration engine (port of `run_thread.gd`)

This is the core IP. It runs inside the per-job container. Pure logic; ports cleanly to TS and should
be **decomposed** (the original is one 1600-line file — see §13).

### 6.1 Inputs / outputs
- **In:** a `Thread`, the per-job workspace path, the CDP binaries path, resolved local paths of
  uploaded input files, and an `emit(event)` callback for progress + logs.
- **Out:** the final output `.wav` path (+ success/failure), having streamed progress and console lines.

### 6.2 Algorithm (replicates `run_thread_with_branches`, lines 34–692)
1. **Validate** the thread (§6.4). Abort with a clear error if invalid.
2. **Build graph** from connections; compute indegree; **topological sort** (Kahn's algorithm,
   lines 215–229). Reject cycles (`detect_cycles`, line 1567).
3. Init `outputFiles: Map<nodeId, string | string[]>` (string[] = dual-mono pvoc; parity only).
4. **For each node in topo order:**
   a. Resolve inputs: for every incoming connection, look up `outputFiles[fromNode]`, grouped by
      inlet/port and sorted by port (lines 256–291).
   b. If an inlet has multiple inputs → **merge** (`submix mergemany`, lines 936–955). *(parity)*
   c. Branch by node kind:
      - **Input node** (`inputfile`): resolve uploaded file; apply trim via `sfedit cut` if enabled
        (lines 314–377).
      - **Synthesis node** (no inputs, not a file): build + run; bit-depth-match output (lines 378–406).
      - **Bypassed node**: pass input through unchanged (lines 408–430).
      - **Processing node**: build command via §6.3 and run (lines 432–609).
   d. Store the produced file in `outputFiles[nodeId]`; register intermediates for cleanup.
5. **Finalise:** collect inputs to the `outputfile` node; merge if >1 (lines 610–647).
6. **Cleanup:** delete intermediate + breakpoint files; rename final to the user's chosen output name
   (lines 648–683).
7. Emit terminal success/failure.

### 6.3 Command construction (replicates `make_process`, line 1135)
For one processing node:
- **Program + subcommand** from the `command` id (lines 1183–1189):
  - Split on `_` once → `[binary, rest]`. `binary` is the CDP executable.
  - Split `rest` on `_` once → subcommand arg tokens.
  - e.g. `distort_average` → `distort average …`; `pvoc_anal_1` → `pvoc anal 1 …`.
- **Output filename** auto-generated per step; extension `.wav` if output type is audio, `.ana` if pvoc
  (line 1141, driven by `outputtype`).
- **Args order:** `[...subcommand, ...inputFiles, outputFile, ...params]`.
- **Params** (from §5 values; see `_get_slider_values_ordered` + lines 1199–1307):
  - `hslider` → positional `value`, or `"{flag}{value}"` if it has a flag.
    Apply scaling **before** emitting: `time` → `% of input duration`; `fftwindowsize` →
    `% of FFT size`; `fftwindowcount` → `% of analysis window count`; `exponential` scaling for
    automation. *(time/fft/exp scaling beyond plain values = parity; see §11.)*
  - `checkbutton` → emit `flag` only if true.
  - `optionbutton` → emit selected value (positional or flagged).
- **Special case:** `morph_glide` first runs `spec grab` twice to extract windows (lines 1147–1179). *(parity)*
- **Execution** = `spawn(binary, args)` inside the container (replaces `OS.execute_with_pipe`, line 1507),
  capturing stdout/stderr; treat exit≠0 **or** stdout containing `"ERROR:"` as failure
  (`monitor_process`, lines 1535–1561).

### 6.4 Validation (replicates lines 67–213, 1342–1440)
- A valid path must exist from an input/synthesis node to the `outputfile` node, through **at least one
  non-bypassed processing node** (`path_exists_through_all_nodes`, `validate_bypass`).
- Multi-inlet nodes: **every** inlet must trace back to some input (`validate_path_inlets`).
- **No cycles** allowed.
- Nodes with unconnected inputs *or* outputs are excluded from processing (lines 84–134).

### 6.5 WAV introspection (replicates lines 762–851)
Port `get_soundfile_properties` — parse the WAV header (`fmt `/`data` chunks) to read format, channels,
sample rate, bit depth, duration, using a `DataView`/`Buffer`. Needed for stereo detection, duration
(time params), and bit-depth matching. `get_analysis_file_properties` (lines 852–923) is needed for
`.ana` window counts *(parity)*.

---

## 7. API surface

REST over HTTPS; all routes except auth require a session/bearer token. Long-running work is **never**
done in a request — submit returns a `jobId`, progress streams over WS/SSE.

### 7.1 Auth (see §9)
- `POST /auth/register` · `POST /auth/login` · `POST /auth/logout` · `GET /auth/me`

### 7.2 Files
- `POST /files` — multipart upload of an input audio file. Validates type/size; stores in object store.
  → `{ fileKey, name, properties }` (properties = §6.5 readout).
- `GET /files/:key` — signed URL / stream for preview & download.

### 7.3 Projects (saved threads)
- `GET /projects` — list current user's projects.
- `POST /projects` — create `{ name, thread }` → `Project`.
- `GET /projects/:id` · `PUT /projects/:id` · `DELETE /projects/:id`.

### 7.4 Jobs
- `POST /jobs` — body `{ thread, projectId? }`. Server validates (§6.4), enqueues, returns `{ jobId }`.
- `GET /jobs/:id` — status snapshot (`Job`).
- `POST /jobs/:id/cancel` — request cancellation (kills the container; cf. `_on_kill_process_button_down`, line 1334).
- `GET /jobs/:id/output` — signed URL to the rendered `.wav`.

### 7.5 Live job events (WebSocket or SSE)
Subscribe to `jobId`; server pushes:
```ts
type JobEvent =
  | { type: "status";   status: Job["status"] }
  | { type: "progress"; value: number }                 // mirrors progress bar
  | { type: "log";      line: string; stream: "stdout" | "stderr" | "info" } // mirrors console
  | { type: "stage";    label: string }                 // e.g. "Running process: Average"
  | { type: "done";     outputKey: string }
  | { type: "error";    message: string };
```
> These map directly to the original's `progress_label`, `progress_bar`, and `log_console` calls.

---

## 8. Frontend specification

- **Stack:** React + TypeScript + React Flow (xyflow). State via Zustand/Redux. Vite build.
- **Editor canvas:** React Flow with **custom node types generated from the registry** (§5.1). Each node
  renders its parameter controls (sliders/option/checkbuttons), title, help (`?`), randomise (`!`,
  cf. `node_logic.gd:152`), and bypass toggle (when `allowbypass`).
- **Ports & connections:** inlets (left) / outlets (right) typed by `inputtype`/`outputtype`
  (audio vs pvoc); enforce type-compatible connections client-side; multi-input inlets allowed.
- **Node palette / search:** searchable list grouped by category/subcategory, from the registry
  (replaces `search_menu.gd` + `explore_menu.gd`). Favourites optional.
- **Input node:** file upload (→ §7.2) + optional trim UI (start/end).
- **Audio preview:** **Web Audio API** for playback + waveform rendering (replaces the Godot audio
  preview addon). A `preview` node plays the audio feeding it (cf. lines 528–533).
- **Run panel:** "Run" submits the thread (§7.4), shows a **progress bar** and a **streaming console**
  fed by job events (§7.5); offers download/playback of the result on success.
- **Project browser:** list/open/save/rename/delete saved threads (§7.3); dirty-state tracking.
- **FFT settings:** global FFT size + overlap controls (see §10).
- **Automation editor** *(parity)*: the breakpoint curve editor (replaces `breakfilemaker`).

---

## 9. Auth & persistence

- **Auth:** email+password (Argon2/bcrypt) or OAuth; sessions via httpOnly cookie or JWT. Pick one;
  email+password is sufficient for MVP. Rate-limit auth endpoints.
- **Projects:** stored in Postgres (`Project.thread` as JSONB). Per-user listing; ownership enforced
  on every route.
- **Files:** uploads & outputs in object store, keyed and scoped to the owner; signed URLs for access;
  lifecycle/expiry policy for outputs.
- **Quotas:** per-user limits on storage and concurrent jobs (also a cost guard, §10).

---

## 10. Job execution & container lifecycle

1. Worker claims a queued job.
2. Provision a **per-job workspace** (temp dir / volume) and download the job's input file(s) into it.
3. **Launch an ephemeral container** from the CDP image with the workspace mounted, network disabled,
   and resource caps (CPU, memory, pids, wall-clock timeout, max output size).
4. Run the **engine** (§6) inside it; stream stdout/stderr/progress back to the API → clients.
5. On completion, copy the final `.wav` to the object store; record `outputKey`.
6. **Tear down** the container; delete the workspace (intermediates die with it — simpler than the
   original's explicit cleanup, lines 648–670).
7. On cancel (§7.4) or timeout: kill the container, mark `cancelled`/`failed`.

**Concurrency note — this is the #1 porting hazard.** The Godot engine relies on global mutable state
(`Global.outfile`, `process_info`, `process_running`; see `global.gd` and `run_thread.gd:10–16`).
The web engine **must be stateless per job**: all paths derived from the job id, no shared globals,
no cross-job filename collisions. The original's `process_count` integer that uniquely names
intermediates (e.g. `"%s_%d%s"`, line 1144) becomes a per-job-scoped counter.

**FFT settings** (`fftSize`, `fftOverlap`) are thread-global and feed `pvoc_anal` plus any
`fftwindowsize`/`fftwindowcount` parameter scaling (cf. `run_thread.gd:15–16, 1089–1114`). Carry them
on the `Thread` and pass into the engine.

---

## 11. Security

Internet-facing + spawning native processes on user input ⇒ treat as hostile by default.

- **No shell.** Always `spawn(binary, argsArray)` — never string-interpolate a shell command. (The
  original already uses arg arrays.)
- **Filename sanitisation.** Port `Global.check_for_invalid_chars` (`global.gd:6`) and reject/clean
  user-supplied names; never let user input escape the workspace dir (path traversal).
- **Per-job sandbox.** Ephemeral container, no network, dropped capabilities, read-only root FS except
  the mounted workspace, non-root user.
- **Resource limits.** CPU/memory/pids/disk quotas, wall-clock timeout (CDP can hang), max upload size,
  max nodes/connections per graph.
- **Validation.** Reject malformed threads server-side before enqueue (§6.4); whitelist `command` ids
  against the registry (never run an arbitrary binary name from the client).
- **AuthZ.** Every project/job/file access checked against the owner.
- **Abuse/cost.** Per-user concurrent-job and rate limits; queue backpressure.

---

## 12. MVP scope — thin vertical slice

**In:**
- Auth + project save/load (full, since persistence is core per §2).
- Upload one **mono** input file; one `outputfile` node; download the result.
- Node palette from the registry; place/connect/configure nodes; **plain numeric params** (slider,
  option, checkbutton) with min/max + exponential scaling.
- A curated set of **core mono effect nodes** (audio-in → audio-out, single inlet) — choose ~10–15
  reliable processes from `process_help.json` (e.g. `distort_average`, gain/level, filters, reverb-ish).
- Validation (path + no cycles), topological run, per-node CDP spawn, progress + streaming console,
  cleanup-by-container-teardown.
- Bypass toggle.

**Deferred to full parity (§11 of the original behaviour):**
- Stereo handling: split → process per channel → `submix interleave` recombine
  (`stereo_split_and_process`, lines 693–719).
- PVOC chains: `.ana` analysis/resynth, dual-mono pvoc (`process_dual_mono_pvoc`, `match_pvoc_channels`,
  lines 721–760, 1080–1086), pvoc window-count/size param scaling.
- Multi-input inlets + merge (`submix mergemany`, `merge_many_files`, lines 936–955).
- Sample-rate / bit-depth matching across inputs (`match_input_file_sample_rates_and_bit_depths`,
  `classify_format`, lines 957–1052) via `housekeep respec` / `copysfx`.
- **Automation / breakpoint files** (time-scaled `time` params, `outputduration`, exponential remap;
  `write_breakfile`, lines 1220–1330) and the curve-editor UI.
- Synthesis nodes that set their own sample rate; `morph_glide` `spec grab` special case.
- Input trim UI; multiple input nodes.
- Add/remove dynamic inlets.

> The §5 data model and §6 engine structure are designed to accommodate all of the above without
> reshaping — parity work is additive (new node branches + param scaling + extra CDP calls).

---

## 13. Engine decomposition (quality target)

The original `run_thread.gd` is a single ~1600-line file with deep nesting and duplicated
stereo/pvoc branches. The port should be modular from the start:

- `graph/` — parse/validate `Thread`, topo sort, cycle detection.
- `engine/runThread.ts` — the orchestration loop (thin; delegates).
- `engine/buildCommand.ts` — `make_process` equivalent (node + params → `{binary, args, outputFile}`).
- `engine/params.ts` — `_get_slider_values_ordered` equivalent + scaling (time/fft/exponential).
- `engine/strategies/` — `mono`, `stereoSplit`, `pvocDualMono`, `merge` (parity), behind one interface.
- `audio/wav.ts` — WAV/`.ana` header parsing (`get_soundfile_properties`, `get_analysis_file_properties`).
- `cdp/run.ts` — `spawn` wrapper + output monitor + error detection.
- `registry.ts` — typed node registry loader (from converted `process_help.json`).

Use the existing `examples/*.thd` as a **golden test corpus**: run them through the new engine and
compare output audio against the Godot app to catch regressions (especially in parity features).

---

## 14. Suggested milestones

1. **M0 – Foundations:** repo scaffold (frontend/api/worker/shared-types monorepo), auth, Postgres,
   object store, registry conversion script.
2. **M1 – Editor:** React Flow canvas, registry-driven nodes, palette/search, project save/load.
3. **M2 – Thin pipeline:** upload → submit job → ephemeral container → mono engine → progress/console
   stream → download (the §12 slice).
4. **M3 – Hardening:** resource limits, sandboxing, quotas, cancellation, error UX.
5. **M4+ – Parity:** stereo, pvoc, merge, sample-rate/bit-depth matching, automation editor (each a
   self-contained strategy + UI addition).

---

## 15. Resolved decisions (was: open questions)

| Question | Decision |
|---|---|
| Backend framework (Node/TS) | **NestJS**. |
| Ephemeral-job orchestration | **Kubernetes Jobs** (one Job per processing run). |
| Output format | **Downloadable audio file** (`.wav`; transcode is a possible later add-on). |
| Canonical save format | **New `Thread` JSON only** (param-id-keyed). No `.thd` on disk going forward. |
| Legacy `.thd` support | **One-way importer** `.thd → Thread` (built — `@soundthread/registry`). |
| Daily quota | **10 processings/day** (`DAILY_JOB_QUOTA`). |

Still genuinely open / deferred:
- **Anonymous trial** — login-gated entirely, or a limited unauthenticated "try it" mode?
- **Free-tier limits beyond the daily count** — storage cap, max input size, max nodes/graph.
- **Transcoded download formats** (mp3/flac) — yes/no, and where (download-time vs at render).

## 16. Legacy `.thd` → `Thread` import (implemented)

Implemented in `web/packages/registry`:
- `scripts/generate.mjs` converts `scenes/main/process_help.json` → typed `NodeRegistry`
  (`data/registry.json`, 129 nodes). Re-run via `pnpm --filter @soundthread/registry generate`.
- `importLegacyThread(thd)` maps a legacy save to the new `Thread`.

**Mapping rules** (derived from `graph_edit._make_node`, graph_edit.gd:47+ and `save_load.gd`):
- **Connections** use numeric node ids in both formats → 1:1.
- **CheckButton / OptionButton** values are saved under the control name
  (`paramname` without spaces; OptionButton additionally lower-cased) → matched by name;
  OptionButton's saved **index** is resolved to the option **text** via the registry.
- **Slider** values are saved under a node *path*. Usually a segment equals the control name
  (`paramname` without spaces), but some nodes nest sliders in default-named containers
  (e.g. `extend_scramble` → `VBoxContainer/HSplitContainer/HSlider`). The importer therefore
  **name-matches any path segment, then falls back to parameter order** (safe because Godot builds
  and saves sliders in param order). Verified: **100% of slider values in `examples/*.thd` map**.
- **FFT** `fftsize`/`fftoverlap` are saved as **OptionButton indices**; resolved to real values via
  `FFT_SIZE_OPTIONS`/`FFT_OVERLAP_OPTIONS` (from `control.tscn`).
- Automation `brk_data` (`"(x, y)"` strings) → `ParamValue.breakpoints` (consumed later, parity).

---

*Cross-references in this document point at the current Godot source under the repo root
(`scenes/`, `global/`) as the authoritative description of existing behaviour.*
