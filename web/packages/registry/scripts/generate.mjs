#!/usr/bin/env node
/**
 * Convert the Godot app's `scenes/main/process_help.json` into the typed
 * NodeRegistry (@soundthread/shared). One-time/repeatable migration tool.
 *
 * Usage:
 *   node scripts/generate.mjs <path/to/process_help.json> <out/registry.json>
 *
 * Field mapping is derived from how `graph_edit._make_node` (graph_edit.gd:47+)
 * builds nodes from the JSON.
 */
import fs from "node:fs";
import path from "node:path";

const [, , srcArg, outArg] = process.argv;
const srcPath = path.resolve(srcArg ?? "../../../scenes/main/process_help.json");
const outPath = path.resolve(outArg ?? "data/registry.json");

const src = JSON.parse(fs.readFileSync(srcPath, "utf8"));

/** Godot slot type 0 => audio (.wav), 1 => pvoc (.ana). */
const portType = (i) => (Number(i) === 1 ? "pvoc" : "audio");
const parseArr = (s) => {
  try {
    const v = JSON.parse(s);
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
};

const out = {};
for (const [command, info] of Object.entries(src)) {
  const inputs = parseArr(info.inputtype ?? "[]");
  const outputs = parseArr(info.outputtype ?? "[]");
  const category = info.category ?? "";

  let kind;
  if (category === "utility") {
    kind =
      command === "inputfile"
        ? "input"
        : command === "outputfile"
          ? "output"
          : "utility";
  } else if (inputs.length === 0) {
    kind = "synthesis";
  } else {
    kind = "process";
  }

  const parameters = [];
  for (const [id, p] of Object.entries(info.parameters ?? {})) {
    const uitype = p.uitype ?? "";
    const param = {
      id,
      paramname: p.paramname ?? "",
      paramdescription: p.paramdescription ?? "",
      uitype,
      flag: p.flag ?? "",
      value: p.value,
      time: !!p.time,
      outputduration: !!p.outputduration,
      fftwindowsize: !!p.fftwindowsize,
      fftwindowcount: !!p.fftwindowcount,
      min: !!p.min,
      max: !!p.max,
      automatable: !!p.automatable,
    };

    if (uitype === "optionbutton") {
      const options = parseArr(p.step ?? "[]").map(String);
      param.options = options;
      const idx = Number(p.value) || 0;
      param.value = options[idx] ?? options[0] ?? "";
    } else if (uitype === "hslider") {
      param.minrange = Number(p.minrange) || 0;
      param.maxrange = Number(p.maxrange) || 0;
      param.step = Number(p.step) || 0.01;
      param.exponential = !!p.exponential;
    } else if (uitype === "addremoveinlets") {
      param.minrange = Number(p.minrange) || 0;
      param.maxrange = Number(p.maxrange) || 0;
      param.value = Number(p.value) || 1;
    } else if (uitype === "toggle" || uitype === "checkbutton") {
      param.value = String(p.value).toLowerCase() === "true";
    }
    // lineedit / button: keep value as-is

    parameters.push(param);
  }

  out[command] = {
    command,
    title: info.title ?? command,
    category,
    subcategory: info.subcategory ?? "",
    shortDescription: info.short_description ?? "",
    description: info.description ?? "",
    allowBypass: !!info.allowbypass,
    inputType: portType(inputs[0] ?? 0),
    outputType: portType(outputs[0] ?? 0),
    stereo: !!info.stereo,
    outputIsStereo: !!info.outputisstereo,
    kind,
    parameters,
  };
}

fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(out, null, 2) + "\n");
console.log(
  `Wrote ${Object.keys(out).length} nodes -> ${path.relative(process.cwd(), outPath)}`,
);
