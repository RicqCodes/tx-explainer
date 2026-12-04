import type { NextConfig } from 'next';

const config: NextConfig = {
  // The Node CLI and tests use the root tsconfig; the web app has its own.
  typescript: { tsconfigPath: 'tsconfig.web.json' },
  poweredByHeader: false,
  // A stray lockfile in the home folder otherwise makes Next guess the wrong project root.
  turbopack: { root: import.meta.dirname },
};

export default config;
