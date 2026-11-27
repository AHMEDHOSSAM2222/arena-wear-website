/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  images: {
    // Only the photos the Arena system sends are resized, at one quality.
    localPatterns: [{ pathname: '/media/**', search: '' }],
    qualities: [75],
    formats: ['image/webp'],
    minimumCacheTTL: 31536000,
  },
}

export default nextConfig
