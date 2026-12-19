export const GLYPH_NAMES = [
  "browser-panel",
  "flask",
  "terminal",
  "archive",
  "flinders-street-station",
  "penang-island",
  "windows",
  "blocks",
  "brackets",
  "podcast",
  "markdown",
  "disc",
  "desktop",
  "phone",
  "note",
  "lost-page"
] as const;

export type GlyphName = (typeof GLYPH_NAMES)[number];

export const PROJECT_GLYPH_NAMES = [
  "browser-panel",
  "windows",
  "blocks",
  "brackets",
  "podcast",
  "terminal",
  "markdown",
  "disc",
  "desktop",
  "phone"
] as const;

export type ProjectGlyphName = (typeof PROJECT_GLYPH_NAMES)[number];

export const GLYPHS: Record<GlyphName, string> = {
  "browser-panel": `
    <rect class="glyph-yellow" x="2" y="3" width="20" height="18" rx="2.5"/>
    <path class="glyph-ink" d="M2 5.5A2.5 2.5 0 0 1 4.5 3h15A2.5 2.5 0 0 1 22 5.5V7H2z"/>
    <circle class="glyph-paper" cx="4.8" cy="5" r="0.7"/>
    <circle class="glyph-paper" cx="7" cy="5" r="0.7"/>
    <rect class="glyph-paper" x="4" y="9" width="9.5" height="9.5" rx="1"/>
    <rect class="glyph-orange" x="15" y="9" width="5" height="9.5" rx="1"/>
    <line class="glyph-stroke-paper" x1="16.2" y1="11.5" x2="18.8" y2="11.5"/>
    <line class="glyph-stroke-paper" x1="16.2" y1="13.8" x2="18.8" y2="13.8"/>
    <line class="glyph-stroke-paper" x1="16.2" y1="16.1" x2="18.2" y2="16.1"/>
  `,
  flask: `
    <path class="glyph-blue" d="M9 3h6v5.5l4 9a2 2 0 0 1-1.8 2.9H6.8a2 2 0 0 1-1.8-2.9l4-9z"/>
    <path class="glyph-pink" d="M7.4 14.5h9.2l1.7 3.8a1.6 1.6 0 0 1-1.5 2.3H7.2a1.6 1.6 0 0 1-1.5-2.3z"/>
    <rect class="glyph-ink" x="7.5" y="2.5" width="9" height="2" rx="1"/>
    <circle class="glyph-purple" cx="14" cy="11" r="0.9"/>
    <circle class="glyph-paper" cx="10.5" cy="16" r="1.2"/>
    <circle class="glyph-paper" cx="14" cy="18" r="0.8"/>
  `,
  terminal: `
    <rect class="glyph-teal" x="2" y="4" width="20" height="16" rx="2.5"/>
    <rect class="glyph-paper" x="4.5" y="6.5" width="15" height="11" rx="1.2"/>
    <polyline class="glyph-stroke-ink" points="7.5 10 10 12 7.5 14"/>
    <line class="glyph-stroke-ink" x1="12" y1="14" x2="15.5" y2="14"/>
  `,
  archive: `
    <rect class="glyph-purple" x="3" y="10" width="18" height="11" rx="1.5"/>
    <rect class="glyph-yellow" x="2" y="5.5" width="20" height="5" rx="1.5"/>
    <rect class="glyph-ink" x="9.5" y="7.3" width="5" height="1.4" rx="0.7"/>
    <rect class="glyph-paper" x="7" y="13" width="10" height="5.5" rx="1"/>
    <line class="glyph-stroke-ink" x1="9" y1="15" x2="15" y2="15"/>
    <line class="glyph-stroke-ink" x1="9" y1="16.8" x2="13.5" y2="16.8"/>
  `,
  "flinders-street-station": `
    <rect class="glyph-orange" x="1.2" y="12.6" width="21.6" height="8.2" rx="0.7"/>
    <rect class="glyph-yellow" x="1.2" y="12.35" width="21.6" height="0.65" rx="0.3"/>
    <rect class="glyph-yellow" x="1.55" y="13.6" width="0.8" height="6.9" rx="0.25"/>
    <rect class="glyph-yellow" x="5.4" y="10.2" width="11.6" height="10.6" rx="0.5"/>
    <path class="glyph-green" d="M6.5 12.15 C6.55 8.1 8.25 4.95 11.2 4.35 C14.15 4.95 15.85 8.1 15.9 12.15 Z"/>
    <path class="glyph-teal" d="M10.51 5.05 Q6.88 8 6.83 12.05 L7.17 12.05 Q7.22 8 10.85 5.05 Z"/>
    <path class="glyph-teal" d="M10.31 5.1 Q8.73 8.4 8.73 12.05 L9.07 12.05 Q9.07 8.4 10.65 5.1 Z"/>
    <path class="glyph-teal" d="M10.66 5.05 Q10.84 8.5 10.86 12.05 L11.2 12.05 Q11.18 8.5 11 5.05 Z"/>
    <path class="glyph-teal" d="M11.41 5.1 Q12.93 8.4 12.93 12.05 L13.27 12.05 Q13.27 8.4 11.75 5.1 Z"/>
    <path class="glyph-teal" d="M11.21 5.05 Q14.88 8 14.93 12.05 L15.27 12.05 Q15.22 8 11.55 5.05 Z"/>
    <rect class="glyph-ink" x="10.52" y="3.3" width="1.36" height="1.25" rx="0.28"/>
    <rect class="glyph-ink" x="11.11" y="1.1" width="0.18" height="2.3" rx="0.05"/>
    <path class="glyph-blue" d="M11.29 1.18 h2.15 l-0.55 0.55 0.55 0.55 h-2.15 z"/>
    <rect class="glyph-orange" x="5.1" y="12.05" width="12.2" height="0.75" rx="0.25"/>
    <rect class="glyph-ink" x="7.62" y="13.2" width="1.65" height="1.5" rx="0.25"/>
    <rect class="glyph-ink" x="10.38" y="13.2" width="1.65" height="1.5" rx="0.25"/>
    <rect class="glyph-ink" x="13.13" y="13.2" width="1.65" height="1.5" rx="0.25"/>
    <rect class="glyph-orange" x="6.95" y="14.88" width="8.5" height="0.42" rx="0.2"/>
    <path class="glyph-orange" d="M8.1 20.8 V18.15 A3.1 3.1 0 0 1 14.3 18.15 V20.8 Z"/>
    <path class="glyph-ink" d="M8.85 20.8 V18.2 A2.35 2.35 0 0 1 13.55 18.2 V20.8 Z"/>
    <path class="glyph-ink" d="M6.25 20.8 V18.8 A0.5 0.5 0 0 1 7.25 18.8 V20.8 Z"/>
    <path class="glyph-ink" d="M15.15 20.8 V18.8 A0.5 0.5 0 0 1 16.15 18.8 V20.8 Z"/>
    <rect class="glyph-yellow" x="9.35" y="17.8" width="3.7" height="0.85" rx="0.2"/>
    <rect class="glyph-ink" x="9.69" y="18.09" width="0.52" height="0.27" rx="0.1"/>
    <rect class="glyph-ink" x="10.52" y="18.09" width="0.52" height="0.27" rx="0.1"/>
    <rect class="glyph-ink" x="11.36" y="18.09" width="0.52" height="0.27" rx="0.1"/>
    <rect class="glyph-ink" x="12.19" y="18.09" width="0.52" height="0.27" rx="0.1"/>
    <path class="glyph-yellow" d="M3.23 20.2 V15.45 A1.12 1.12 0 0 1 5.47 15.45 V20.2 Z"/>
    <path class="glyph-ink" d="M3.67 19.85 V15.95 A0.68 0.68 0 0 1 5.03 15.95 V19.85 Z"/>
    <rect class="glyph-orange" x="3.67" y="17.05" width="1.36" height="0.28" rx="0.05"/>
    <path class="glyph-yellow" d="M16.83 20.2 V15.45 A1.12 1.12 0 0 1 19.07 15.45 V20.2 Z"/>
    <path class="glyph-ink" d="M17.27 19.85 V15.95 A0.68 0.68 0 0 1 18.63 15.95 V19.85 Z"/>
    <rect class="glyph-orange" x="17.27" y="17.05" width="1.36" height="0.28" rx="0.05"/>
    <path class="glyph-orange" d="M7.1 12.15 L11.2 7.95 L15.3 12.15 Z"/>
    <path class="glyph-yellow" d="M8.2 12.1 L11.2 9.0 L14.2 12.1 Z"/>
    <circle class="glyph-orange" cx="7.2" cy="11.78" r="0.5"/>
    <circle class="glyph-orange" cx="15.2" cy="11.78" r="0.5"/>
    <circle class="glyph-orange" cx="11.2" cy="11.1" r="1.4"/>
    <circle class="glyph-paper" cx="11.2" cy="11.1" r="1.14"/>
    <path class="glyph-ink" d="M11.05 10.3 h0.3 v0.65 h0.77 v0.3 h-0.77 v-0.11 h-0.3 Z"/>
    <rect class="glyph-yellow" x="2.55" y="11.85" width="3.6" height="0.95" rx="0.3"/>
    <path class="glyph-green" d="M2.45 11.95 C2.48 9.7 3.42 7.9 4.35 7.5 C5.28 7.9 6.22 9.7 6.25 11.95 Z"/>
    <path class="glyph-teal" d="M4 8.1 Q2.89 9.42 2.84 11.95 L3.1 11.95 Q3.15 9.42 4.26 8.1 Z"/>
    <path class="glyph-teal" d="M4.44 8.1 Q5.55 9.42 5.6 11.95 L5.86 11.95 Q5.81 9.42 4.7 8.1 Z"/>
    <rect class="glyph-ink" x="3.88" y="6.65" width="0.94" height="0.92" rx="0.2"/>
    <rect class="glyph-ink" x="4.26" y="5.6" width="0.18" height="1.1" rx="0.05"/>
    <rect class="glyph-yellow" x="16.15" y="11.85" width="3.6" height="0.95" rx="0.3"/>
    <path class="glyph-green" d="M16.05 11.95 C16.08 9.7 17.02 7.9 17.95 7.5 C18.88 7.9 19.82 9.7 19.85 11.95 Z"/>
    <path class="glyph-teal" d="M17.6 8.1 Q16.49 9.42 16.44 11.95 L16.7 11.95 Q16.75 9.42 17.86 8.1 Z"/>
    <path class="glyph-teal" d="M18.04 8.1 Q19.15 9.42 19.2 11.95 L19.46 11.95 Q19.41 9.42 18.3 8.1 Z"/>
    <rect class="glyph-ink" x="17.48" y="6.65" width="0.94" height="0.92" rx="0.2"/>
    <rect class="glyph-ink" x="17.86" y="5.6" width="0.18" height="1.1" rx="0.05"/>
    <rect class="glyph-yellow" x="20" y="9.55" width="3.3" height="11.25" rx="0.35"/>
    <rect class="glyph-orange" x="19.85" y="9.45" width="3.6" height="0.8" rx="0.3"/>
    <circle class="glyph-orange" cx="21.65" cy="11.9" r="1.45"/>
    <circle class="glyph-paper" cx="21.65" cy="11.9" r="1.17"/>
    <path class="glyph-ink" d="M21.51 11.24 h0.28 v0.52 h0.56 v0.28 h-0.56 v-0.1 h-0.28 Z"/>
    <rect class="glyph-orange" x="20" y="13.7" width="3.3" height="0.6" rx="0.1"/>
    <path class="glyph-ink" d="M20.87 19.3 V15.4 A0.78 0.78 0 0 1 22.43 15.4 V19.3 Z"/>
    <path class="glyph-green" d="M19.65 9.5 C19.94 7.7 20.7 6.62 21.22 6.15 C21.42 5.5 21.55 4.95 21.65 4.6 C21.75 4.95 21.88 5.5 22.08 6.15 C22.6 6.62 23.36 7.7 23.65 9.5 Z"/>
    <rect class="glyph-ink" x="21.55" y="2.55" width="0.2" height="1.7" rx="0.05"/>
    <circle class="glyph-ink" cx="21.65" cy="4.1" r="0.34"/>
  `,
  "penang-island": `
    <path class="glyph-green" d="M3.44 3.49 L4.44 5.27 L3.77 7.05 L5.66 8.83 L4.55 10.61 L5.49 18.01 L4.49 18.34 L4.55 21.12 L5.49 20.06 L8.39 20.12 L9.11 19.40 L10.61 20.73 L12 20.18 L14.28 22.40 L17.73 14 L17.78 10.94 L20.56 7.22 L17.84 5.99 L17.17 3.21 L14.17 2.99 L13.28 1.88 L11.83 1.60 L10.11 3.32 L7.61 3.82 L4.83 1.88 Z"/>
  `,
  windows: `
    <rect class="glyph-blue" x="2" y="3" width="14" height="11" rx="2"/>
    <circle class="glyph-paper" cx="4.5" cy="5.5" r="0.65"/>
    <circle class="glyph-paper" cx="6.6" cy="5.5" r="0.65"/>
    <rect class="glyph-paper" x="6.5" y="8.5" width="17.5" height="12" rx="2"/>
    <rect class="glyph-pink" x="8" y="10" width="14.5" height="9" rx="1.4"/>
    <circle class="glyph-paper" cx="10.5" cy="12.2" r="0.65"/>
    <circle class="glyph-paper" cx="12.6" cy="12.2" r="0.65"/>
    <rect class="glyph-paper" x="10" y="14.4" width="7" height="1.2" rx="0.6"/>
    <rect class="glyph-paper" x="10" y="16.4" width="4.5" height="1.2" rx="0.6"/>
  `,
  blocks: `
    <rect class="glyph-blue" x="2.5" y="4" width="8.5" height="7.5" rx="1.8"/>
    <rect class="glyph-yellow" x="13" y="4" width="8.5" height="7.5" rx="1.8"/>
    <rect class="glyph-pink" x="2.5" y="13" width="19" height="7" rx="1.8"/>
    <circle class="glyph-paper" cx="6.2" cy="16.5" r="1.4"/>
    <rect class="glyph-paper" x="9.5" y="15" width="9" height="1.4" rx="0.7"/>
    <rect class="glyph-paper" x="9.5" y="17.5" width="5.5" height="1.2" rx="0.6"/>
  `,
  brackets: `
    <rect class="glyph-purple" x="3" y="3" width="18" height="18" rx="3"/>
    <polyline class="glyph-stroke-paper" points="9.5 8.5 5.5 12 9.5 15.5"/>
    <polyline class="glyph-stroke-paper" points="14.5 8.5 18.5 12 14.5 15.5"/>
    <line class="glyph-stroke-paper" x1="13" y1="7.5" x2="11" y2="16.5"/>
  `,
  podcast: `
    <rect class="glyph-red" x="9.5" y="3" width="5" height="9.5" rx="2.5"/>
    <path class="glyph-stroke-ink" d="M7 11v1a5 5 0 0 0 10 0v-1"/>
    <line class="glyph-stroke-ink" x1="12" y1="17" x2="12" y2="20.5"/>
    <line class="glyph-stroke-ink" x1="8.5" y1="20.5" x2="15.5" y2="20.5"/>
    <path class="glyph-stroke-orange" d="M5 6.5a5 5 0 0 0 0 6"/>
    <path class="glyph-stroke-orange" d="M19 6.5a5 5 0 0 1 0 6"/>
  `,
  markdown: `
    <path class="glyph-blue" d="M4 4a2 2 0 0 1 2-2h8l6 6v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/>
    <path class="glyph-yellow" d="M14 2l6 6h-6z"/>
    <rect class="glyph-paper" x="6.5" y="9" width="10.5" height="9.5" rx="1"/>
    <line class="glyph-stroke-ink" x1="11.75" y1="11" x2="11.75" y2="16"/>
    <polyline class="glyph-stroke-ink" points="9.4 13.7 11.75 16.1 14.1 13.7"/>
  `,
  disc: `
    <circle class="glyph-purple" cx="12" cy="12" r="9.5"/>
    <circle class="glyph-paper" cx="12" cy="12" r="5.6"/>
    <circle class="glyph-purple" cx="12" cy="12" r="4"/>
    <circle class="glyph-yellow" cx="12" cy="12" r="2"/>
    <path class="glyph-stroke-orange" d="M5.2 9.2a8 8 0 0 1 5.6-5.5"/>
  `,
  desktop: `
    <rect class="glyph-green" x="2.5" y="3.5" width="19" height="13" rx="2"/>
    <rect class="glyph-paper" x="4.8" y="5.8" width="14.4" height="8.4" rx="1"/>
    <rect class="glyph-yellow" x="6.5" y="7.5" width="4.5" height="2.6" rx="0.6"/>
    <rect class="glyph-pink" x="12" y="7.5" width="5" height="2.6" rx="0.6"/>
    <rect class="glyph-teal" x="6.5" y="11" width="8" height="1.8" rx="0.6"/>
    <rect class="glyph-ink" x="10" y="16.5" width="4" height="3"/>
    <rect class="glyph-ink" x="7" y="19" width="10" height="1.8" rx="0.9"/>
  `,
  phone: `
    <rect class="glyph-orange" x="5.5" y="2" width="13" height="20" rx="3"/>
    <rect class="glyph-paper" x="7.5" y="5" width="9" height="13" rx="1.2"/>
    <line class="glyph-stroke-ink" x1="10.5" y1="3.6" x2="13.5" y2="3.6"/>
    <circle class="glyph-yellow" cx="12" cy="11.5" r="3.2"/>
    <line class="glyph-stroke-ink" x1="12" y1="9.8" x2="12" y2="12.2"/>
    <circle class="glyph-ink" cx="12" cy="13.7" r="0.55"/>
  `,
  note: `
    <rect class="glyph-teal" x="4" y="3" width="16" height="18" rx="2.5"/>
    <rect class="glyph-paper" x="6.5" y="5.5" width="11" height="13" rx="1.2"/>
    <path class="glyph-orange" d="M14.5 3h3v6l-1.5-1.3L14.5 9z"/>
    <rect class="glyph-purple" x="8.5" y="8.3" width="4" height="1.4" rx="0.7"/>
    <line class="glyph-stroke-ink" x1="8.5" y1="11.5" x2="15.5" y2="11.5"/>
    <line class="glyph-stroke-ink" x1="8.5" y1="14" x2="15.5" y2="14"/>
    <line class="glyph-stroke-ink" x1="8.5" y1="16.5" x2="12.5" y2="16.5"/>
  `,
  "lost-page": `
    <path class="glyph-blue" d="M4 3.5A1.5 1.5 0 0 1 5.5 2H14l5.5 5.5v13a1.5 1.5 0 0 1-1.5 1.5h-12A1.5 1.5 0 0 1 4 20.5z"/>
    <path class="glyph-orange" d="M14 2l5.5 5.5H14z"/>
    <rect class="glyph-paper" x="6.5" y="8" width="11" height="10.5" rx="1"/>
    <path class="glyph-stroke-ink" d="M10 11.2a2.2 2.2 0 1 1 3.6 1.7c-.8.6-1.6 1-1.6 2.1"/>
    <circle class="glyph-orange" cx="12" cy="16.7" r="0.9"/>
  `
};
