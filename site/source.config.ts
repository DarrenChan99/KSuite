import { defineConfig } from 'fumadocs-mdx/config';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';

/** Code in the theme's own quiet colours (design/tokens.css, --code-*), so a block sits back like an equation does. */
const paint = (color: string, ...names: string[]) => names.map(n => [n, { color }]);
const quiet = { name: 'k-quiet', appearance: 'dark', style: { 'editor.background': '#1f1f1f', 'editor.foreground': '#ededed', syntax: Object.fromEntries([
  ...paint('#929292', 'comment', 'comment.doc'),
  ...paint('#a59cc9', 'keyword', 'type.builtin', 'punctuation.list_marker', 'title'),
  ...paint('#c7b8ff', 'number', 'boolean', 'constant'),
  ...paint('#b6b6b6', 'string'),
]) } };

export default defineConfig({
  mdxOptions: { remarkPlugins: [remarkMath], rehypePlugins: v => [rehypeKatex, ...v], rehypeCodeOptions: { themes: { light: quiet, dark: quiet } } as any },
});
