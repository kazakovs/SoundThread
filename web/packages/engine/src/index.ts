/**
 * @soundthread/engine
 *
 * The orchestration engine — the TypeScript port of the Godot app's
 * `scenes/main/scripts/run_thread.gd`. Runs INSIDE the per-job ephemeral
 * container alongside the CDP binaries. Stateless per job (no globals): all
 * paths derive from the job workspace passed in.
 *
 * This is a structured skeleton (spec §13). Behaviour to be ported milestone by
 * milestone (mono first, then stereo/pvoc/merge/automation — spec §11/§12).
 */
export * from "./runThread.js";
export * from "./graph.js";
export * from "./buildCommand.js";
export * from "./wav.js";
