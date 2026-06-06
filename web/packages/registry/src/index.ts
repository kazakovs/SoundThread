import type { NodeRegistry } from "@soundthread/shared";
import generated from "../data/registry.json" with { type: "json" };

/**
 * The full node catalogue, generated from `scenes/main/process_help.json`
 * by `scripts/generate.mjs`. Regenerate with `pnpm --filter @soundthread/registry generate`.
 */
export const registry: NodeRegistry = generated as unknown as NodeRegistry;

export { importLegacyThread } from "./importThd.js";
export {
  FFT_SIZE_OPTIONS,
  FFT_OVERLAP_OPTIONS,
} from "./fft.js";
