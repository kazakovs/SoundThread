import { useMemo } from "react";
import {
  Background,
  Controls,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
} from "@xyflow/react";
import { useThreadStore } from "../state/threadStore.js";
import { EffectNode } from "./EffectNode.js";

export function ThreadEditor() {
  const nodes = useThreadStore((s) => s.nodes);
  const edges = useThreadStore((s) => s.edges);
  const onNodesChange = useThreadStore((s) => s.onNodesChange);
  const onEdgesChange = useThreadStore((s) => s.onEdgesChange);
  const onConnect = useThreadStore((s) => s.onConnect);

  const nodeTypes = useMemo(() => ({ effect: EffectNode }), []);

  return (
    <ReactFlowProvider>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        fitView
      >
        <Background />
        <Controls />
        <MiniMap pannable zoomable />
      </ReactFlow>
    </ReactFlowProvider>
  );
}
