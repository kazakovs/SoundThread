import { Palette } from "./editor/Palette.js";
import { ThreadEditor } from "./editor/ThreadEditor.js";
import { Toolbar } from "./editor/Toolbar.js";

export function App() {
  return (
    <div className="st-shell">
      <Toolbar />
      <div className="st-layout">
        <Palette />
        <div style={{ position: "relative" }}>
          <ThreadEditor />
        </div>
      </div>
    </div>
  );
}
