/**
 * Job lifecycle + live event stream. See docs/web-rewrite-spec.md §5.3 and §7.5.
 */
import type { Thread } from "./thread.js";

export type JobStatus =
  | "queued"
  | "running"
  | "succeeded"
  | "failed"
  | "cancelled";

export interface Job {
  id: string;
  ownerId: string;
  projectId?: string;
  /** Snapshot of the submitted thread. */
  thread: Thread;
  status: JobStatus;
  /** 0..100 */
  progress: number;
  /** Object-store key of the final downloadable .wav. */
  outputKey?: string;
  error?: string;
  createdAt: string;
  finishedAt?: string;
}

/**
 * Events streamed to subscribed clients over WebSocket/SSE.
 * These map directly onto the Godot app's progress bar + console output.
 */
export type JobEvent =
  | { type: "status"; status: JobStatus }
  | { type: "progress"; value: number }
  | { type: "stage"; label: string }
  | { type: "log"; line: string; stream: "stdout" | "stderr" | "info" }
  | { type: "done"; outputKey: string }
  | { type: "error"; message: string };
