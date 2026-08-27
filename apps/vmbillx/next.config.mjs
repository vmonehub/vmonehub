import path from 'node:path';
import { fileURLToPath } from 'node:url';

const appRoot = path.dirname(fileURLToPath(import.meta.url));
const backendApiUrl = (process.env.BACKEND_API_URL || 'http://localhost:4000').replace(/\/+$/, '');

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  poweredByHeader: false,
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
      {
        source: '/uploads',
        destination: `${backendApiUrl}/uploads`,
      },
      {
        source: '/uploads/:path*',
        destination: `${backendApiUrl}/uploads/:path*`,
      },
    ];
  },
  turbopack: {
    // Keep Turbopack anchored to the current app directory even when started from repo root scripts.
    root: appRoot,
  },
};

export default nextConfig;
