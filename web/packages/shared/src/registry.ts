/**
 * Node registry — ported from the Godot app's `scenes/main/process_help.json`.
 *
 * This is the static catalogue of CDP processes. It is the contract between the
 * frontend (which renders a node + parameter controls from it) and the engine
 * (which turns a node + its parameter values into a CDP command).
 *
 * See docs/web-rewrite-spec.md §5.1 and the meaning of each field as used in
 * the original `run_thread.gd` (`_get_slider_values_ordered`, `make_process`).
 */

/** Port data type. "audio" = .wav (Godot slot type 0); "pvoc" = .ana (slot type 1). */
export type PortType = "audio" | "pvoc";

/**
 * Control kinds present in the source `process_help.json`. The editor renders
 * the first three richly; `toggle` is treated like `checkbutton`, `lineedit`
 * as a text field, and `button`/`addremoveinlets` are structural.
 */
export type ParamUiType =
  | "hslider"
  | "optionbutton"
  | "checkbutton"
  | "toggle"
  | "lineedit"
  | "button"
  | "addremoveinlets";

export interface ParamDefinition {
  /** Stable id within the node, e.g. "param1". Used as the key in ParamValue maps. */
  id: string;
  paramname: string;
  paramdescription: string;
  uitype: ParamUiType;

  /** CLI flag prefix, e.g. "-c". Empty string => positional argument. */
  flag: string;

  /** Default value. */
  value: number | string | boolean;

  // hslider numeric range
  minrange?: number;
  maxrange?: number;
  step?: number;
  /** Slider uses logarithmic scaling. */
  exponential?: boolean;

  // optionbutton choices (the selectable text values)
  options?: string[];

  // --- value-scaling flags (interpreted by the engine at command-build time) ---
  /** Value is a percentage of the input file duration (seconds). */
  time?: boolean;
  /** This slider sets the node's output duration. */
  outputduration?: boolean;
  /** Value is a percentage of the FFT window size. */
  fftwindowsize?: boolean;
  /** Value is a percentage of the analysis window count. */
  fftwindowcount?: boolean;
  /** Slider is the "min" of a linked min/max pair. */
  min?: boolean;
  /** Slider is the "max" of a linked min/max pair. */
  max?: boolean;
  /** Parameter can be driven by a breakpoint/automation file (full-parity feature). */
  automatable?: boolean;
}

export interface NodeDefinition {
  /** Registry key / CDP command id, e.g. "distort_average", "pvoc_anal_1". */
  command: string;
  title: string;
  category: string;
  subcategory: string;
  shortDescription: string;
  description: string;

  /** Whether the node can be bypassed in a thread. */
  allowBypass: boolean;

  /** Input port type. Single-input for most processes. */
  inputType: PortType;
  /** Output port type; also drives the intermediate file extension (.wav/.ana). */
  outputType: PortType;

  /** Node natively accepts/handles stereo input (Godot `stereo_input`). */
  stereo: boolean;
  /** Node always produces stereo output. */
  outputIsStereo: boolean;

  /** Whether the node has 0 inputs (input/synthesis) or is the output sink. */
  kind: "input" | "output" | "process" | "synthesis" | "utility";

  parameters: ParamDefinition[];
}

/** The whole catalogue, keyed by command id. */
export type NodeRegistry = Record<string, NodeDefinition>;
