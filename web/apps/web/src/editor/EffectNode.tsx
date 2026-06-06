import { Handle, Position, type NodeProps } from "@xyflow/react";
import type { ParamDefinition } from "@soundthread/shared";
import { useThreadStore, type STNode } from "../state/threadStore.js";

/**
 * Registry-driven node. Renders one inlet (typed audio/pvoc), one outlet, and a
 * control per parameter. Replaces the Godot dynamically-built GraphNode
 * (graph_edit._make_node + valueslider.tscn).
 */
export function EffectNode({ id, data }: NodeProps<STNode>) {
  const setParam = useThreadStore((s) => s.setParam);
  const toggleBypass = useThreadStore((s) => s.toggleBypass);
  const def = data.def;

  const hasInput = def.kind !== "input" && def.kind !== "synthesis";
  const hasOutput = def.kind !== "output";
  const inletCount = Math.max(1, data.inletCount);

  return (
    <div className={`st-node${data.bypassed ? " bypassed" : ""}`}>
      {hasInput &&
        Array.from({ length: inletCount }, (_, i) => (
          <Handle
            key={`in-${i}`}
            id={`in-${i}`}
            type="target"
            position={Position.Left}
            data-porttype={def.inputType}
            style={{ top: `${((i + 1) / (inletCount + 1)) * 100}%` }}
            isValidConnection={(c) => connectionAllowed(c.source, def.inputType)}
          />
        ))}

      <div className="st-node__title">
        <span>{def.title}</span>
        {def.allowBypass && (
          <button
            title="Bypass node"
            onClick={() => toggleBypass(id)}
            style={{ background: "none", border: "none", cursor: "pointer", color: "inherit" }}
          >
            ⏻
          </button>
        )}
      </div>

      <div className="st-node__body">
        {def.kind === "input" && <InputFilePicker nodeId={id} data={data} />}
        {def.parameters.length === 0 && def.kind !== "input" && (
          <span style={{ opacity: 0.5 }}>
            {def.kind === "output" ? "(downloadable result)" : "no parameters"}
          </span>
        )}
        {def.parameters.map((p) => (
          <ParamControl
            key={p.id}
            param={p}
            value={data.params[p.id]?.value}
            onChange={(v) => setParam(id, p.id, v)}
          />
        ))}
      </div>

      {hasOutput && (
        <Handle
          id="out-0"
          type="source"
          position={Position.Right}
          data-porttype={def.outputType}
        />
      )}
    </div>
  );
}

function InputFilePicker({
  nodeId,
  data,
}: {
  nodeId: string;
  data: { inputFileName?: string; inputFileUrl?: string };
}) {
  const setInputFile = useThreadStore((s) => s.setInputFile);
  return (
    <div className="st-param">
      <input
        type="file"
        accept="audio/wav,audio/*"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          // Local preview only; server upload happens at run time (spec §7.2).
          setInputFile(nodeId, file.name, URL.createObjectURL(file));
        }}
      />
      {data.inputFileName && (
        <div style={{ marginTop: 4 }}>
          <div style={{ opacity: 0.7, fontSize: 11 }}>{data.inputFileName}</div>
          {data.inputFileUrl && (
            <audio controls src={data.inputFileUrl} style={{ width: "100%", height: 28 }} />
          )}
        </div>
      )}
    </div>
  );
}

function ParamControl({
  param,
  value,
  onChange,
}: {
  param: ParamDefinition;
  value: number | string | boolean | undefined;
  onChange: (v: number | string | boolean) => void;
}) {
  // Structural controls are not value editors here.
  if (param.uitype === "button" || param.uitype === "addremoveinlets") {
    return null;
  }

  if (param.uitype === "checkbutton" || param.uitype === "toggle") {
    return (
      <div className="st-param">
        <label>
          <input
            type="checkbox"
            checked={Boolean(value)}
            onChange={(e) => onChange(e.target.checked)}
          />{" "}
          {param.paramname}
        </label>
      </div>
    );
  }

  if (param.uitype === "lineedit") {
    return (
      <div className="st-param">
        <label>{param.paramname}</label>
        <input
          type="text"
          value={String(value ?? "")}
          onChange={(e) => onChange(e.target.value)}
          style={{ width: "100%" }}
        />
      </div>
    );
  }

  if (param.uitype === "optionbutton") {
    return (
      <div className="st-param">
        <label>{param.paramname}</label>
        <select value={String(value)} onChange={(e) => onChange(e.target.value)}>
          {(param.options ?? []).map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
      </div>
    );
  }

  // hslider
  return (
    <div className="st-param">
      <label>
        {param.paramname}: {Number(value).toFixed(2)}
      </label>
      <input
        type="range"
        min={param.minrange ?? 0}
        max={param.maxrange ?? 1}
        step={param.step ?? 0.01}
        value={Number(value)}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  );
}

/**
 * Type-compatibility check for connections (audio outlet must not feed a pvoc
 * inlet and vice-versa). Looks the source node's output type up in the store.
 */
function connectionAllowed(sourceId: string | null, targetType: string): boolean {
  if (!sourceId) return false;
  const src = useThreadStore
    .getState()
    .nodes.find((n) => n.id === sourceId);
  if (!src) return false;
  return src.data.def.outputType === targetType;
}
