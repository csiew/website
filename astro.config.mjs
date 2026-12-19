import { defineConfig } from "astro/config";
import { unified } from "@astrojs/markdown-remark";
import sitemap from "@astrojs/sitemap";
import rehypeExternalLinks from "rehype-external-links";
import fs from "node:fs";
import path from "node:path";

const site = "https://www.clarencesiew.com";

const SHIFTED_HEADINGS = {
  h1: "h2",
  h2: "h3",
  h3: "h4",
  h4: "h5",
  h5: "h6"
};

function rehypeShiftHeadings() {
  return (tree) => {
    const visit = (node) => {
      if (node.type === "element" && SHIFTED_HEADINGS[node.tagName]) {
        node.tagName = SHIFTED_HEADINGS[node.tagName];
      }
      if (Array.isArray(node.children)) {
        node.children.forEach(visit);
      }
    };
    visit(tree);
  };
}

function getPrivatePostPaths() {
  const postsDir = path.join(process.cwd(), "src", "content", "posts");
  if (!fs.existsSync(postsDir)) return [];

  return fs.readdirSync(postsDir)
    .filter((fileName) => fileName.endsWith(".md"))
    .filter((fileName) => {
      const content = fs.readFileSync(path.join(postsDir, fileName), "utf8");
      return /^private:\s*true\s*$/m.test(content);
    })
    .map((fileName) => new URL(`/posts/${fileName.replace(/\.md$/, "")}`, site).toString());
}

const privatePostPaths = new Set(getPrivatePostPaths());

export default defineConfig({
  site,
  trailingSlash: "never",
  integrations: [
    sitemap({
      filter: (page) => !privatePostPaths.has(page)
    })
  ],
  markdown: {
    processor: unified({
      rehypePlugins: [
        rehypeShiftHeadings,
        [
          rehypeExternalLinks,
          {
            target: "_blank",
            rel: ["noopener", "noreferrer"]
          }
        ]
      ]
    })
  }
});
