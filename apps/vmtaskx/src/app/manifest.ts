import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'VM TaskX',
    short_name: 'VM TaskX',
    description: 'VM TaskX is an enterprise-grade work management platform.',
    start_url: '/',
    display: 'standalone',
    background_color: '#020a09',
    theme_color: '#0d9f7f',
    icons: [
      {
        src: '/icon.png',
        sizes: '512x512',
        type: 'image/png',
      },
    ],
  };
}
