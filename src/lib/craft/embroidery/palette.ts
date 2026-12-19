export const THREAD_SHEEN_TONES = [
  "#b69f78",
  "#c7b28b",
  "#d8c4a1",
  "#e9dcc0",
  "#f6ebd6",
  "#fff9ed"
] as const;

export const THREAD = THREAD_SHEEN_TONES[3];
export const THREAD_UNDERLAY = "#b39d77";
export const THREAD_SHADOW = "#5b4527";
export const THREAD_HIGHLIGHT = "#fff7e4";
export const EMBROIDERY_CAST_SHADOW = "#241608";

export function embroideryIds(prefix: string) {
  return {
    blur: `embroidery-blur-${prefix}`
  };
}
