import type { NodeDefinition, ThreadNode } from "@soundthread/shared";

export interface BuiltCommand {
  /** Absolute path to the CDP binary. */
  binary: string;
  /** Full argument vector: [...subcommand, ...inputFiles, outputFile, ...params]. */
  args: string[];
  /** The produced output file path (.wav or .ana). */
  outputFile: string;
}

/**
 * Port of `make_process` (run_thread.gd:1135).
 *
 * - Program + subcommand come from the command id split on "_"
 *   (e.g. "distort_average" -> binary "distort", subcommand "average";
 *    "pvoc_anal_1" -> binary "pvoc", subcommand ["anal","1"]).
 * - Output extension is .wav for an audio output, .ana for a pvoc output.
 * - Params are appended via the rules in `_get_slider_values_ordered`
 *   (run_thread.gd:1087) with time/fft/exponential scaling applied here.
 */
export function buildCommand(
  _node: ThreadNode,
  _def: NodeDefinition,
  _inputFiles: string[],
  _ctx: { cdpProgsDir: string; workspaceDir: string; processCount: number },
): BuiltCommand {
  // TODO: port command-id splitting, arg ordering, and parameter emission
  // (positional vs flagged; checkbutton flag-if-true; optionbutton value).
  throw new Error("buildCommand: not yet implemented — port from make_process");
}
