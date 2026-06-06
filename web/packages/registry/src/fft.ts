/**
 * FFT option lists, in the order the Godot OptionButtons present them
 * (scenes/main/control.tscn: FFTSize / FFTOverlap). Legacy `.thd` files store
 * the SELECTED INDEX into these lists, not the value.
 */
export const FFT_SIZE_OPTIONS = [
  2, 4, 8, 16, 32, 64, 128, 256, 512, 1024, 2048, 4096, 8192, 16380,
] as const;

export const FFT_OVERLAP_OPTIONS = [1, 2, 3, 4] as const;

export function fftSizeFromIndex(index: number): number {
  return FFT_SIZE_OPTIONS[index] ?? 1024;
}

export function fftOverlapFromIndex(index: number): number {
  return FFT_OVERLAP_OPTIONS[index] ?? 3;
}
