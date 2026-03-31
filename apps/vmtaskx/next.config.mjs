import path from 'node:path';
import { fileURLToPath } from 'node:url';

const appRoot = path.dirname(fileURLToPath(import.meta.url));
const backendApiUrl = (process.env.BACKEND_API_URL || 'http://localhost:4000').replace(/\/+$/, '');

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
  async rewrites() {
    return [
      {
        source: '/api',
        destination: `${backendApiUrl}/`,
      },
      {
        source: '/api/:path*',
        destination: `${backendApiUrl}/:path*`,
      },
    ];
  },
  turbopack: {
    // Keep Turbopack anchored to this app when running from monorepo root.
    root: appRoot,
  },
};

export default nextConfig;
