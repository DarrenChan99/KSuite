import { createMDX } from 'fumadocs-mdx/next';

const withMDX = createMDX();

/** @type {import('next').NextConfig} */
const config = {
  output: 'export',
  // A file called page.draft.tsx is a page here and doesn't exist in the public build.
  pageExtensions: ['tsx', 'ts', ...(process.env.PUBLIC ? [] : ['draft.tsx'])],
  trailingSlash: true,
  images: { unoptimized: true },
  reactStrictMode: true,
  agentRules: false, // the repo has its own AGENTS.md
};

export default withMDX(config);
