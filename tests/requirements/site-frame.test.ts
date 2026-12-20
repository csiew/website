import { existsSync, readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(import.meta.dirname, "../..");
const read = (path: string) => {
  const file = resolve(root, path);
  return existsSync(file) ? readFileSync(file, "utf8") : "";
};

const PALETTE_HEX = [
  "#f2a7c3",
  "#f4d23c",
  "#3ba6dd",
  "#e0453f",
  "#6dbe4e",
  "#9c82e0",
  "#f06a2c",
  "#43c6ac"
];

const ALL_GLYPH_NAMES = [
  "browser-panel",
  "flask",
  "terminal",
  "archive",
  "flinders-street-station",
  "penang-island",
  "malaysia-flag",
  "australia-flag",
  "penang-tree",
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
];

describe("site frame requirements", () => {
  it("WEB-FRAME-001: defines the paper and ink tokens, palette, Miranda Sans faces and dark overrides", () => {
    const css = read("src/styles/main.css");
    const fontFile = resolve(root, "public/fonts/miranda-sans-var.woff2");
    const italicFontFile = resolve(root, "public/fonts/miranda-sans-var-italic.woff2");

    expect(existsSync(fontFile)).toBe(true);
    expect(existsSync(fontFile) ? statSync(fontFile).size : 0).toBeGreaterThan(0);
    expect(existsSync(italicFontFile)).toBe(true);
    expect(existsSync(italicFontFile) ? statSync(italicFontFile).size : 0).toBeGreaterThan(0);
    expect(existsSync(resolve(root, "public/fonts/MirandaSans-OFL.txt"))).toBe(true);
    expect(existsSync(resolve(root, "public/fonts/inter-tight-800.woff2"))).toBe(false);
    expect(existsSync(resolve(root, "public/fonts/InterTight-OFL.txt"))).toBe(false);

    for (const snippet of [
      "@font-face",
      'font-family: "Miranda Sans"',
      "font-weight: 400 700",
      'url("/fonts/miranda-sans-var.woff2") format("woff2")',
      'url("/fonts/miranda-sans-var-italic.woff2") format("woff2")',
      "--paper-rgb",
      "--ink-rgb",
      "--muted-rgb",
      "--rule-rgb",
      "--paper",
      "--ink",
      "--muted",
      "--rule",
      "--font-display",
      "--font-body",
      "--font-mono",
      "--display-size",
      "--content-width",
      "--gutter",
      "--tab-radius",
      "--tab-fillet",
      "--band-height",
      "--palette-pink",
      "--palette-yellow",
      "--palette-blue",
      "--palette-red",
      "--palette-green",
      "--palette-purple",
      "--palette-orange",
      "--palette-teal",
      ":root[data-theme=\"dark\"]",
      "--paper-rgb: 17, 17, 17",
      "--ink-rgb: 243, 239, 230",
      "@media (prefers-color-scheme: dark)",
      ".glyph-ink",
      ".glyph-paper",
      ".glyph-yellow",
      ".glyph-blue",
      ".glyph-orange",
      ".glyph-pink",
      ".glyph-teal",
      ".glyph-purple",
      ".glyph-green",
      ".glyph-red",
      ".glyph-stroke-ink",
      ".glyph-stroke-paper",
      ".glyph-stroke-orange",
      "--content-width: 50rem;",
      "--gutter: clamp(1rem, 4vw, 2rem);",
      "--display-size: clamp(1.4rem, 2.5vw, 2.4rem);"
    ]) {
      expect(css, snippet).toContain(snippet);
    }

    expect(css, "old --shape-* tokens are removed").not.toContain("--shape-");
    expect(css, "old mobile 2vw gutter override is removed").not.toMatch(/--gutter\s*:\s*2vw/);
    expect(css, "body stack uses Miranda Sans").toContain('--font-body: "Miranda Sans", var(--system-font);');
    expect(css, "display stack uses Miranda Sans").toContain('--font-display: "Miranda Sans", var(--system-font);');
    expect(css, "old Inter Google import is removed").not.toContain("family=Inter");
    expect(css, "old Inter Tight face is removed").not.toContain("Inter Tight");
    expect(css, "old self-hosted Inter Tight font path is removed").not.toContain("inter-tight-800.woff2");

    const fontFaces = css.match(/@font-face\s*\{[^}]*\}/gs) ?? [];
    expect(fontFaces, "normal and italic @font-face blocks").toHaveLength(2);
    expect(
      fontFaces.some((face) => face.includes("font-style: normal") && face.includes("/fonts/miranda-sans-var.woff2")),
      "normal Miranda Sans face"
    ).toBe(true);
    expect(
      fontFaces.some((face) => face.includes("font-style: italic") && face.includes("/fonts/miranda-sans-var-italic.woff2")),
      "italic Miranda Sans face"
    ).toBe(true);

    for (const oldValue of ["50, 75, 25", "209, 155, 139", "181, 167, 151"]) {
      expect(css, oldValue).not.toContain(oldValue);
    }

    const layout = read("src/layouts/BaseLayout.astro");
    for (const snippet of [
      "/fonts/miranda-sans-var.woff2",
      'as="font"',
      'type="font/woff2"'
    ]) {
      expect(layout, snippet).toContain(snippet);
    }
    expect(layout, "old Inter Tight preload is removed").not.toContain("inter-tight-800.woff2");

    const preload = layout.match(/<link\b[^>]*rel="preload"[^>]*>/s)?.[0] ?? "";
    expect(preload, "font preload").not.toBe("");
    expect(preload).toContain("/fonts/miranda-sans-var.woff2");
    expect(preload).toContain('as="font"');
    expect(preload).toContain('type="font/woff2"');
    expect(preload).toContain("crossorigin");
  });

  it("WEB-FRAME-002: defines Home, Projects, Posts and Places tabs and marks the active tab by page", () => {
    expect(existsSync(resolve(root, "src/lib/pages.ts"))).toBe(true);
    expect(existsSync(resolve(root, "src/components/MenuBar.astro"))).toBe(true);

    const pages = read("src/lib/pages.ts");
    const menuBar = read("src/components/MenuBar.astro");
    const layout = read("src/layouts/BaseLayout.astro");

    for (const snippet of [
      'key: "home"',
      'label: "Home"',
      'href: "/"',
      'key: "projects"',
      'label: "Projects"',
      'href: "/projects"',
      'key: "posts"',
      'label: "Posts"',
      'href: "/posts"',
      'key: "places"',
      'label: "Places"',
      'href: "/places"',
      "PAGE_META",
      "activeTab"
    ]) {
      expect(pages, snippet).toContain(snippet);
    }

    for (const snippet of [
      "MENU_TABS",
      'aria-label="Primary"',
      "aria-current",
      "menubar-band",
      'aria-hidden="true"'
    ]) {
      expect(menuBar, snippet).toContain(snippet);
    }

    expect(layout).toMatch(/import\s+MenuBar\s+from\s+["'][^"']*MenuBar\.astro["']/);
    expect(layout).toMatch(/<MenuBar\b[^>]*\bpage=\{page\}[^>]*\/>/s);
    expect(layout).not.toContain("showHeader");
    expect(layout).toMatch(/import\s+SiteFooter\s+from\s+["'][^"']*SiteFooter\.astro["']/);

    expect(menuBar, "MenuBar adds the sticky modifier only on /places").toMatch(
      /class:list=\{\s*\[\s*"menubar",\s*\{\s*"menubar--sticky"\s*:\s*page\s*===\s*"places"\s*\}\s*\]\s*\}/
    );
    const chrome = read("src/styles/site-chrome.css");
    const stickyBlock = chrome.match(/\.menubar--sticky\s*\{([^}]*)\}/)?.[1] ?? "";
    expect(stickyBlock, ".menubar--sticky exists").not.toBe("");
    expect(stickyBlock, "sticky menubar is pinned to the viewport top").toMatch(/position:\s*sticky/);
    expect(stickyBlock).toMatch(/top:\s*0\b/);
    expect(stickyBlock, "sticky menubar sits above sheet and map layers").toMatch(/z-index:\s*2000\b/);
    const baseMenubarBlock = chrome.match(/(?:^|\n)\.menubar\s*\{([^}]*)\}/)?.[1] ?? "";
    expect(baseMenubarBlock, "base menubar remains relative on other pages").toMatch(
      /position:\s*relative/
    );

    const pageProps: [string, string][] = [
      ["src/pages/index.astro", 'page="home"'],
      ["src/pages/projects/index.astro", 'page="projects"'],
      ["src/pages/projects/[slug].astro", 'page="projects"'],
      ["src/pages/posts/index.astro", 'page="posts"'],
      ["src/pages/posts/[slug].astro", 'page="posts"'],
      ["src/pages/places/index.astro", 'page="places"'],
      ["src/pages/tags/[tag].astro", 'page="tags"'],
      ["src/pages/404.astro", 'page="not-found"']
    ];

    for (const [file, prop] of pageProps) {
      expect(read(file), `${file} ${prop}`).toContain(prop);
    }
  });

  it("WEB-FRAME-003: renders legal text, RSS and a single theme button in the footer without contact links", () => {
    expect(existsSync(resolve(root, "src/components/SiteFooter.astro"))).toBe(true);

    const footer = read("src/components/SiteFooter.astro");
    const layout = read("src/layouts/BaseLayout.astro");
    const index = read("src/pages/index.astro");
    const menuBar = read("src/components/MenuBar.astro");

    expect(footer).not.toMatch(/CONTACT_LINKS/);
    expect(footer).not.toContain('id="contact"');
    expect(footer).not.toContain("target=\"_blank\"");

    for (const snippet of [
      "SITE.name",
      "©",
      "/rss.xml",
      "data-theme-cycle",
      "data-theme-label"
    ]) {
      expect(footer, snippet).toContain(snippet);
    }

    expect(layout).toMatch(/<SiteFooter\b[^>]*\/>/s);

    for (const [file, content] of [
      ["src/components/SiteFooter.astro", footer],
      ["src/layouts/BaseLayout.astro", layout],
      ["src/pages/index.astro", index]
    ] as const) {
      expect(content, `${file} does not contain showShuffle`).not.toContain("showShuffle");
      expect(content, `${file} does not contain data-shape-shuffle`).not.toContain("data-shape-shuffle");
      expect(content, `${file} does not contain Shuffle shapes`).not.toContain("Shuffle shapes");
      expect(content, `${file} does not contain shuffle-shapes`).not.toContain("shuffle-shapes");
    }

    expect(menuBar).not.toContain("CONTACT_LINKS");
    expect(menuBar).not.toContain(">Contact<");
  });

  it("WEB-FRAME-004: keeps the auto, light, dark order and publishes themechange events", () => {
    const footer = read("src/components/SiteFooter.astro");

    for (const snippet of [
      'const order = ["auto", "light", "dark"]',
      "window.setThemePreference",
      "themechange",
      "nextPreference",
      "Auto",
      "Light",
      "Dark"
    ]) {
      expect(footer, snippet).toContain(snippet);
    }
  });

  it("WEB-FRAME-007: removes selectable-text blocking and disables transitions for reduced motion", () => {
    const css = read("src/styles/main.css");

    expect(css).toContain(":focus-visible");
    expect(css).toContain("prefers-reduced-motion: reduce");
    expect(css).toMatch(/@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{[\s\S]*animation:\s*none\s*!important/);
    expect(css).toMatch(/@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{[\s\S]*transition:\s*none\s*!important/);
    expect(css).toMatch(/@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{[\s\S]*scroll-behavior:\s*auto\s*!important/);
    expect(css).not.toMatch(/body\s*\{[^}]*user-select:\s*none/s);
  });

  it("WEB-FRAME-008: maps page keys including Places to colours, renders the SVG felt menubar geometry and publishes --menubar-height", () => {
    const pages = read("src/lib/pages.ts");
    const chrome = read("src/styles/site-chrome.css");
    const menuBar = read("src/components/MenuBar.astro");
    const feltDefs = read("src/components/FeltDefs.astro");
    const craftMenubar = read("src/lib/craft/chrome/menubar.ts");
    const menubarScript = read("src/scripts/menubar.ts");
    const feltFile = resolve(root, "public/felt-fibres.svg");
    const felt = read("public/felt-fibres.svg");

    const pageColours: [RegExp, string][] = [
      [/home:\s*\{[^}]*#f4d23c/s, "#f4d23c"],
      [/projects:\s*\{[^}]*#f06a2c/s, "#f06a2c"],
      [/posts:\s*\{[^}]*#43c6ac/s, "#43c6ac"],
      [/places:\s*\{[^}]*#9c82e0/s, "#9c82e0"],
      [/tags:\s*\{[^}]*#6dbe4e/s, "#6dbe4e"],
      [/(?:"not-found"|'not-found'|not-found):\s*\{[^}]*#3ba6dd/s, "#3ba6dd"]
    ];

    for (const [pattern, colour] of pageColours) {
      expect(pages, colour).toContain(colour);
      expect(pages, colour).toMatch(pattern);
    }

    expect(pages).toMatch(/places:\s*\{[^}]*activeTab:\s*"places"/s);
    expect(pages).toMatch(/tags:\s*\{[^}]*activeTab:\s*null/s);
    expect(pages).toMatch(/(?:"not-found"|'not-found'):\s*\{[^}]*activeTab:\s*null/s);

    expect(pages).toContain("type PageKey");
    const unionMatch = pages.match(/type\s+PageKey\s*=\s*([^;]+);/s);
    expect(unionMatch).not.toBeNull();
    const pageKeyUnion = unionMatch?.[1] ?? "";
    for (const key of ["home", "projects", "posts", "places", "tags", "not-found"]) {
      expect(pageKeyUnion, key).toMatch(new RegExp(`["']${key}["']`));
    }

    expect(existsSync(resolve(root, "src/components/FeltDefs.astro")), "FeltDefs.astro exists").toBe(true);
    expect(
      existsSync(resolve(root, "src/lib/craft/chrome/menubar.ts")),
      "craft/chrome/menubar.ts exists"
    ).toBe(true);
    expect(existsSync(resolve(root, "src/scripts/menubar.ts")), "scripts/menubar.ts exists").toBe(true);

    for (const snippet of [
      "MENU_TABS.map",
      "data-menubar-sheet",
      "data-dye-active",
      "data-dye-inactive",
      "data-sheet-stitch-tab",
      'aria-current={meta.activeTab === tab.key ? "page" : undefined}',
      "style={`--tab-colour:${tab.colour}`}",
      "style={`--page-colour:${meta.colour}`}",
      "MENUBAR_STITCH_LAYERS",
      "MENUBAR_STITCH_WIDTH",
      "MENUBAR_STITCH_DASH",
      'preserveAspectRatio="none"',
      'aria-hidden="true"',
      'focusable="false"'
    ]) {
      expect(menuBar, snippet).toContain(snippet);
    }

    expect(menuBar, "MenuBar.astro root SVG keeps the menubar-sheet class").toMatch(
      /class\s*=\s*["'][^"']*\bmenubar-sheet\b[^"']*["']/
    );
    expect(menuBar, "MenuBar.astro imports FeltDefs").toMatch(
      /import\s+FeltDefs\s+from\s+["'][^"']*FeltDefs\.astro["']/
    );
    expect(menuBar, "MenuBar.astro renders FeltDefs").toMatch(/<FeltDefs\b/);
    expect(menuBar, "MenuBar.astro loads the menubar binder").toMatch(
      /import\s+["']\.\.\/scripts\/menubar(?:\.ts)?["']/
    );
    expect(menuBar, "MenuBar.astro has no inline script").not.toContain("is:inline");
    expect(menuBar, "pattern definitions moved to FeltDefs.astro").not.toContain("<pattern");
    expect(menuBar, "MenuBar.astro reads each stitch descriptor's activeAttribute").toMatch(
      /layer\.activeAttribute|layer\[["']activeAttribute["']\]/
    );
    expect(menuBar, "MenuBar.astro emits the active stitch attribute dynamically").toMatch(
      /\[\s*layer(?:\.activeAttribute|\[["']activeAttribute["']\])\s*\]/
    );
    expect(menuBar, "MenuBar.astro has no activeStitchData helper").not.toContain(
      "activeStitchData"
    );
    expect(menuBar, "MenuBar.astro does not hardcode active stitch attributes in a switch").not.toMatch(
      /case\s+["']data-sheet-stitch-active/
    );

    for (const activeAttribute of [
      "data-sheet-stitch-active-shadow",
      "data-sheet-stitch-active-highlight",
      "data-sheet-stitch-active"
    ]) {
      expect(craftMenubar, `craft/chrome/menubar.ts defines ${activeAttribute}`).toContain(
        activeAttribute
      );
    }

    expect(feltDefs, "FeltDefs.astro supports an optional prefix default").toMatch(
      /prefix\s*=\s*["']{2}/
    );
    for (const snippet of [
      "<pattern",
      "<linearGradient",
      'href="/felt-fibres.svg"',
      "feTurbulence",
      'baseFrequency="0.012 0.018"',
      'baseFrequency="0.9"',
      'baseFrequency="0.35"',
      'seed="5"',
      'seed="3"',
      'seed="7"'
    ]) {
      expect(feltDefs, `FeltDefs.astro contains ${snippet}`).toContain(snippet);
    }
    for (const idName of [
      "felt-fibres",
      "sheet-light",
      "sheet-grain-coarse",
      "sheet-grain-fine",
      "sheet-fuzz"
    ]) {
      expect(feltDefs, `FeltDefs.astro defines id ${idName}`).toMatch(
        new RegExp(`["']${idName}["']`)
      );
    }
    expect(feltDefs, "FeltDefs.astro does not render a clipPath").not.toMatch(/<clipPath\b/);

    for (const exportName of [
      "MENUBAR_STITCH_LAYERS",
      "MENUBAR_STITCH_WIDTH",
      "MENUBAR_STITCH_DASH",
      "MENUBAR_FLARE",
      "MENUBAR_LIFT",
      "MENUBAR_STITCH_INSET"
    ]) {
      expect(craftMenubar, `craft/chrome/menubar.ts exports ${exportName}`).toMatch(
        new RegExp(`export\\s+const\\s+${exportName}\\b`)
      );
    }
    expect(craftMenubar, "craft/chrome/menubar.ts exports buildMenubarSheetGeometry").toMatch(
      /export\s+(?:function|const)\s+buildMenubarSheetGeometry\b/
    );
    for (const typeName of ["MenubarTabInput", "MenubarSheetInput", "MenubarSheetGeometry"]) {
      expect(craftMenubar, `craft/chrome/menubar.ts exports type ${typeName}`).toMatch(
        new RegExp(`export\\s+type\\s+${typeName}\\b`)
      );
    }
    for (const domName of ["document", "window", "querySelector"]) {
      expect(craftMenubar, `craft/chrome/menubar.ts is pure (no ${domName})`).not.toMatch(
        new RegExp(`\\b${domName}\\b`)
      );
    }
    expect(craftMenubar, "craft/chrome/menubar.ts contains cusp geometry").toMatch(/cusps?/i);
    expect(craftMenubar, "craft/chrome/menubar.ts keeps cusp height").toContain("bandTop - 6");
    expect(craftMenubar, "craft/chrome/menubar.ts contains tab outline geometry").toMatch(
      /tabOutline|tab[- ]outline/i
    );

    expect(menubarScript, "scripts/menubar.ts imports buildMenubarSheetGeometry").toMatch(
      /import\s*\{[^}]*\bbuildMenubarSheetGeometry\b[^}]*\}\s*from\s*["']\.\.\/lib\/craft\/chrome\/menubar["']/s
    );
    expect(menubarScript, "scripts/menubar.ts calls buildMenubarSheetGeometry").toContain(
      "buildMenubarSheetGeometry("
    );
    for (const snippet of [
      "header.dataset.menubarReady",
      "svg.dataset.ready",
      "[data-menubar-sheet]",
      ".menubar-tab",
      ".menubar-band",
      "getBoundingClientRect",
      "getComputedStyle",
      "aria-current",
      "[data-sheet-clip]",
      "[data-dye-active]",
      "[data-dye-inactive]",
      "[data-sheet-stitch-tab]",
      "[data-sheet-stitch-active]",
      "[data-sheet-stitch-active-shadow]",
      "[data-sheet-stitch-active-highlight]"
    ]) {
      expect(menubarScript, `scripts/menubar.ts contains ${snippet}`).toContain(snippet);
    }
    expect(menubarScript, "scripts/menubar.ts listens for resize").toMatch(
      /window\.addEventListener\(\s*["']resize["']/
    );
    expect(menubarScript, "scripts/menubar.ts rebuilds when fonts are ready").toMatch(
      /document\.fonts\?\.ready/
    );
    expect(menubarScript, "scripts/menubar.ts publishes --menubar-height").toContain(
      "--menubar-height"
    );

    for (const snippet of [
      ".menubar-sheet",
      ".menubar-tab",
      ".menubar-band",
      "color: #111",
      "height: var(--band-height)",
      "gap: clamp(0.7rem, 1.2vw, 1.05rem)",
      "min-height: 2.75rem",
      "padding: 0.7rem clamp(1rem, 1.8vw, 1.5rem) 0.6rem",
      "header.menubar[data-menubar-ready] .menubar-sheet",
      "header.menubar[data-menubar-ready] .menubar-tab",
      "background: var(--tab-colour)",
      "header.menubar[data-menubar-ready] .menubar-band",
      "background: var(--page-colour)",
      "background: transparent"
    ]) {
      expect(chrome, snippet).toContain(snippet);
    }

    expect(chrome).toMatch(/border-radius:\s*var\(--tab-radius\)\s+var\(--tab-radius\)\s+0\s+0/);
    expect(chrome).not.toContain("min-height: 3rem");
    expect(chrome).not.toContain("padding-top: 0.85rem");

    expect(existsSync(feltFile), "public/felt-fibres.svg exists").toBe(true);
    expect(felt).toContain("<path");
    expect(felt).not.toContain("<line");
    expect(existsSync(feltFile) ? statSync(feltFile).size : Infinity, "felt texture size").toBeLessThan(20_000);
  });

  it("WEB-FRAME-009: defines a flat pictogram glyph library and removes geometric shape primitives", () => {
    const glyphs = read("src/lib/glyphs.ts");
    const glyphComponent = read("src/components/Glyph.astro");
    const mainCss = read("src/styles/main.css");

    expect(existsSync(resolve(root, "src/lib/glyphs.ts")), "src/lib/glyphs.ts exists").toBe(true);
    expect(existsSync(resolve(root, "src/components/Glyph.astro")), "src/components/Glyph.astro exists").toBe(true);

    expect(glyphs, "glyphs.ts exports GLYPH_NAMES").toMatch(/export\s+(?:const|let|var)\s+GLYPH_NAMES\b/);
    expect(glyphs, "glyphs.ts exports PROJECT_GLYPH_NAMES").toMatch(/export\s+(?:const|let|var)\s+PROJECT_GLYPH_NAMES\b/);
    expect(glyphs, "glyphs.ts exports GLYPHS").toMatch(/export\s+(?:const|let|var)\s+GLYPHS\b/);
    expect(glyphs, "glyphs.ts exports type GlyphName").toMatch(/export\s+type\s+GlyphName\b/);
    expect(glyphs, "glyphs.ts exports type ProjectGlyphName").toMatch(/export\s+type\s+ProjectGlyphName\b/);

    for (const name of ALL_GLYPH_NAMES) {
      expect(glyphs, `glyphs.ts contains ${name}`).toContain(name);
    }
    expect(glyphs, "glyphs.ts has no sun glyph definition").not.toMatch(/\bsun\s*:/);
    expect(glyphs, "glyphs.ts contains new flinders-street-station glyph").toContain("flinders-street-station");
    expect(glyphs, "glyphs.ts contains new penang-island glyph").toContain("penang-island");

    const glyphNamesMatch = glyphs.match(
      /export\s+const\s+GLYPH_NAMES\s*=\s*\[([\s\S]*?)\]\s*as\s+const\s*;/
    );
    expect(glyphNamesMatch, "GLYPH_NAMES array declaration").not.toBeNull();
    const parsedGlyphNames = [
      ...(glyphNamesMatch?.[1] ?? "").matchAll(/["']([^"']+)["']/g)
    ].map((match) => match[1]);
    expect(parsedGlyphNames, "GLYPH_NAMES values and order").toEqual(ALL_GLYPH_NAMES);

    const penangBody = glyphs.match(/"penang-island":\s*`([\s\S]*?)`/)?.[1] ?? "";
    expect(penangBody, "penang-island glyph body").not.toBe("");
    const penangElements = penangBody.match(
      /<(?:path|rect|circle|line|polyline|polygon|ellipse)\b/g
    ) ?? [];
    expect(penangElements.length, "penang-island has exactly one SVG element").toBe(1);
    expect(penangBody, "penang-island is green").toContain("glyph-green");
    expect(penangBody, "penang-island has no blue wave").not.toContain("glyph-blue");
    expect(penangBody, "penang-island has no extra second element").not.toMatch(
      /<(?:rect|circle|line|polyline|polygon|ellipse)\b/
    );

    for (const glyphName of ["malaysia-flag", "australia-flag", "penang-tree"]) {
      const body = glyphs.match(new RegExp(`"${glyphName}":\\s*\`([\\s\\S]*?)\``))?.[1] ?? "";
      expect(body, `${glyphName} glyph body`).not.toBe("");
      expect(body, `${glyphName} has at least one SVG element`).toMatch(
        /<(?:path|rect|circle|line|polyline|polygon|ellipse)\b/
      );
      expect(body, `${glyphName} uses palette helper classes`).toMatch(
        /\bglyph-(?:ink|paper|yellow|blue|orange|pink|teal|purple|green|red|stroke-[a-z]+)\b/
      );
    }
    const malaysiaFlagBody = glyphs.match(/"malaysia-flag":\s*`([\s\S]*?)`/)?.[1] ?? "";
    for (const helper of ["glyph-red", "glyph-paper", "glyph-blue", "glyph-yellow"]) {
      expect(malaysiaFlagBody, `malaysia-flag uses ${helper}`).toContain(helper);
    }
    const australiaFlagBody = glyphs.match(/"australia-flag":\s*`([\s\S]*?)`/)?.[1] ?? "";
    for (const helper of ["glyph-blue", "glyph-paper", "glyph-red"]) {
      expect(australiaFlagBody, `australia-flag uses ${helper}`).toContain(helper);
    }
    const penangTreeBody = glyphs.match(/"penang-tree":\s*`([\s\S]*?)`/)?.[1] ?? "";
    expect(penangTreeBody, "penang-tree is green").toContain("glyph-green");
    expect(penangTreeBody, "penang-tree uses ink or yellow detail classes").toMatch(
      /glyph-(?:ink|yellow)/
    );

    const flindersBody = glyphs.match(/"flinders-street-station":\s*`([\s\S]*?)`/)?.[1] ?? "";
    expect(flindersBody, "flinders-street-station glyph body").not.toBe("");
    for (const helper of [
      "glyph-green",
      "glyph-yellow",
      "glyph-orange",
      "glyph-ink",
      "glyph-paper",
      "glyph-blue"
    ]) {
      expect(flindersBody, `flinders-street-station uses ${helper}`).toContain(helper);
    }

    const flindersPaperCircles = [
      ...flindersBody.matchAll(/<circle class="glyph-paper"/g)
    ].map((match) => match.index ?? -1);
    expect(
      flindersPaperCircles.length,
      "flinders-street-station has central and right tower clock circles"
    ).toBeGreaterThanOrEqual(2);

    const domeIndex = flindersBody.search(/<path class="glyph-green"/);
    expect(domeIndex, "flinders-street-station has a green dome path").toBeGreaterThanOrEqual(0);
    for (const circleIndex of flindersPaperCircles) {
      expect(
        domeIndex,
        "green dome path paints before every paper clock circle"
      ).toBeLessThan(circleIndex);
    }
    expect(flindersBody, "flinders-street-station has an orange pediment path").toMatch(
      /<path class="glyph-orange"/
    );
    expect(flindersBody, "flinders-street-station has an ink arched entrance path").toMatch(
      /<path class="glyph-ink"/
    );

    expect(glyphs, "glyphs.ts uses glyph-yellow helper class").toContain("glyph-yellow");
    const helperClasses = new Set(
      glyphs.match(/\bglyph-(?:ink|paper|yellow|blue|orange|pink|teal|purple|green|red)\b/g) ?? []
    );
    expect(helperClasses.size, "glyphs.ts uses palette helper classes").toBeGreaterThanOrEqual(5);

    for (const hex of PALETTE_HEX) {
      expect(glyphs.toLowerCase(), `glyphs.ts does not hardcode ${hex}`).not.toContain(hex.toLowerCase());
    }

    expect(glyphComponent, "Glyph.astro imports from ../lib/glyphs").toContain("../lib/glyphs");
    for (const snippet of [
      "GLYPHS",
      "data-glyph={name}",
      'viewBox="0 0 24 24"',
      'aria-hidden="true"',
      'focusable="false"',
      "glyph"
    ]) {
      expect(glyphComponent, `Glyph.astro contains ${snippet}`).toContain(snippet);
    }

    expect(existsSync(resolve(root, "src/components/ShapeGlyph.astro")), "ShapeGlyph.astro is removed").toBe(false);
    expect(existsSync(resolve(root, "src/lib/shapes.ts")), "src/lib/shapes.ts is removed").toBe(false);
    expect(existsSync(resolve(root, "src/scripts/home-shapes.ts")), "src/scripts/home-shapes.ts is removed").toBe(false);

    expect(mainCss, "main.css has no --shape-* tokens").not.toContain("--shape-");
    expect(mainCss, "main.css has no shape-glyph class").not.toContain("shape-glyph");
    expect(mainCss, "main.css has no shuffle-shapes class").not.toContain("shuffle-shapes");
  });

  it("WEB-FRAME-010: constrains main, menubar and footer to a centered content column", () => {
    const mainCss = read("src/styles/main.css");
    const chrome = read("src/styles/site-chrome.css");

    expect(mainCss).toContain("--content-width: 50rem");

    const mainBlock = mainCss.match(/(?:^|\n)\s*main\s*\{([^}]*)\}/)?.[1] ?? "";
    expect(mainBlock, "main rule block exists").not.toBe("");
    expect(mainBlock, "main is capped to --content-width").toMatch(
      /width:\s*min\(100%,\s*var\(--content-width\)\)/
    );
    expect(mainBlock, "main is centered").toMatch(/margin:\s*0\s+auto/);
    expect(mainBlock, "base main stays unpositioned").not.toMatch(/\bposition\s*:/);

    const fullBleedBlock = mainCss.match(/main\.main--full-bleed\s*\{([^}]*)\}/)?.[1] ?? "";
    expect(fullBleedBlock, "main.main--full-bleed rule block exists").not.toBe("");
    expect(fullBleedBlock, "main.main--full-bleed spans full width").toMatch(/width:\s*100%/);
    expect(fullBleedBlock, "main.main--full-bleed removes padding").toMatch(/padding:\s*0(?:\s*;|\s*})/);
    expect(mainCss, "main.main--flush is kept").toMatch(/main\.main--flush\s*\{[^}]*padding:\s*0/s);

    const tabsBlock = chrome.match(/\.menubar-tabs\s*\{([^}]*)\}/)?.[1] ?? "";
    expect(tabsBlock, ".menubar-tabs rule block exists").not.toBe("");
    expect(tabsBlock, ".menubar-tabs is capped to --content-width").toMatch(
      /width:\s*min\(100%,\s*var\(--content-width\)\)/
    );
    expect(tabsBlock, ".menubar-tabs is centered").toMatch(/margin-inline:\s*auto/);
    expect(tabsBlock, ".menubar-tabs pads by --gutter on the left").toContain(
      "padding: 0.75rem calc(var(--gutter) + var(--tab-fillet)) 0 var(--gutter);"
    );

    const footerBlock = chrome.match(/\.site-footer\s*\{([^}]*)\}/)?.[1] ?? "";
    expect(footerBlock, ".site-footer rule block exists").not.toBe("");
    expect(footerBlock, ".site-footer is capped to --content-width").toMatch(
      /width:\s*min\(100%,\s*var\(--content-width\)\)/
    );
    expect(footerBlock, ".site-footer is centered").toMatch(/margin-inline:\s*auto/);
    expect(footerBlock, ".site-footer pads by --gutter").toMatch(
      /padding:\s*10px\s+var\(--gutter\)\s+14px/
    );
  });

  it("WEB-FRAME-012: links the 256px profile photo as the favicon and removes the old profile photo", () => {
    const layout = read("src/layouts/BaseLayout.astro");
    const index = read("src/pages/index.astro");
    const favicon = resolve(root, "public/profile-256.jpg");
    const profilePhoto = resolve(root, "public/profile-512.jpg");

    expect(layout, "BaseLayout links the 256px profile photo as the icon").toMatch(
      /<link\s+rel="icon"[^>]*href="\/profile-256\.jpg"[^>]*\/>/
    );
    expect(layout, "favicon link declares the 256x256 size").toMatch(
      /<link\s+rel="icon"[^>]*sizes="256x256"[^>]*\/>/
    );
    expect(layout, "favicon link uses image/jpeg").toMatch(
      /<link\s+rel="icon"[^>]*type="image\/jpeg"[^>]*\/>/
    );
    expect(layout, "old profile.jpg favicon link is replaced").not.toContain('href="/profile.jpg"');
    expect(index, "structured data uses the 512px profile photo").toContain(
      'absoluteUrl("/profile-512.jpg")'
    );
    expect(index, "homepage social image uses the 512px profile photo").toContain(
      'image="/profile-512.jpg"'
    );
    expect(index, "old profile.jpg metadata reference is removed").not.toContain("/profile.jpg");
    expect(existsSync(favicon), "public/profile-256.jpg exists").toBe(true);
    expect(existsSync(favicon) ? statSync(favicon).size : 0).toBeGreaterThan(0);
    expect(existsSync(profilePhoto), "public/profile-512.jpg exists").toBe(true);
    expect(existsSync(profilePhoto) ? statSync(profilePhoto).size : 0).toBeGreaterThan(0);
    expect(existsSync(resolve(root, "public/profile.jpg")), "old public/profile.jpg is removed").toBe(false);
  });

  it("WEB-FRAME-013: renders the wide taped profile card on every page except Places and the home-only flow card on narrow views", () => {
    const profileCard = read("src/components/ProfileCard.astro");
    const layout = read("src/layouts/BaseLayout.astro");
    const chrome = read("src/styles/site-chrome.css");
    const homeCss = read("src/styles/home.css");

    expect(existsSync(resolve(root, "src/components/ProfileCard.astro")), "ProfileCard.astro exists").toBe(true);
    expect(profileCard, "profile card uses the 512px photo").toContain('src="/profile-512.jpg"');
    expect(profileCard, "profile card sets intrinsic width").toContain('width="512"');
    expect(profileCard, "profile card sets intrinsic height").toContain('height="512"');
    expect(profileCard, "profile card has accessible alt text").toContain('alt="Clarence Siew"');
    expect(profileCard, "profile photo is not draggable").toContain('draggable="false"');
    expect(profileCard, "profile card renders decorative tape").toMatch(
      /class="profile-tape"[^>]*aria-hidden="true"|aria-hidden="true"[^>]*class="profile-tape"/
    );
    expect(profileCard, "profile card supports the home-only flow variant").toMatch(
      /showInFlow\s*\?\s*boolean|showInFlow\s*\?:\s*boolean/
    );
    expect(profileCard, "flow variant is applied as a class").toContain("profile-card--flow");

    expect(layout, "BaseLayout imports ProfileCard").toMatch(
      /import\s+ProfileCard\s+from\s+["']\.\.\/components\/ProfileCard\.astro["']/
    );
    expect(layout, "BaseLayout skips ProfileCard on Places").toMatch(
      /\{page !== "places" &&\s+<ProfileCard\s+showInFlow=\{page === "home"\}\s*\/>\}/
    );
    expect(layout, "ProfileCard sits between the menubar and main on all other pages").toMatch(
      /<MenuBar\b[^>]*\/>\s*\{page !== "places" &&\s+<ProfileCard\s+showInFlow=\{page === "home"\}\s*\/>\}\s*<main\b/s
    );

    expect(chrome, "profile card is hidden in narrow flow unless marked as home").toMatch(
      /\.profile-card\s*\{[^}]*display:\s*none/s
    );
    expect(chrome, "home flow card is displayed in the narrow gap").toMatch(
      /\.profile-card--flow\s*\{[^}]*display:\s*block/s
    );
    expect(chrome, "profile card has a taped paper card surface").toMatch(
      /\.profile-card\s*\{[^}]*position:\s*relative/s
    );
    expect(chrome, "mobile profile card clears the navbar drop shadow").toMatch(
      /\.profile-card\s*\{[^}]*margin:\s*2\.5rem\s+auto\s+1rem/s
    );
    expect(chrome, "mobile profile card is prominently sized").toMatch(
      /\.profile-card\s*\{[^}]*width:\s*clamp\(9\.5rem,\s*48vw,\s*12rem\)/s
    );
    expect(chrome, "profile card cannot be selected or dragged").toMatch(
      /\.profile-card\s*\{[^}]*user-select:\s*none[^}]*-webkit-user-drag:\s*none/s
    );
    expect(chrome, "profile photo cannot be selected or dragged").toMatch(
      /\.profile-photo\s*\{[^}]*user-select:\s*none[^}]*-webkit-user-drag:\s*none[^}]*pointer-events:\s*none/s
    );
    expect(chrome, "profile tape overlays the top edge").toMatch(
      /\.profile-tape\s*\{[^}]*position:\s*absolute[^}]*top:\s*-/s
    );
    expect(chrome, "profile tape is translucent").toMatch(/\.profile-tape\s*\{[^}]*rgba\(/s);
    expect(chrome, "wide layout shows the card on every page").toMatch(
      /@media\s*\(min-width:\s*64rem\)\s*\{\s*\.profile-card\s*\{[^}]*display:\s*block[^}]*position:\s*absolute/s
    );
    expect(chrome, "wide layout places the card left of the content boundary").toMatch(
      /@media\s*\(min-width:\s*64rem\)\s*\{\s*\.profile-card\s*\{[^}]*right:\s*calc\(50%\s*\+\s*var\(--content-width\)\s*\/\s*2\s*\+\s*0\.75rem\)/s
    );
    expect(chrome, "wide layout places the card taped near the top of the navbar").toMatch(
      /@media\s*\(min-width:\s*64rem\)\s*\{\s*\.profile-card\s*\{[^}]*top:\s*0\.85rem/s
    );
    expect(homeCss, "home.css no longer owns the profile card styles").not.toContain("profile-card");
    expect(read("src/styles/main.css"), "main stays unpositioned so the menubar shadow is not clipped").not.toMatch(
      /(?:^|\n)main\s*\{[^}]*position:\s*relative/s
    );
  });
});
