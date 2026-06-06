import { useState } from "react";
import { useThreadStore } from "../state/threadStore.js";
import {
  downloadThread,
  parseThreadFile,
  pickTextFile,
} from "../io/threadFile.js";
import {
  deleteProject,
  listProjects,
  loadProject,
  saveProject,
  type StoredProject,
} from "../io/projects.js";

export function Toolbar() {
  const toThread = useThreadStore((s) => s.toThread);
  const loadThread = useThreadStore((s) => s.loadThread);
  const newThread = useThreadStore((s) => s.newThread);

  const [projects, setProjects] = useState<StoredProject[]>(() => listProjects());
  const [status, setStatus] = useState<string>("");

  const refresh = () => setProjects(listProjects());

  const openFile = async (accept: string) => {
    const picked = await pickTextFile(accept);
    if (!picked) return;
    try {
      const { thread, warnings } = parseThreadFile(picked.text);
      loadThread(thread);
      setStatus(
        warnings.length
          ? `Imported ${picked.name} with ${warnings.length} warning(s)`
          : `Opened ${picked.name}`,
      );
      if (warnings.length) console.warn("Import warnings:", warnings);
    } catch (err) {
      setStatus(`Failed to open ${picked.name}: ${(err as Error).message}`);
    }
  };

  return (
    <div className="st-toolbar">
      <button onClick={() => { newThread(); setStatus("New thread"); }}>New</button>
      <button onClick={() => openFile("application/json,.json")}>Open JSON</button>
      <button onClick={() => downloadThread(toThread())}>Save JSON</button>
      <button onClick={() => openFile(".thd,application/json")}>Import .thd</button>

      <span className="st-toolbar__sep" />

      <button
        onClick={() => {
          const name = prompt("Project name?");
          if (!name) return;
          saveProject(name, toThread());
          refresh();
          setStatus(`Saved project "${name}"`);
        }}
      >
        Save Project
      </button>

      <select
        value=""
        onChange={(e) => {
          const p = loadProject(e.target.value);
          if (p) {
            loadThread(p.thread);
            setStatus(`Loaded project "${p.name}"`);
          }
        }}
      >
        <option value="" disabled>
          Open Project…
        </option>
        {projects.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </select>

      {projects.length > 0 && (
        <button
          title="Delete a saved project"
          onClick={() => {
            const name = prompt("Delete which project (exact name)?");
            const target = projects.find((p) => p.name === name);
            if (target) {
              deleteProject(target.id);
              refresh();
              setStatus(`Deleted "${target.name}"`);
            }
          }}
        >
          Delete
        </button>
      )}

      <span className="st-toolbar__status">{status}</span>
    </div>
  );
}
