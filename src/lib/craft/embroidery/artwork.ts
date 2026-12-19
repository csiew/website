import { CONTACT_ICONS, type ContactIconName } from "../../contact-icons.ts";
import { CONTACT_LINKS } from "../../contact.ts";
import { ICON_EMBROIDERY_RECIPES, labelRecipe } from "./recipes.ts";
import type { EmbroideryArtwork, EmbroiderySilhouette, EmbroideryView } from "./types.ts";

export const LABEL_LAYOUT = {
  view: { width: 42, height: 9.2, scale: 10 },
  x: 21,
  y: 7.05,
  fontSize: 7.4,
  fontFamily: "Miranda Sans",
  maskFontWeight: 800,
  maskLetterSpacing: -0.148
} as const;

export const MIRANDA_SANS_FONT_PATH = "public/fonts/miranda-sans-var.woff2";

const ICON_VIEW: EmbroideryView = { width: 24, height: 24, scale: 8 };
const LABEL_VIEW: EmbroideryView = {
  width: LABEL_LAYOUT.view.width,
  height: LABEL_LAYOUT.view.height,
  scale: LABEL_LAYOUT.view.scale
};

function iconArtwork(name: ContactIconName): EmbroideryArtwork {
  const icon = CONTACT_ICONS[name];
  const silhouette: EmbroiderySilhouette =
    icon.kind === "fill"
      ? { kind: "fill", d: icon.d }
      : icon.dot
        ? { kind: "cord", paths: icon.cord, dot: icon.dot }
        : { kind: "cord", paths: icon.cord };
  return {
    id: `icon-${name.toLowerCase()}`,
    view: { ...ICON_VIEW },
    silhouette,
    recipe: ICON_EMBROIDERY_RECIPES[name]
  };
}

function labelArtwork(text: string): EmbroideryArtwork {
  return {
    id: `label-${text.toLowerCase()}`,
    view: { ...LABEL_VIEW },
    silhouette: {
      kind: "text",
      text,
      x: LABEL_LAYOUT.x,
      y: LABEL_LAYOUT.y,
      fontSize: LABEL_LAYOUT.fontSize,
      fontFamily: LABEL_LAYOUT.fontFamily,
      fontWeight: LABEL_LAYOUT.maskFontWeight,
      letterSpacing: LABEL_LAYOUT.maskLetterSpacing
    },
    recipe: labelRecipe(text)
  };
}

export const CONTACT_ICON_ARTWORKS = Object.fromEntries(
  (Object.keys(CONTACT_ICONS) as ContactIconName[]).map((name) => [name, iconArtwork(name)])
) as Record<ContactIconName, EmbroideryArtwork>;

export const CONTACT_LABEL_ARTWORKS: Record<string, EmbroideryArtwork> = Object.fromEntries(
  CONTACT_LINKS.map((link) => [link.title, labelArtwork(link.title)])
);

export function contactIconArtwork(name: ContactIconName): EmbroideryArtwork {
  return CONTACT_ICON_ARTWORKS[name];
}

export function contactLabelArtwork(text: string): EmbroideryArtwork {
  return CONTACT_LABEL_ARTWORKS[text] ?? labelArtwork(text);
}
