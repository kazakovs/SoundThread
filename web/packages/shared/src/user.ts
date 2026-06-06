/**
 * Users + saved projects. See docs/web-rewrite-spec.md §5.3 and §9.
 */
import type { Thread } from "./thread.js";

export interface User {
  id: string;
  email: string;
  createdAt: string;
}

export interface Project {
  id: string;
  ownerId: string;
  name: string;
  thread: Thread;
  createdAt: string;
  updatedAt: string;
}

/** Daily processing quota (see decision: 10 processings/day). */
export const DAILY_JOB_QUOTA = 10;
