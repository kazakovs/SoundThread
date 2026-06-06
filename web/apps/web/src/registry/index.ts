import type { NodeRegistry, NodeDefinition } from "@soundthread/shared";
import { registry } from "@soundthread/registry";

/**
 * The full node catalogue generated from the Godot `process_help.json`.
 * (Previously a hand-written sample; now the real 129-node registry.)
 */
export function loadRegistry(): NodeRegistry {
  return registry;
}

export function defaultParams(def: NodeDefinition) {
  const params: Record<string, { value: number | string | boolean }> = {};
  for (const p of def.parameters) {
    params[p.id] = { value: p.value };
  }
  return params;
}
