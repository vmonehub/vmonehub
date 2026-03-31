import path from 'node:path';
import { fileURLToPath } from 'node:url';

const appRoot = path.dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  poweredByHeader: false,
  webpack(config) {
    config.resolve.alias = {
      ...(config.resolve.alias || {}),
      'framer-motion': path.join(appRoot, 'src/lib/framer-motion.tsx'),
    };
    return config;
  },
  turbopack: {
    // Keep Turbopack anchored to the current app directory even when started from repo root scripts.
    root: appRoot,
  },
};

export default nextConfig;
