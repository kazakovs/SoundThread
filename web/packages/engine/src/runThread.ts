import type { JobEvent, NodeRegistry, Thread } from "@soundthread/shared";
import { topologicalOrder, validateThread } from "./graph.js";

export interface EngineContext {
  /** Absolute path to the per-job working directory (mounted volume). */
  workspaceDir: string;
  /** Absolute path to the CDP `_cdprogs` directory inside the container. */
  cdpProgsDir: string;
  /** The node catalogue. */
  registry: NodeRegistry;
  /** Resolved local paths of uploaded inputs, keyed by ThreadNode.id. */
  inputFiles: Record<number, string>;
  /** Progress + console sink (forwarded to the API -> clients). */
  emit: (event: JobEvent) => void;
}

export interface EngineResult {
  outputFile: string;
}

/**
 * Port of `run_thread_with_branches` (run_thread.gd:34).
 *
 * Steps (see spec §6.2):
 *  1. validate thread (path to output through >=1 non-bypassed process; no cycles)
 *  2. topological sort
 *  3. for each node: resolve inputs from prior outputs, build + run one CDP
 *     command, record its output file
 *  4. collect output-node inputs, finalise, return the downloadable file
 *
 * MVP (spec §12): mono only — defer stereo split, pvoc dual-mono, multi-input
 * merge, sample-rate/bit-depth matching, automation.
 */
export async function runThread(
  _thread: Thread,
  _ctx: EngineContext,
): Promise<EngineResult> {
  // const validation = validateThread(_thread, _ctx.registry);
  // if (!validation.ok) throw new Error(validation.reason);
  // const order = topologicalOrder(_thread);
  // const outputFiles = new Map<number, string>();
  // for (const nodeId of order) { ...resolve inputs, buildCommand, runCdp... }
  void topologicalOrder;
  void validateThread;
  throw new Error("runThread: not yet implemented — port from run_thread.gd");
}
