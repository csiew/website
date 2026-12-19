import { existsSync, readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { ICON_STITCHES, LABEL_STITCHES } from "../../src/lib/embroidery-stitches";

const root = resolve(import.meta.dirname, "../..");
const read = (path: string) => {
  const file = resolve(root, path);
  return existsSync(file) ? readFileSync(file, "utf8") : "";
};
const exists = (path: string) => existsSync(resolve(root, path));

const STANZA_COPY = [
  "I'm Clarence Siew, a software engineer in Melbourne. I build web apps, services, and browser extensions. I also occasionally experiment with mobile and desktop apps and Linux distributions.",
  "I started coding at ten with Windows batch scripts. These days I spend my time exploring frontend architecture, making small technical obsessions useful, and learning through side projects.",
  "I grew up in sunny Penang, Malaysia, and now call Melbourne home. This site is where I collect what I've built and what I've learned along the way."
];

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

const HOME_KEY_TARGETS = [
  "Melbourne",
  "browser extensions",
  "experiment",
  "coding",
  "Penang",
  "collect"
];

function decodeEntities(text: string): string {
  return text
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&");
}

function articleMarkup(astro: string): string {
  const withoutScripts = astro
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<script\b[\s\S]*?<\/script>/gi, "");
  return withoutScripts.match(/<article\b[\s\S]*?<\/article>/i)?.[0] ?? "";
}

function visibleText(markup: string): string {
  return decodeEntities(markup.replace(/<[^>]*>/g, ""))
    .replace(/\s+/g, " ")
    .trim();
}

describe("home page requirements", () => {
  it("WEB-HOME-001: renders three prose stanzas with the approved copy and one visually hidden heading", () => {
    const home = read("src/components/Home.astro");
    const index = read("src/pages/index.astro");

    expect(home, "src/components/Home.astro exists").not.toBe("");
    expect(index, "src/pages/index.astro exists").not.toBe("");

    // index.astro wires Home into BaseLayout with the expected props.
    expect(index, "index imports Home from ../components/Home.astro").toMatch(
      /import\s+Home\s+from\s+["']\.\.\/components\/Home\.astro["']/
    );
    expect(index, "index renders <Home />").toMatch(/<Home\b[^>]*\/?>/);
    expect(index, 'index passes page="home"').toMatch(/\bpage\s*=\s*["']home["']/);
    expect(index, "index passes flushMain").toMatch(/\bflushMain\b/);
    expect(index, "index does not pass showShuffle").not.toMatch(/\bshowShuffle\b/);
    expect(index, "index does not reference AboutContent").not.toContain("AboutContent");
    expect(index, "index does not reference Outline").not.toContain("Outline");

    const article = articleMarkup(home);
    expect(article, "Home.astro contains an <article>").not.toBe("");

    const text = visibleText(article);
    let cursor = -1;
    for (const copy of STANZA_COPY) {
      const found = text.indexOf(copy);
      expect(found, `article contains approved copy in order: ${copy}`).toBeGreaterThan(cursor);
      cursor = found;
    }

    const stanzaMatches = home.replace(/<!--[\s\S]*?-->/g, "").match(/class\s*=\s*["'][^"']*\bhome-stanza\b[^"']*["']/g) ?? [];
    expect(stanzaMatches.length, "Home.astro has exactly 3 .home-stanza sections").toBe(3);

    const headings = article.match(/<h1\b[^>]*>/gi) ?? [];
    expect(headings.length, "article has exactly one <h1>").toBe(1);
    expect(headings[0], "h1 has class sr-only").toMatch(/\bclass\s*=\s*["'][^"']*\bsr-only\b[^"']*["']/);
    expect(article, "article contains the contact card section").toMatch(/\bid=["']contact["']/);

    expect(home, "Home.astro loads the bundled contact-card script").toMatch(
      /<script>\s*import\s+["']\.\.\/scripts\/home-contact["'];?\s*<\/script>/
    );
    expect(home, "Home.astro has no inline script blocks").not.toMatch(/<script\s+is:inline/);
    expect(home, "Home.astro has no data-shapes attribute").not.toContain("data-shapes");
  });

  it("WEB-HOME-002: places six word-adjacent glyphs in order and defines the shared glyph library", () => {
    const home = read("src/components/Home.astro");

    const glyphTags = home.match(/<Glyph\b[^>]*>/g) ?? [];
    expect(glyphTags.length, "Home.astro has exactly six <Glyph> occurrences").toBe(6);

    const glyphNames = [...home.matchAll(/<Glyph\s+name="([^"]+)"/g)].map((match) => match[1]);
    expect(glyphNames, "homepage glyph names in order").toEqual([
      "flinders-street-station",
      "browser-panel",
      "flask",
      "terminal",
      "penang-island",
      "archive"
    ]);

    for (const tag of glyphTags) {
      expect(tag, "home glyph has class home-glyph").toContain('class="home-glyph"');
    }

    expect((home.match(/class="home-key"/g) ?? []).length, "home-key count").toBe(6);
    expect((home.match(/class="home-key-start"/g) ?? []).length, "home-key-start count").toBe(0);

    const keyBlocks = home.match(/<span\b[^>]*class="home-key"[^>]*>[\s\S]*?<\/span>/g) ?? [];
    expect(keyBlocks.length, "six .home-key spans").toBe(6);
    keyBlocks.forEach((block, index) => {
      const inner = block
        .replace(/^<span\b[^>]*>/, "")
        .replace(/<\/span>$/, "")
        .trim();
      expect(inner, `key block ${index} begins with a Glyph`).toMatch(/^<Glyph\b/);
      expect(visibleText(block), `key block ${index} visible target text`).toBe(HOME_KEY_TARGETS[index]);
    });

    expect(home, "Home.astro has no sun glyph").not.toContain('name="sun"');

    const glyphs = read("src/lib/glyphs.ts");
    expect(glyphs, "src/lib/glyphs.ts exists").not.toBe("");
    expect(glyphs, "glyphs.ts exports GLYPH_NAMES").toMatch(/export\s+(?:const|let|var)\s+GLYPH_NAMES\b/);
    expect(glyphs, "glyphs.ts exports PROJECT_GLYPH_NAMES").toMatch(/export\s+(?:const|let|var)\s+PROJECT_GLYPH_NAMES\b/);
    expect(glyphs, "glyphs.ts exports GLYPHS").toMatch(/export\s+(?:const|let|var)\s+GLYPHS\b/);
    expect(glyphs, "glyphs.ts exports type GlyphName").toMatch(/export\s+type\s+GlyphName\b/);
    expect(glyphs, "glyphs.ts exports type ProjectGlyphName").toMatch(/export\s+type\s+ProjectGlyphName\b/);

    for (const name of ALL_GLYPH_NAMES) {
      expect(glyphs, `glyphs.ts contains ${name}`).toContain(name);
    }
    expect(glyphs, "glyphs.ts contains new flinders-street-station glyph").toContain("flinders-street-station");
    expect(glyphs, "glyphs.ts contains new penang-island glyph").toContain("penang-island");
    expect(glyphs, "glyphs.ts has no sun glyph definition").not.toMatch(/\bsun\s*:/);

    const homeCss = read("src/styles/home.css");
    expect(homeCss, "home.css keeps .home-key nowrap").toMatch(/\.home-key\s*\{[^}]*white-space:\s*nowrap/s);
    expect(homeCss, "home.css has no .home-key-start").not.toContain(".home-key-start");
    expect(homeCss, "home.css sizes .home-glyph in em").toMatch(/\.home-glyph\s*\{[^}]*0\.8em/s);
    expect(homeCss, "home.css has no 14.2vw poster sizing").not.toContain("14.2vw");
    expect(read("src/styles/main.css"), "main.css defines clamp-based --display-size").toContain(
      "--display-size: clamp(1.4rem, 2.5vw, 2.4rem);"
    );

    expect(glyphs, "glyphs.ts uses glyph-yellow helper class").toContain("glyph-yellow");
    const helperClasses = new Set(glyphs.match(/\bglyph-(?:ink|paper|yellow|blue|orange|pink|teal|purple|green|red)\b/g) ?? []);
    expect(helperClasses.size, "glyphs.ts uses several palette helper classes").toBeGreaterThanOrEqual(5);

    for (const hex of PALETTE_HEX) {
      expect(glyphs.toLowerCase(), `glyphs.ts does not hardcode ${hex}`).not.toContain(hex.toLowerCase());
    }

    const glyphComponent = read("src/components/Glyph.astro");
    expect(glyphComponent, "src/components/Glyph.astro exists").not.toBe("");
    expect(glyphComponent, "Glyph.astro imports from ../lib/glyphs").toContain("../lib/glyphs");
    expect(glyphComponent, "Glyph.astro uses GLYPHS").toContain("GLYPHS");
    expect(glyphComponent, "Glyph.astro declares GlyphName").toContain("GlyphName");
    for (const snippet of [
      "data-glyph={name}",
      'viewBox="0 0 24 24"',
      'aria-hidden="true"',
      'focusable="false"',
      "glyph",
      "set:html={GLYPHS[name]}"
    ]) {
      expect(glyphComponent, `Glyph.astro contains ${snippet}`).toContain(snippet);
    }

    expect(exists("src/components/ShapeGlyph.astro"), "ShapeGlyph.astro is removed").toBe(false);
    expect(exists("src/lib/shapes.ts"), "src/lib/shapes.ts is removed").toBe(false);
    expect(exists("src/scripts/home-shapes.ts"), "src/scripts/home-shapes.ts is removed").toBe(false);
  });

  it("WEB-HOME-003: renders the homepage statically without shuffle", () => {
    const home = read("src/components/Home.astro");
    const footer = read("src/components/SiteFooter.astro");
    const layout = read("src/layouts/BaseLayout.astro");
    const index = read("src/pages/index.astro");
    const contactScript = read("src/scripts/home-contact.ts");

    expect(home).toContain("import \"../scripts/home-contact\";");
    expect(home).not.toMatch(/<script\s+is:inline/);
    expect(home).not.toContain("home-shapes");
    expect(home).not.toContain("data-shapes");
    expect(home).not.toContain("data-shape-shuffle");
    expect(contactScript, "contact-card script exists").not.toBe("");
    expect(contactScript, "contact-card script draws stitch paths").toContain("data-stitch");
    expect(contactScript, "contact-card script no longer draws cord wraps").not.toContain("data-cord-wrap");
    expect(contactScript, "contact-card script is decorative only").not.toMatch(
      /shuffle|localStorage|sessionStorage|home-shapes/i
    );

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
  });

  it("WEB-HOME-005: renders the hybrid leather contact card with digitally embroidered external links", () => {
    const home = read("src/components/Home.astro");
    const homeCss = read("src/styles/home.css");
    const icons = read("src/lib/contact-icons.ts");
    const icon = read("src/components/ContactIcon.astro");
    const label = read("src/components/StitchedLabel.astro");
    const embroidery = read("src/lib/embroidery.ts");
    const embroideryDefs = read("src/components/EmbroideryDefs.astro");
    const leather = read("src/lib/leather.ts");
    const leatherGenerator = read("scripts/generate-leather-textures.mjs");
    const embroideryGenerator = read("scripts/generate-embroidery.mjs");
    const contactNames = ["LinkedIn", "GitHub", "Mastodon", "Bluesky", "Threads", "Instagram"];
    const threadPalette = ["#b69f78", "#c7b28b", "#d8c4a1", "#e9dcc0", "#f6ebd6", "#fff9ed"];

    expect(home).toMatch(/import\s*\{\s*CONTACT_LINKS\s*\}\s*from\s*["']\.\.\/lib\/contact["']/);
    expect(home).toContain("import ContactIcon from \"./ContactIcon.astro\"");
    expect(home).toContain("import StitchedLabel from \"./StitchedLabel.astro\"");
    expect(home).toContain("import StitchBorder from \"./StitchBorder.astro\"");
    expect(home).toContain("import { leatherVars } from \"../lib/leather\"");

    for (const snippet of [
      'id="contact"',
      'class="home-contact-card"',
      "<h2 id=\"home-contact-title\" class=\"home-contact-card-title\">Contact</h2>",
      "CONTACT_LINKS.map",
      'target="_blank"',
      'rel="noreferrer"',
      "aria-label={`${link.title} (external link)`}",
      "<StitchBorder inset={8} seed={1} />",
      "<StitchBorder inset={8} seed={seed} />",
      "<ContactIcon name={link.title} class=\"home-contact-icon\" />",
      "<StitchedLabel text={link.title} />",
      "leatherVars(seed)"
    ]) {
      expect(home, `Home.astro contains ${snippet}`).toContain(snippet);
    }

    for (const name of contactNames) {
      expect(icons, `contact-icons.ts defines ${name}`).toContain(`${name}:`);
    }
    expect(icons.match(/kind:\s*"cord",\s*cord:/g)?.length, "one cord icon").toBe(1);
    expect(icons).not.toContain("colour:");

    expect(embroidery, "shared thread base colour").toContain('THREAD = "#e9dcc0"');
    expect(embroidery, "shared thread underlay colour").toContain('THREAD_UNDERLAY = "#b39d77"');
    expect(embroidery, "shared thread shadow colour").toContain('THREAD_SHADOW = "#5b4527"');
    expect(embroidery, "shared thread highlight colour").toContain('THREAD_HIGHLIGHT = "#fff7e4"');
    expect(embroideryDefs, "shared embroidery blur definition").toContain("embroideryIds");
    expect(embroideryDefs, "no pattern fill definitions remain").not.toContain("<pattern");
    expect(icon, "icons load generated stitch digitisation").toContain("ICON_STITCHES");
    expect(icon, "icons render per-element stitch groups").toContain("data.tones.map");
    expect(icon, "icons draw underlay silhouette").toContain("THREAD_UNDERLAY");
    expect(icon, "icons draw strand shadow").toContain("THREAD_SHADOW");
    expect(icon, "icons draw strand highlight").toContain("THREAD_HIGHLIGHT");
    expect(icon, "icons use shared embroidery filter definitions").toContain("EmbroideryDefs");
    expect(icon, "icons do not use pattern fills").not.toContain("<pattern");
    expect(icon, "icons do not clip to vector masks").not.toContain("clipPath");
    expect(label, "labels load generated stitch digitisation").toContain("LABEL_STITCHES");
    expect(label, "labels render per-element stitch groups").toContain("data.tones.map");
    expect(label, "labels draw thread underlay").toContain("THREAD_UNDERLAY");
    expect(label, "labels draw strand shadow").toContain("THREAD_SHADOW");
    expect(label, "labels draw strand highlight").toContain("THREAD_HIGHLIGHT");
    expect(label, "labels use shared embroidery filter definitions").toContain("EmbroideryDefs");
    expect(label, "labels do not use pattern fills").not.toContain("<pattern");
    expect(label, "labels do not clip to vector masks").not.toContain("clipPath");
    expect(label, "label text is decorative").toContain('aria-hidden="true"');
    expect(label, "label text has focusable false").toContain('focusable="false"');
    expect(label, "labels expose their text as data").toContain("data-contact-label={text}");

    expect(embroideryGenerator, "embroidery generator defines satin columns").toContain('style: "satin"');
    expect(embroideryGenerator, "embroidery generator defines tatami fills").toContain('style: "tatami"');
    expect(embroideryGenerator, "embroidery generator follows contour normals").toContain('field: "normal"');
    expect(embroideryGenerator, "embroidery generator uses a wave fill field").toContain('field: "wave"');
    expect(embroideryGenerator, "embroidery generator uses a concentric fill field").toContain('field: "concentric"');
    expect(embroideryGenerator, "embroidery generator uses a radial wing field").toContain('field: "radial"');
    expect(embroideryGenerator, "embroidery generator emits sheen tones").toContain("const TONES = [");
    expect(embroideryGenerator, "embroidery glyph masks use Miranda Sans").toContain("public/fonts/miranda-sans-var.woff2");
    expect(embroideryGenerator, "old Inter Tight mask font is removed").not.toContain("inter-tight-800.woff2");

    const usedTones = new Set<string>();
    for (const name of contactNames) {
      const iconStitches = ICON_STITCHES[name];
      expect(iconStitches, `${name} icon stitches exist`).toBeDefined();
      expect(iconStitches.width, `${name} icon thread width`).toBeGreaterThan(0.5);
      expect(iconStitches.tones.length, `${name} icon sheen tones`).toBeGreaterThanOrEqual(2);
      let iconStitchCount = 0;
      for (const tone of iconStitches.tones) {
        expect(threadPalette, `${name} icon tone comes from shared palette`).toContain(tone.color);
        usedTones.add(tone.color);
        expect(tone.d, `${name} icon stitch path data`).toMatch(/^M/);
        iconStitchCount += tone.d.match(/M/g)?.length ?? 0;
      }
      expect(iconStitchCount, `${name} individual icon stitches`).toBeGreaterThan(80);

      const labelStitches = LABEL_STITCHES[name];
      expect(labelStitches, `${name} label stitches exist`).toBeDefined();
      expect(labelStitches.width, `${name} label thread width`).toBeGreaterThan(0.3);
      expect(labelStitches.tones.length, `${name} label sheen tones`).toBeGreaterThanOrEqual(2);
      let labelStitchCount = 0;
      for (const tone of labelStitches.tones) {
        expect(threadPalette, `${name} label tone comes from shared palette`).toContain(tone.color);
        usedTones.add(tone.color);
        expect(tone.d, `${name} label stitch path data`).toMatch(/^M/);
        labelStitchCount += tone.d.match(/M/g)?.length ?? 0;
      }
      expect(labelStitchCount, `${name} individual label stitches`).toBeGreaterThan(80);
    }
    expect(usedTones.size, "sheen palette is used across the card").toBeGreaterThanOrEqual(4);

    expect(leather, "card helper emits raster card texture").toContain('--leather-texture:url("/leather-card.webp")');
    expect(leather, "tile helper emits seeded raster tile texture").toContain('`--leather-texture:url("/leather-tile-${seed}.webp")`');
    expect(leather, "tile helper varies hand-cut corners").toContain("--tile-radius:");
    expect(leather, "tile helper varies tilt angles").toContain("--tile-tilt:");
    expect(leather, "inline SVG leather recipes are removed").not.toMatch(/mottleSvg|creasesSvg|sheenSvg/);
    expect(leatherGenerator, "leather generator writes card texture").toContain("leather-card.webp");
    expect(leatherGenerator, "leather generator writes seeded tile textures").toContain("leather-tile-${seed}.webp");
    expect(leatherGenerator, "leather generator uses cellular grain").toContain("worley");
    expect(leatherGenerator, "leather generator stamps creases").toContain("stampCrease");

    expect(exists("public/leather-card.webp"), "public/leather-card.webp exists").toBe(true);
    let textureBytes = exists("public/leather-card.webp") ? statSync(resolve(root, "public/leather-card.webp")).size : Infinity;
    expect(textureBytes, "card leather texture budget").toBeLessThan(180_000);
    for (let seed = 2; seed <= 7; seed++) {
      const file = `public/leather-tile-${seed}.webp`;
      expect(exists(file), `${file} exists`).toBe(true);
      const size = exists(file) ? statSync(resolve(root, file)).size : Infinity;
      expect(size, `${file} budget`).toBeLessThan(35_000);
      textureBytes += size;
    }
    expect(textureBytes, "total contact leather texture budget").toBeLessThan(340_000);
    expect(exists("public/leather-pore.webp"), "old shared pore texture removed").toBe(false);
    for (let pore = 1; pore <= 7; pore++) {
      expect(exists(`public/leather-pore-${pore}.png`), `old pore ${pore} PNG removed`).toBe(false);
    }

    expect(homeCss).toMatch(/\.home-contact-card\s*\{[^}]*background-image:\s*var\(--leather-texture\)/s);
    expect(homeCss).toMatch(/\.home-contact-card\s*\{[^}]*background-size:\s*cover/s);
    expect(homeCss).toMatch(/\.home-contact-card::before\s*\{[^}]*radial-gradient/s);
    expect(homeCss).toMatch(/\.home-contact-links a\s*\{[^}]*background-image:\s*var\(--leather-texture,\s*none\)/s);
    expect(homeCss).toMatch(/\.home-contact-links a\s*\{[^}]*border-radius:\s*var\(--tile-radius/s);
    expect(homeCss).toMatch(/\.home-contact-links a\s*\{[^}]*transform:\s*rotate\(var\(--tile-tilt/s);
    expect(homeCss).toMatch(/\.home-contact-links a::before\s*\{[^}]*radial-gradient/s);
    expect(homeCss, "tiles cast tight contact shadows").toContain("0 1px 1px rgba(24, 12, 4, 0.45)");
    expect(homeCss, "inline leather grain layers are removed").not.toContain("--grain");
    expect(homeCss).not.toContain("--mottle");
    expect(homeCss).not.toContain("--creases");
    expect(homeCss).not.toContain("--sheen");
    expect(homeCss).toMatch(/\.home-contact-card-title\s*\{[^}]*z-index:\s*3/s);
    expect(homeCss).toMatch(/\.home-contact-label\s*\{[^}]*z-index:\s*3/s);
    expect(homeCss).toMatch(/\.home-contact-label\s*\{[^}]*width:\s*5\.95rem/s);
    expect(homeCss, "labels are not flat collection text").not.toContain("--label");
    expect(homeCss, "label colour does not vary per tile").not.toMatch(/\.home-contact-label\s*\{[^}]*\bcolor:/s);
    expect(homeCss, "contact tiles use a natural tan leather dye").toContain("--patch: #a2693f");
    expect(homeCss, "contact tiles use a darker leather rim").toContain("--rim: #70492a");
    expect(homeCss, "contact tiles do not use brand-associated colours").not.toMatch(
      /#356594|#9c9c9c|#6d3fb0|#8fc3ee|#8a9a63|#dd7f96/i
    );
  });
});
