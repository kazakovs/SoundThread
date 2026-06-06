import { create } from "zustand";
import {
  addEdge,
  applyEdgeChanges,
  applyNodeChanges,
  type Connection,
  type Edge,
  type EdgeChange,
  type Node,
  type NodeChange,
} from "@xyflow/react";
import type {
  NodeDefinition,
  NodeRegistry,
  Thread,
} from "@soundthread/shared";
import { THREAD_SCHEMA_VERSION } from "@soundthread/shared";
import { loadRegistry, defaultParams } from "../registry/index.js";

/** Data carried by each React Flow node in the editor. */
export interface EffectNodeData {
  command: string;
  title: string;
  def: NodeDefinition;
  params: Record<string, { value: number | string | boolean }>;
  bypassed: boolean;
  /** Number of input ports (1 for most; >1 for add/remove-inlet nodes). */
  inletCount: number;
  /** Input-node local file selection (preview only until server upload). */
  inputFileName?: string;
  inputFileUrl?: string;
  [key: string]: unknown;
}

export type STNode = Node<EffectNodeData, "effect">;

interface ThreadState {
  registry: NodeRegistry;
  nodes: STNode[];
  edges: Edge[];
  nextId: number;
  fftSize: number;
  fftOverlap: number;

  onNodesChange: (changes: NodeChange<STNode>[]) => void;
  onEdgesChange: (changes: EdgeChange[]) => void;
  onConnect: (conn: Connection) => void;
  addNode: (command: string, position?: { x: number; y: number }) => void;
  setParam: (nodeId: string, paramId: string, value: number | string | boolean) => void;
  toggleBypass: (nodeId: string) => void;
  setInputFile: (nodeId: string, name: string, url: string) => void;

  /** Replace the whole graph from a Thread (used by open/import). */
  loadThread: (thread: Thread) => void;
  /** Clear the canvas. */
  newThread: () => void;
  /** Serialize the current graph into the spec's Thread wire format (§5.2). */
  toThread: () => Thread;
}

const portIndex = (handle: string | null | undefined): number => {
  if (!handle) return 0;
  const n = Number(handle.split("-").pop());
  return Number.isFinite(n) ? n : 0;
};

/** How many inlets a freshly-placed node of this definition should have. */
function initialInletCount(def: NodeDefinition): number {
  const ar = def.parameters.find((p) => p.uitype === "addremoveinlets");
  if (ar) return Math.max(1, Number(ar.value) || 1);
  return 1;
}

function makeNode(
  registry: NodeRegistry,
  id: string,
  command: string,
  position: { x: number; y: number },
  opts: {
    params?: Record<string, { value: number | string | boolean }>;
    bypassed?: boolean;
    inletCount?: number;
    inputFileName?: string;
  } = {},
): STNode | null {
  const def = registry[command];
  if (!def) return null;
  return {
    id,
    type: "effect",
    position,
    data: {
      command,
      title: def.title,
      def,
      params: opts.params ?? defaultParams(def),
      bypassed: opts.bypassed ?? false,
      inletCount: opts.inletCount ?? initialInletCount(def),
      inputFileName: opts.inputFileName,
    },
  };
}

export const useThreadStore = create<ThreadState>((set, get) => ({
  registry: loadRegistry(),
  nodes: [],
  edges: [],
  nextId: 1,
  fftSize: 1024,
  fftOverlap: 3,

  onNodesChange: (changes) =>
    set({ nodes: applyNodeChanges(changes, get().nodes) }),

  onEdgesChange: (changes) =>
    set({ edges: applyEdgeChanges(changes, get().edges) }),

  onConnect: (conn) => set({ edges: addEdge(conn, get().edges) }),

  addNode: (command, position = { x: 120, y: 120 }) => {
    const id = String(get().nextId);
    const node = makeNode(get().registry, id, command, position);
    if (!node) return;
    set({ nodes: [...get().nodes, node], nextId: get().nextId + 1 });
  },

  setParam: (nodeId, paramId, value) =>
    set({
      nodes: get().nodes.map((n) =>
        n.id === nodeId
          ? {
              ...n,
              data: {
                ...n.data,
                params: { ...n.data.params, [paramId]: { value } },
              },
            }
          : n,
      ),
    }),

  toggleBypass: (nodeId) =>
    set({
      nodes: get().nodes.map((n) =>
        n.id === nodeId
          ? { ...n, data: { ...n.data, bypassed: !n.data.bypassed } }
          : n,
      ),
    }),

  setInputFile: (nodeId, name, url) =>
    set({
      nodes: get().nodes.map((n) =>
        n.id === nodeId
          ? { ...n, data: { ...n.data, inputFileName: name, inputFileUrl: url } }
          : n,
      ),
    }),

  loadThread: (thread) => {
    const { registry } = get();
    const nodes: STNode[] = [];
    let maxId = 0;
    for (const tn of thread.nodes) {
      maxId = Math.max(maxId, tn.id);
      const node = makeNode(registry, String(tn.id), tn.command, tn.position, {
        params: tn.params,
        bypassed: tn.bypassed,
        inletCount: tn.inletCount,
        inputFileName: tn.inputFileRef,
      });
      if (node) nodes.push(node);
    }
    const edges: Edge[] = thread.connections.map((c) => ({
      id: `e-${c.fromNodeId}.${c.fromPort}-${c.toNodeId}.${c.toPort}`,
      source: String(c.fromNodeId),
      target: String(c.toNodeId),
      sourceHandle: `out-${c.fromPort}`,
      targetHandle: `in-${c.toPort}`,
    }));
    set({
      nodes,
      edges,
      nextId: maxId + 1,
      fftSize: thread.fftSize,
      fftOverlap: thread.fftOverlap,
    });
  },

  newThread: () =>
    set({ nodes: [], edges: [], nextId: 1, fftSize: 1024, fftOverlap: 3 }),

  toThread: () => {
    const { nodes, edges, fftSize, fftOverlap } = get();
    return {
      schemaVersion: THREAD_SCHEMA_VERSION,
      fftSize,
      fftOverlap,
      nodes: nodes.map((n) => ({
        id: Number(n.id),
        command: n.data.command,
        position: { x: n.position.x, y: n.position.y },
        params: n.data.params,
        bypassed: n.data.bypassed,
        ...(n.data.inletCount > 1 ? { inletCount: n.data.inletCount } : {}),
        ...(n.data.inputFileName ? { inputFileRef: n.data.inputFileName } : {}),
      })),
      connections: edges.map((e) => ({
        fromNodeId: Number(e.source),
        fromPort: portIndex(e.sourceHandle),
        toNodeId: Number(e.target),
        toPort: portIndex(e.targetHandle),
      })),
    };
  },
}));
