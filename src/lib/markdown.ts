import { createMarkdownProcessor } from "@astrojs/markdown-remark";

const processor = createMarkdownProcessor({ syntaxHighlight: false });

export async function renderMarkdownToHtml(markdown: string): Promise<string> {
  const renderer = await processor;
  const { code } = await renderer.render(markdown);
  return code;
}
