/**
 * Global site config for VMOneHub root app.
 * Edit values here — they propagate everywhere they are imported.
 */

export const siteConfig = {
  // ── Brand ───────────────────────────────────────────────────────────────
  name: 'VMOneHub',
  tagline: 'One Platform. Every Business Tool.',
  domain: 'vmonehub.com',

  // ── Contact ─────────────────────────────────────────────────────────────
  email: {
    info: 'info@vmonehub.com',
    sales: 'sales@vmonehub.com',
  },

  // ── WhatsApp ────────────────────────────────────────────────────────────
  whatsapp: {
    number: '919789967887',          // E.164 without +
    display: '+91 97899 67887',
    url: 'https://wa.me/919789967887',
  },

  // ── Social / External ───────────────────────────────────────────────────
  location: 'Built for Bharat. Operating Worldwide.',
} as const;
