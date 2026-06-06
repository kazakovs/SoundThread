/**
 * Thread = a saved/submittable project graph. Ported from the Godot `.thd`
 * format (`save_load.gd`), but keyed by parameter id rather than Godot node
 * paths. This is BOTH the persistence format and the job-submission payload.
 *
 * See docs/web-rewrite-spec.md §5.2.
 */

export interface Vec2 {
  x: number;
  y: number;
}

export interface ParamValue {
  value: number | string | boolean;
  /** Automation points (full-parity feature). x,y in editor space; engine scales them. */
  breakpoints?: Vec2[];
}

export interface ThreadNode {
  /** Unique within the thread; connections reference these. */
  id: number;
  /** Registry key (NodeDefinition.command). */
  command: string;
  position: Vec2;
  /** Parameter values keyed by ParamDefinition.id. */
  params: Record<string, ParamValue>;
  bypassed?: boolean;

  // --- node-kind specifics ---
  /** Dynamic inlet count for add/remove-inlet nodes. */
  inletCount?: number;
  /** Free text for the "notes" utility node. */
  notes?: string;
  /** Object-store key of the uploaded audio for an input node. */
  inputFileRef?: string;
  /** Optional trim (seconds) applied to an input node's audio. */
  trim?: { start: number; end: number } | null;
}

export interface ThreadConnection {
  fromNodeId: number;
  fromPort: number;
  toNodeId: number;
  toPort: number;
}

export interface Thread {
  schemaVersion: number;
  /** Thread-global FFT settings used by pvoc analysis & fftwindow* scaling. */
  fftSize: number;
  fftOverlap: number;
  nodes: ThreadNode[];
  connections: ThreadConnection[];
}

export const THREAD_SCHEMA_VERSION = 1;

export function emptyThread(): Thread {
  return {
    schemaVersion: THREAD_SCHEMA_VERSION,
    fftSize: 1024,
    fftOverlap: 3,
    nodes: [],
    connections: [],
  };
}
