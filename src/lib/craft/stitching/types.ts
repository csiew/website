export type StitchLayerId =
  | "dimples"
  | "pucker-dark"
  | "pucker-light"
  | "shadow"
  | "holes"
  | "base"
  | "speckles"
  | "highlight";

export type StitchPaths = Record<StitchLayerId, string>;

export type StitchBorderOptions = {
  width: number;
  height: number;
  radius: number;
  inset: number;
  seed: number;
  threadWidth?: number;
  dash?: number;
  gap?: number;
};

export type StitchBorderLayer = {
  id: StitchLayerId;
  className: string;
  filter: boolean;
  transform?: string;
};
