/**
 * WAV / .ana header introspection — port of `get_soundfile_properties`
 * (run_thread.gd:762) and `get_analysis_file_properties` (run_thread.gd:852).
 * Parse the RIFF chunks with a DataView/Buffer instead of Godot's FileAccess.
 */

export interface SoundfileProperties {
  /** 1 = int PCM, 3 = IEEE float. */
  format: number;
  channels: number;
  samplerate: number;
  bitdepth: number;
  /** seconds */
  duration: number;
}

export function getSoundfileProperties(_buf: Uint8Array): SoundfileProperties {
  // TODO: walk "fmt "/"data" chunks; compute duration from data size + blockAlign.
  throw new Error("getSoundfileProperties: not yet implemented");
}

export function isStereo(props: SoundfileProperties): boolean {
  return props.channels === 2;
}
