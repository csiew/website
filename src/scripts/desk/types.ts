export type SectionKey = "home" | "posts" | "projects";
export type StickyTone = "home" | "posts" | "projects" | "tags" | "404";
export type ThemeName = "light" | "dark";

export interface PageInfo {
  path: string;
  documentTitle: string;
  description: string;
  canonicalHref: string;
  html: string;
  sheetLabel: string;
  sheetSection: SectionKey | null;
}

export interface SheetProjection {
  id: SectionKey;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  visible: boolean;
}
