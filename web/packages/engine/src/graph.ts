import type { NodeRegistry, Thread } from "@soundthread/shared";

/**
 * Topological sort (Kahn's algorithm) — port of run_thread.gd:215-229.
 * Returns ThreadNode ids in execution order.
 */
export function topologicalOrder(_thread: Thread): number[] {
  // TODO: build indegree map from connections, drain zero-indegree queue.
  throw new Error("topologicalOrder: not yet implemented");
}

export interface ValidationResult {
  ok: boolean;
  reason?: string;
}

/**
 * Port of validation logic (run_thread.gd:67-213, 1342-1440):
 *  - a path exists from an input/synthesis node to the output node, through at
 *    least one non-bypassed processing node;
 *  - every inlet of a multi-input node traces back to some input;
 *  - no cycles.
 */
export function validateThread(
  _thread: Thread,
  _registry: NodeRegistry,
): ValidationResult {
  // TODO: port path_exists_through_all_nodes, validate_path_inlets,
  // validate_bypass, detect_cycles.
  throw new Error("validateThread: not yet implemented");
}
