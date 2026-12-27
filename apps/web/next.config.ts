import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const nextConfig: NextConfig = {
  // Only the Docker image needs the self-contained build
  output: process.env.BUILD_STANDALONE ? 'standalone' : undefined,
  poweredByHeader: false,
  allowedDevOrigins: ['app.localhost', 'admin.localhost'],
};

export default createNextIntlPlugin('./src/i18n/request.ts')(nextConfig);
