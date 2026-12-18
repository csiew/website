export const THREAD = "#e9dcc0";
export const ROW = 0.88;
export const JOINTS = [0.35, 2.9, 1.5, 4.1] as const;

export function embroiderySeed(value: string): number {
  return ([...value].reduce((sum, char) => sum + char.charCodeAt(0), 0) % 29) + 1;
}

export function embroideryShift(value: string): number {
  return ([...value].reduce((sum, char) => sum + char.charCodeAt(0), 0) % 13) - 6;
}

export function embroideryIds(prefix: string) {
  return {
    strand: `embroidery-strand-${prefix}`,
    satin: `embroidery-satin-${prefix}`,
    form: `embroidery-form-${prefix}`,
    edge: `embroidery-edge-${prefix}`,
    wobble: `embroidery-wobble-${prefix}`,
    blur: `embroidery-blur-${prefix}`,
    clip: `embroidery-clip-${prefix}`
  };
}
