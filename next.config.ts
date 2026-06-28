import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Static export → deploys to Firebase Hosting (Spark free plan, no billing).
  output: 'export',
  images: {
    // next/image optimization needs a server; static export requires unoptimized.
    unoptimized: true,
    remotePatterns: [
      { protocol: 'https', hostname: 'lh3.googleusercontent.com' },
    ],
  },
};

export default nextConfig;
