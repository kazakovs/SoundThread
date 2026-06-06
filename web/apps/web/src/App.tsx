import { Palette } from "./editor/Palette.js";
import { ThreadEditor } from "./editor/ThreadEditor.js";
import { useThreadStore } from "./state/threadStore.js";

export function App() {
  const toThread = useThreadStore((s) => s.toThread);

  return (
    <div className="st-layout">
      <Palette />
      <div style={{ position: "relative" }}>
        <ThreadEditor />
        <button
          style={{ position: "absolute", top: 12, right: 12, zIndex: 10, padding: "6px 12px" }}
          onClick={() => {
            // Placeholder for "Run": serialises to the spec Thread format.
            // Later this POSTs to /api/jobs and opens the progress stream.
            // eslint-disable-next-line no-console
            console.log(JSON.stringify(toThread(), null, 2));
          }}
        >
          Export thread →
        </button>
      </div>
    </div>
  );
}
