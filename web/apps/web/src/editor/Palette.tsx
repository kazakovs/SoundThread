import { useMemo, useState } from "react";
import { useThreadStore } from "../state/threadStore.js";

/** Searchable node palette — replaces the Godot search_menu / explore_menu. */
export function Palette() {
  const registry = useThreadStore((s) => s.registry);
  const addNode = useThreadStore((s) => s.addNode);
  const [filter, setFilter] = useState("");

  const items = useMemo(() => {
    const f = filter.toLowerCase().trim();
    return Object.values(registry).filter((def) => {
      if (!f) return true;
      return (
        def.title.toLowerCase().includes(f) ||
        def.command.toLowerCase().includes(f) ||
        def.category.toLowerCase().includes(f) ||
        def.shortDescription.toLowerCase().includes(f)
      );
    });
  }, [registry, filter]);

  return (
    <div className="st-palette">
      <input
        placeholder="Search nodes…"
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
      />
      {items.map((def) => (
        <button
          key={def.command}
          title={def.shortDescription}
          onClick={() =>
            addNode(def.command, {
              x: 80 + Math.random() * 320,
              y: 80 + Math.random() * 320,
            })
          }
        >
          {def.title}
          <span style={{ opacity: 0.5, fontSize: 10 }}> · {def.category}</span>
        </button>
      ))}
    </div>
  );
}
