import type {
  NodeDefinition,
  NodeRegistry,
  Thread,
  ThreadConnection,
  ThreadNode,
  ParamValue,
} from "@soundthread/shared";
import { THREAD_SCHEMA_VERSION } from "@soundthread/shared";
import { registry as defaultRegistry } from "./index.js";
import { fftSizeFromIndex, fftOverlapFromIndex } from "./fft.js";

/**
 * Shape of the legacy Godot `.thd` save file (see save_load.gd).
 * Connections reference numeric node ids; control values are keyed by Godot
 * node names/paths.
 */
interface LegacyThd {
  nodes: LegacyNode[];
  connections: LegacyConnection[];
  fftsize?: number; // OptionButton selected index
  fftoverlap?: number; // OptionButton selected index
}

interface LegacyNode {
  id: number;
  name: string;
  command: string;
  offset: { x: number; y: number };
  // slider path (e.g. "CycleCount/HSplitContainer/HSlider") -> value + meta
  slider_values?: Record<string, { value: number; meta?: Record<string, unknown> }>;
  checkbutton_states?: Record<string, boolean>;
  optionbutton_values?: Record<string, number>; // selected index
  addremoveinlets?: { inlet_count?: number };
  notes?: Record<string, string>;
}

interface LegacyConnection {
  from_node_id: number;
  from_port: number;
  to_node_id: number;
  to_port: number;
}

/** Build the Godot control-name -> param-id maps for a node definition. */
function nameMaps(def: NodeDefinition) {
  const slider = new Map<string, string>(); // "CycleCount" -> "param1"
  const check = new Map<string, string>();
  const option = new Map<string, string>(); // lowercased
  const sliderOrder: string[] = []; // hslider param ids in registry order
  for (const p of def.parameters) {
    const bare = p.paramname.replace(/ /g, "");
    if (p.uitype === "hslider") {
      slider.set(bare, p.id);
      sliderOrder.push(p.id);
    } else if (p.uitype === "checkbutton" || p.uitype === "toggle") {
      check.set(bare, p.id);
    } else if (p.uitype === "optionbutton") {
      option.set(bare.toLowerCase(), p.id);
    }
  }
  return { slider, check, option, sliderOrder };
}

/**
 * Resolve a saved slider path to a param id. Most nodes name the slider root
 * after the param (`paramname` without spaces), so any path segment matching a
 * known slider name wins. Some nodes nest sliders inside default-named
 * containers (e.g. "VBoxContainer/HSplitContainer/HSlider"); for those we fall
 * back to positional order, which is safe because Godot builds and saves
 * sliders in parameter order.
 */
function resolveSliderId(
  pathKey: string,
  maps: ReturnType<typeof nameMaps>,
  takeNextPositional: () => string | undefined,
): string | undefined {
  for (const seg of pathKey.split("/")) {
    const id = maps.slider.get(seg);
    if (id) return id;
  }
  return takeNextPositional();
}

/** Parse legacy brk_data (array of "(x, y)" strings) -> breakpoints. */
function parseBreakpoints(meta: Record<string, unknown> | undefined) {
  const raw = meta?.["brk_data"];
  if (!Array.isArray(raw)) return undefined;
  const pts = raw
    .map((s) => {
      if (typeof s !== "string") return null;
      const m = s.replace(/[()]/g, "").split(",");
      if (m.length !== 2) return null;
      return { x: Number(m[0]), y: Number(m[1]) };
    })
    .filter((p): p is { x: number; y: number } => p !== null);
  return pts.length ? pts : undefined;
}

export interface ImportResult {
  thread: Thread;
  warnings: string[];
}

/**
 * One-way importer: legacy Godot `.thd` JSON -> the new canonical Thread.
 * Unknown commands/params are skipped with a warning rather than failing.
 */
export function importLegacyThread(
  thd: LegacyThd,
  registry: NodeRegistry = defaultRegistry,
): ImportResult {
  const warnings: string[] = [];
  const nodes: ThreadNode[] = [];

  for (const ln of thd.nodes) {
    const def = registry[ln.command];
    if (!def) {
      warnings.push(`Unknown command "${ln.command}" (node ${ln.id}) — skipped.`);
      continue;
    }
    const maps = nameMaps(def);
    const params: Record<string, ParamValue> = {};

    // sliders: name-match by any path segment, else fall back to param order.
    // The positional queue yields hslider ids not already filled by a name match.
    const positionalQueue = [...maps.sliderOrder];
    const takeNextPositional = () => {
      while (positionalQueue.length) {
        const id = positionalQueue.shift()!;
        if (!(id in params)) return id;
      }
      return undefined;
    };
    for (const [pathKey, info] of Object.entries(ln.slider_values ?? {})) {
      const id = resolveSliderId(pathKey, maps, takeNextPositional);
      if (!id || id in params) continue;
      const pv: ParamValue = { value: info.value };
      const bp = parseBreakpoints(info.meta);
      if (bp) pv.breakpoints = bp;
      params[id] = pv;
    }

    // checkbuttons: key is the control name
    for (const [name, val] of Object.entries(ln.checkbutton_states ?? {})) {
      const id = maps.check.get(name);
      if (id) params[id] = { value: Boolean(val) };
    }

    // optionbuttons: key is the lowercased control name; value is an index
    for (const [name, idx] of Object.entries(ln.optionbutton_values ?? {})) {
      const id = maps.option.get(name.toLowerCase());
      if (!id) continue;
      const def_param = def.parameters.find((p) => p.id === id);
      const options = def_param?.options ?? [];
      params[id] = { value: options[idx] ?? String(idx) };
    }

    const node: ThreadNode = {
      id: ln.id,
      command: ln.command,
      position: { x: ln.offset.x, y: ln.offset.y },
      params,
    };
    if (ln.addremoveinlets?.inlet_count != null) {
      node.inletCount = ln.addremoveinlets.inlet_count;
    }
    if (ln.notes && Object.keys(ln.notes).length > 0) {
      node.notes = Object.values(ln.notes)[0];
    }
    nodes.push(node);
  }

  const connections: ThreadConnection[] = (thd.connections ?? []).map((c) => ({
    fromNodeId: c.from_node_id,
    fromPort: c.from_port,
    toNodeId: c.to_node_id,
    toPort: c.to_port,
  }));

  return {
    thread: {
      schemaVersion: THREAD_SCHEMA_VERSION,
      fftSize: fftSizeFromIndex(thd.fftsize ?? 9),
      fftOverlap: fftOverlapFromIndex(thd.fftoverlap ?? 2),
      nodes,
      connections,
    },
    warnings,
  };
}
