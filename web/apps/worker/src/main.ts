/**
 * Job worker / orchestrator (spec §10).
 *
 * Responsibilities:
 *  1. Claim a queued job (BullMQ/Redis).
 *  2. Provision a per-job workspace; download input file(s) into it.
 *  3. Launch an EPHEMERAL Kubernetes Job from the CDP image with the workspace
 *     mounted, network disabled, and resource caps (CPU/mem/pids/timeout).
 *  4. Run @soundthread/engine inside it; stream JobEvents back to the API.
 *  5. Copy the final .wav to the object store; tear down the Job + workspace.
 *
 * This file is a skeleton; the K8s Job spec + queue wiring come post-UI.
 */

async function main() {
  // TODO: connect to queue, loop claiming jobs, dispatch to a K8s Job runner.
  console.log("[worker] skeleton — implement queue + K8s Job dispatch");
}

void main();
