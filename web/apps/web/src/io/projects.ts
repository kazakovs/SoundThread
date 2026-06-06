import type { Thread } from "@soundthread/shared";

/**
 * Local (browser) project persistence — a dev stand-in for the authenticated,
 * server-backed projects in spec §7.3/§9. Same shape as the future API so this
 * can be swapped for fetch('/api/projects') without touching callers.
 *
 * TODO(migration): replace this module's body with API calls once auth +
 * Postgres are in place.
 */
const KEY = "soundthread.projects";

export interface StoredProject {
  id: string;
  name: string;
  thread: Thread;
  updatedAt: string;
}

function readAll(): StoredProject[] {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as StoredProject[]) : [];
  } catch {
    return [];
  }
}

function writeAll(projects: StoredProject[]): void {
  localStorage.setItem(KEY, JSON.stringify(projects));
}

export function listProjects(): StoredProject[] {
  return readAll().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

/** Create or update a project by name. Returns the saved record. */
export function saveProject(name: string, thread: Thread): StoredProject {
  const projects = readAll();
  const now = new Date().toISOString();
  const existing = projects.find((p) => p.name === name);
  if (existing) {
    existing.thread = thread;
    existing.updatedAt = now;
    writeAll(projects);
    return existing;
  }
  const created: StoredProject = {
    id: crypto.randomUUID(),
    name,
    thread,
    updatedAt: now,
  };
  projects.push(created);
  writeAll(projects);
  return created;
}

export function loadProject(id: string): StoredProject | undefined {
  return readAll().find((p) => p.id === id);
}

export function deleteProject(id: string): void {
  writeAll(readAll().filter((p) => p.id !== id));
}
