import { existsSync, readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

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
    expect(contactScript, "contact-card script draws cord wraps").toContain("data-cord-wrap");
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

  it("WEB-HOME-005: renders the stitched leather contact card with six embroidered external links", () => {
    const home = read("src/components/Home.astro");
    const homeCss = read("src/styles/home.css");
    const icons = read("src/lib/contact-icons.ts");
    const icon = read("src/components/ContactIcon.astro");
    const label = read("src/components/StitchedLabel.astro");
    const embroidery = read("src/lib/embroidery.ts");
    const embroideryDefs = read("src/components/EmbroideryDefs.astro");
    const leather = read("src/lib/leather.ts");
    const contactNames = ["LinkedIn", "GitHub", "Mastodon", "Bluesky", "Threads", "Instagram"];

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

    expect(embroidery, "shared embroidery thread colour").toContain('THREAD = "#e9dcc0"');
    expect(embroidery, "shared satin row density").toContain("ROW = 0.88");
    expect(embroideryDefs, "shared satin stitch definitions").toContain("embroideryIds");
    expect(embroideryDefs, "satin pattern shares one transform").toContain("patternTransform={patternTransform}");
    expect(icon, "icons use shared embroidery definitions").toContain("EmbroideryDefs");
    expect(icon, "icons use shared embroidery ids").toContain("embroideryIds");
    expect(label, "labels use shared embroidery definitions").toContain("EmbroideryDefs");
    expect(label, "labels use shared embroidery ids").toContain("embroideryIds");
    expect(label, "labels fill with the shared thread colour").toContain("fill={THREAD}");
    expect(label, "labels apply the satin stitch pattern").toContain("fill={`url(#${ids.satin})`}");
    expect(label, "labels apply the stitching form shading").toContain("fill={`url(#${ids.form})`}");
    expect(label, "labels apply the stitched edge shading").toContain("stroke={`url(#${ids.edge})`}");
    expect(label, "labels apply the stitched shadow blur").toContain("filter={`url(#${ids.blur})`}");
    expect(label, "labels clip the stitch texture to the text").toContain("<clipPath id={ids.clip}>");
    expect(label, "label text is decorative").toContain('aria-hidden="true"');
    expect(label, "label text has focusable false").toContain('focusable="false"');
    expect(label, "labels expose their text as data").toContain("data-contact-label={text}");

    expect(leather).toContain("createRng");
    expect(leather).toContain('--grain:url(\\"/leather-pore.webp\\")');
    expect(leather).not.toContain("leather-pore-${pore}");
    expect(exists("public/leather-pore.webp"), "public/leather-pore.webp exists").toBe(true);
    expect(exists("public/leather-pore.webp") ? statSync(resolve(root, "public/leather-pore.webp")).size : Infinity).toBeLessThan(30_000);
    for (let pore = 1; pore <= 7; pore++) {
      expect(exists(`public/leather-pore-${pore}.png`), `old pore ${pore} PNG removed`).toBe(false);
    }
    expect(homeCss).toMatch(/256px 256px/);
    expect(homeCss).toMatch(/\.home-contact-card::after,\s*\.home-contact-links a::before\s*\{[^}]*background-size:\s*256px 256px/s);
    expect(homeCss.match(/480px 480px/g)?.length, "home.css uses 480px mottle tiles").toBe(2);
    expect(homeCss).not.toContain("512px 512px");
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
