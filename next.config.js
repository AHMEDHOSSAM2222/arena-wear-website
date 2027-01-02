// Sent with every page and file. The server adds https-only to these
// (Strict-Transport-Security, deploy/domain.sh).
const SECURITY = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  // No other website may show this one inside its own pages, and a form here
  // only sends to this website (and to Meta, for the Pixel).
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  { key: 'Content-Security-Policy', value: "frame-ancestors 'self'; form-action 'self' https://www.facebook.com; base-uri 'self'; object-src 'none'" },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
]

/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  headers: async () => [{ source: '/:path*', headers: SECURITY }],
  images: {
    // Only the photos the Arena system sends are resized, at one quality.
    localPatterns: [{ pathname: '/media/**', search: '' }],
    qualities: [75],
    formats: ['image/webp'],
    minimumCacheTTL: 31536000,
  },
}

export default nextConfig
