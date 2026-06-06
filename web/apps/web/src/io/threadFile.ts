import type { Thread } from "@soundthread/shared";
import { importLegacyThread } from "@soundthread/registry";

/**
 * Parse an opened file into a Thread. Accepts either the new canonical Thread
 * JSON (has `schemaVersion`) or a legacy Godot `.thd` file (converted via the
 * one-way importer).
 */
export function parseThreadFile(text: string): {
  thread: Thread;
  warnings: string[];
} {
  const data = JSON.parse(text) as unknown;
  if (data && typeof data === "object" && "schemaVersion" in data) {
    return { thread: data as Thread, warnings: [] };
  }
  // Treat anything else as a legacy .thd.
  return importLegacyThread(data as never);
}

/** Trigger a browser download of the current thread as canonical JSON. */
export function downloadThread(thread: Thread, filename = "thread.json"): void {
  const blob = new Blob([JSON.stringify(thread, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/** Open a file picker and resolve its text contents. */
export function pickTextFile(accept: string): Promise<{ name: string; text: string } | null> {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = accept;
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) return resolve(null);
      const reader = new FileReader();
      reader.onload = () => resolve({ name: file.name, text: String(reader.result) });
      reader.onerror = () => resolve(null);
      reader.readAsText(file);
    };
    input.click();
  });
}
